-- NOIRÉ store schema. Run in Supabase SQL Editor on a NEW project.
-- Never place service_role credentials in browser code.

create extension if not exists pgcrypto;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  category_ar text not null,
  category_en text not null,
  description_ar text not null default '',
  description_en text not null default '',
  price numeric(12,2) not null check (price >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  image_url text not null,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  featured boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  idempotency_key uuid not null unique,
  customer_name text not null check (length(customer_name) between 1 and 120),
  customer_email text not null check (length(customer_email) between 3 and 254),
  customer_phone text not null check (length(customer_phone) between 3 and 40),
  shipping_address text not null check (length(shipping_address) between 3 and 500),
  locale text not null default 'ar' check (locale in ('ar','en')),
  currency text not null,
  subtotal numeric(12,2) not null check (subtotal >= 0),
  status text not null default 'pending' check (status in ('pending','confirmed','processing','shipped','cancelled','refunded')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','pending','paid','failed','refunded')),
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name_ar text not null,
  product_name_en text not null,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 20),
  line_total numeric(12,2) generated always as (unit_price * quantity) stored
);

create index if not exists products_active_featured_idx on public.products(active, featured desc);
create index if not exists order_items_order_id_idx on public.order_items(order_id);
create index if not exists orders_created_at_idx on public.orders(created_at desc);

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "Public can read active categories" on public.categories;
create policy "Public can read active categories" on public.categories
  for select to anon, authenticated using (true);

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products" on public.products
  for select to anon, authenticated using (active = true);

-- Intentionally no direct browser policies for orders or order_items.
-- Guest checkout is performed by the database function below.
revoke all on public.orders from anon, authenticated;
revoke all on public.order_items from anon, authenticated;
revoke insert, update, delete on public.products from anon, authenticated;
revoke insert, update, delete on public.categories from anon, authenticated;

create or replace function public.create_store_order(
  p_items jsonb,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_shipping_address text,
  p_locale text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_order_number bigint;
  v_currency text;
  v_subtotal numeric(12,2) := 0;
  v_item record;
  v_product public.products%rowtype;
  v_qty integer;
begin
  if p_idempotency_key is null then raise exception 'Missing idempotency key'; end if;
  if length(trim(coalesce(p_customer_name,''))) not between 1 and 120 then raise exception 'Invalid customer name'; end if;
  if length(trim(coalesce(p_customer_email,''))) not between 3 and 254 or position('@' in p_customer_email) < 2 then raise exception 'Invalid email'; end if;
  if length(trim(coalesce(p_customer_phone,''))) not between 3 and 40 then raise exception 'Invalid phone'; end if;
  if length(trim(coalesce(p_shipping_address,''))) not between 3 and 500 then raise exception 'Invalid address'; end if;
  if p_locale not in ('ar','en') then raise exception 'Invalid locale'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then
    raise exception 'Invalid cart';
  end if;

  -- Return existing order for retry-safe idempotency.
  select id, order_number into v_order_id, v_order_number
  from public.orders where idempotency_key = p_idempotency_key;
  if v_order_id is not null then
    return jsonb_build_object('id', v_order_id, 'order_number', v_order_number, 'reused', true);
  end if;

  -- Validate and lock all products, reject duplicate IDs, mixed currencies, invalid quantities.
  if exists (
    select 1 from jsonb_array_elements(p_items) as elements(value)
    group by value->>'product_id' having count(*) > 1
  ) then raise exception 'Duplicate product'; end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if coalesce(v_item.value->>'product_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'Invalid product ID';
    end if;
    if coalesce(v_item.value->>'quantity','') !~ '^[0-9]{1,2}$' then raise exception 'Invalid quantity'; end if;
    v_qty := (v_item.value->>'quantity')::integer;
    if v_qty < 1 or v_qty > 20 then raise exception 'Invalid quantity'; end if;

    select * into v_product from public.products
      where id = (v_item.value->>'product_id')::uuid and active = true
      for update;
    if not found then raise exception 'Product unavailable'; end if;
    if v_product.stock_quantity < v_qty then raise exception 'Insufficient stock'; end if;
    if v_currency is null then v_currency := v_product.currency;
    elsif v_currency <> v_product.currency then raise exception 'Mixed currencies are not supported'; end if;
    v_subtotal := v_subtotal + (v_product.price * v_qty);
  end loop;

  insert into public.orders (
    idempotency_key, customer_name, customer_email, customer_phone,
    shipping_address, locale, currency, subtotal
  ) values (
    p_idempotency_key, trim(p_customer_name), lower(trim(p_customer_email)),
    trim(p_customer_phone), trim(p_shipping_address), p_locale, v_currency, v_subtotal
  ) returning id, order_number into v_order_id, v_order_number;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item.value->>'quantity')::integer;
    select * into v_product from public.products
      where id = (v_item.value->>'product_id')::uuid and active = true;
    insert into public.order_items(order_id, product_id, product_name_ar, product_name_en, unit_price, quantity)
    values (v_order_id, v_product.id, v_product.name_ar, v_product.name_en, v_product.price, v_qty);
    update public.products set stock_quantity = stock_quantity - v_qty, updated_at = now()
      where id = v_product.id;
  end loop;

  return jsonb_build_object('id', v_order_id, 'order_number', v_order_number, 'reused', false);
end;
$$;

revoke all on function public.create_store_order(jsonb,text,text,text,text,text,uuid) from public;
grant execute on function public.create_store_order(jsonb,text,text,text,text,text,uuid) to anon, authenticated;

-- Demo rows are for portfolio testing. Replace imagery, copy, prices, and stock before launch.
insert into public.products(slug,name_ar,name_en,category_ar,category_en,description_ar,description_en,price,currency,image_url,stock_quantity,featured,active)
values
('structured-blazer','سترة بقصّة محددة','Structured Blazer','ملابس','Clothing','قطعة أساسية بقصّة نظيفة وتفاصيل مدروسة.','A timeless essential with a clean silhouette and considered details.',189,'USD','https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=85',20,true,true),
('everyday-tote','حقيبة يومية','Everyday Tote','حقائب','Bags','حقيبة عملية بتصميم هادئ يناسب كل يوم.','A practical, understated bag designed for everyday use.',125,'USD','https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=85',20,true,true),
('minimal-watch','ساعة مينيمال','Minimal Watch','إكسسوارات','Accessories','تصميم بسيط يوازن بين الأناقة والوظيفة.','A minimal design balancing elegance and function.',215,'USD','https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=900&q=85',20,false,true),
('soft-knit','كنزة ناعمة','Soft Knit','ملابس','Clothing','ملمس ناعم وطبقات سهلة التنسيق.','A soft texture and easy-to-style layering piece.',98,'USD','https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=900&q=85',20,false,true),
('leather-crossbody','حقيبة كتف جلدية','Leather Crossbody','حقائب','Bags','حجم مدروس وتفاصيل عملية بلمسة راقية.','A considered size and practical details with a refined finish.',149,'USD','https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=900&q=85',20,true,true),
('classic-sunglasses','نظارات كلاسيكية','Classic Sunglasses','إكسسوارات','Accessories','إطار كلاسيكي لإكمال إطلالتك.','A classic frame to complete your look.',76,'USD','https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=85',20,false,true)
on conflict (slug) do nothing;
