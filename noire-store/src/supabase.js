import { createClient } from "@supabase/supabase-js";
import { config } from "./config.js";

export const supabase = config.supabaseReady
  ? createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : null;

export async function fetchProducts() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("products")
    .select("id, slug, name_ar, name_en, category_ar, category_en, price, currency, image_url, description_ar, description_en, featured, active")
    .eq("active", true)
    .order("featured", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createOrder({ items, customer, locale, idempotencyKey }) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.rpc("create_store_order", {
    p_items: items.map(({ productId, quantity }) => ({ product_id: productId, quantity })),
    p_customer_name: customer.name.trim(),
    p_customer_email: customer.email.trim(),
    p_customer_phone: customer.phone.trim(),
    p_shipping_address: customer.address.trim(),
    p_locale: locale,
    p_idempotency_key: idempotencyKey
  });
  if (error) throw error;
  return data;
}
