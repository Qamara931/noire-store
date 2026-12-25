import "./style.css";
import { config } from "./config.js";
import { demoProducts } from "./catalog.js";
import { fetchProducts, createOrder } from "./supabase.js";

const state = {
  locale: localStorage.getItem("noire-locale") || "ar",
  products: demoProducts,
  cart: JSON.parse(localStorage.getItem("noire-cart") || "[]"),
  category: "all",
  query: "",
  selectedProduct: null,
  checkoutOpen: false,
  busy: false
};

const copy = {
  ar: {
    announcement: "اختيارات مدروسة. أسلوب يدوم.",
    navNew: "وصل حديثًا", navShop: "تسوّقي", navStory: "قصتنا",
    heroEyebrow: "المجموعة الجديدة · 2026", heroTitle: "أناقة هادئة،<br>حضور لا يُنسى.", heroText: "قطع مختارة بعناية لترافقكِ في كل يوم، بتفاصيل بسيطة وأثر يبقى.",
    shopNow: "اكتشفي المجموعة", explore: "اكتشفي القطع", collection: "مختارة لكِ", collectionTitle: "أساسيات تستحق مكانها.", all: "كل القطع", clothing: "ملابس", bags: "حقائب", accessories: "إكسسوارات",
    add: "أضيفي للسلة", details: "التفاصيل", cart: "حقيبتك", empty: "سلتك فارغة حاليًا.", continue: "تابعي التسوّق", subtotal: "المجموع", checkout: "متابعة الطلب", close: "إغلاق", quantity: "الكمية", remove: "حذف",
    storyEyebrow: "فلسفتنا", storyTitle: "الأقل، لكن أفضل.", storyText: "نؤمن أن الأسلوب الحقيقي لا يحتاج إلى ضجيج. نبني NOIRÉ حول قطع متعددة الاستخدام، وخطوط نظيفة، وقرارات واعية.",
    footer: "أسلوب مدروس، كل يوم.", demo: "وضع المعاينة: المنتجات تجريبية ولا تُباع فعليًا.",
    checkoutTitle: "تفاصيل الطلب", name: "الاسم الكامل", email: "البريد الإلكتروني", phone: "رقم الهاتف", address: "عنوان التوصيل", placeOrder: "إرسال الطلب", orderSuccess: "تم إنشاء طلبك التجريبي بنجاح.", orderDemo: "هذه معاينة فقط. اربطي Supabase لتفعيل الطلبات الفعلية.", orderFailed: "تعذر إرسال الطلب. تحققي من الإعدادات وحاولي مجددًا.", required: "يرجى تعبئة جميع الحقول المطلوبة.", search: "ابحثي عن قطعة...", noProducts: "لا توجد منتجات مطابقة.", loading: "جارٍ تحميل المنتجات...", currency: "USD", configWarning: "قاعدة البيانات غير مربوطة؛ تعرض الصفحة منتجات تجريبية فقط."
  },
  en: {
    announcement: "Considered pieces. Lasting style.",
    navNew: "New arrivals", navShop: "Shop", navStory: "Our story",
    heroEyebrow: "The new collection · 2026", heroTitle: "Quiet elegance,<br>lasting presence.", heroText: "Thoughtfully selected pieces for everyday life, defined by subtle details and enduring style.",
    shopNow: "Explore the collection", explore: "Discover the pieces", collection: "CURATED FOR YOU", collectionTitle: "Essentials worth keeping.", all: "All pieces", clothing: "Clothing", bags: "Bags", accessories: "Accessories",
    add: "Add to bag", details: "Details", cart: "Your bag", empty: "Your bag is empty for now.", continue: "Continue shopping", subtotal: "Subtotal", checkout: "Continue to checkout", close: "Close", quantity: "Qty", remove: "Remove",
    storyEyebrow: "Our philosophy", storyTitle: "Less, but better.", storyText: "We believe personal style needs no noise. NOIRÉ is built around versatile pieces, clean lines, and considered choices.",
    footer: "Considered style, every day.", demo: "Preview mode: sample products are for demonstration and are not for sale.",
    checkoutTitle: "Order details", name: "Full name", email: "Email address", phone: "Phone number", address: "Shipping address", placeOrder: "Place order", orderSuccess: "Your demo order was created successfully.", orderDemo: "Preview only. Connect Supabase to enable real orders.", orderFailed: "Could not submit the order. Check configuration and try again.", required: "Please complete all required fields.", search: "Search pieces...", noProducts: "No matching products.", loading: "Loading products...", currency: "USD", configWarning: "Database not connected; displaying demo products only."
  }
};
const t = (key) => copy[state.locale][key] || key;
const isAr = () => state.locale === "ar";
const money = (value, currency = "USD") => new Intl.NumberFormat(isAr() ? "ar" : "en", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value || 0));
const productName = (p) => isAr() ? p.name_ar : p.name_en;
const productCategory = (p) => isAr() ? p.category_ar : p.category_en;
const productDescription = (p) => isAr() ? p.description_ar : p.description_en;
const escapeHtml = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const saveCart = () => localStorage.setItem("noire-cart", JSON.stringify(state.cart));
const cartCount = () => state.cart.reduce((n, item) => n + item.quantity, 0);
const cartTotal = () => state.cart.reduce((sum, item) => sum + (Number(state.products.find(p => p.id === item.productId)?.price) || 0) * item.quantity, 0);

function productCard(p, index) {
  return `<article class="product-card" style="--delay:${index * 70}ms">
    <div class="product-frame"><button class="product-image" data-product="${escapeHtml(p.id)}" aria-label="${escapeHtml(productName(p))}">
      <img src="${escapeHtml(p.image_url || "")}" alt="${escapeHtml(productName(p))}" loading="lazy" onerror="this.style.opacity='.15'">
      ${p.featured ? `<span class="product-tag">${isAr() ? "اختيارنا" : "CURATED"}</span>` : ""}
      </button>
    <button class="quick-add" data-add="${escapeHtml(p.id)}">${t("add")}</button></div>
    <div class="product-meta"><div><p class="product-category">${escapeHtml(productCategory(p) || "")}</p><h3>${escapeHtml(productName(p))}</h3></div><p class="price">${money(p.price, p.currency)}</p></div>
  </article>`;
}

function render() {
  document.documentElement.lang = state.locale;
  document.documentElement.dir = isAr() ? "rtl" : "ltr";
  const categories = ["all", "clothing", "bags", "accessories"];
  const categoryMap = { all: t("all"), clothing: t("clothing"), bags: t("bags"), accessories: t("accessories") };
  const filtered = state.products.filter(p => {
    const category = productCategory(p);
    const categoryMatch = state.category === "all" || category === categoryMap[state.category];
    const queryMatch = `${p.name_ar} ${p.name_en} ${p.category_ar} ${p.category_en}`.toLowerCase().includes(state.query.toLowerCase());
    return p.active !== false && categoryMatch && queryMatch;
  });
  document.querySelector("#app").innerHTML = `
    <div class="announcement">${t("announcement")} <span>✦</span></div>
    <header class="site-header">
      <button class="menu-button" id="menuShop" aria-label="${t("navShop")}">☰</button>
      <nav class="desktop-nav"><a href="#collection">${t("navNew")}</a><a href="#collection">${t("navShop")}</a><a href="#story">${t("navStory")}</a></nav>
      <a class="wordmark" href="#" aria-label="NOIRÉ home">NOIRÉ<span>®</span></a>
      <div class="header-actions"><button class="language-switch" id="languageToggle">${isAr() ? "EN" : "ع"} <span>⌄</span></button><button class="bag-button" id="openCart">${t("cart")} <span class="bag-count">${cartCount()}</span></button></div>
    </header>
    ${!config.supabaseReady ? `<div class="preview-notice"><span>ⓘ</span> ${t("configWarning")}</div>` : ""}
    <main>
      <section class="hero">
        <img src="https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1800&q=90" alt="">
        <div class="hero-copy"><h1>${t("heroTitle")}</h1><p class="hero-text">${t("heroText")}</p><a class="primary-button" href="#collection">${t("shopNow")}</a></div>
        <div class="hero-word" aria-hidden="true">NOIRÉ</div>
      </section>
      <div class="trust-strip">${(isAr() ? ["تصميم مدروس","قطع متعددة الاستخدام","أسلوب يدوم"] : ["Considered design","Versatile essentials","Made for repeat wear"]).map(x => `<span>${x}</span>`).join("")}</div>
      <section class="category-tiles">${categories.slice(1).map(c => { const item = state.products.find(p => productCategory(p) === categoryMap[c]); return item ? `<button class="tile" data-tile="${c}"><img src="${escapeHtml(item.image_url || "")}" alt="" loading="lazy"><span>${categoryMap[c]}</span></button>` : ""; }).join("")}</section>
      <section class="collection section-wrap" id="collection"><div class="section-heading"><div><h2>${t("collectionTitle")}</h2></div><label class="search-box"><span>⌕</span><input id="productSearch" value="${escapeHtml(state.query)}" placeholder="${t("search")}" aria-label="${t("search")}"></label></div>
        <div class="filter-row">${categories.map(c => `<button class="filter-chip ${state.category === c ? "active" : ""}" data-category="${c}">${categoryMap[c]}</button>`).join("")}</div>
        <div class="product-grid">${filtered.map(productCard).join("") || `<p class="empty-products">${t("noProducts")}</p>`}</div>
      </section>
      <section class="story-section" id="story"><div class="story-image"><img src="https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1000&q=85" alt="NOIRÉ editorial style" loading="lazy"></div><div class="story-copy"><h2>${t("storyTitle")}</h2><p>${t("storyText")}</p><span class="signature">NOIRÉ — ${isAr() ? "منذ 2026" : "EST. 2026"}</span></div></section>
    </main>
    <footer><a class="wordmark footer-mark" href="#">NOIRÉ<span>®</span></a><p>${t("footer")}</p><small>© ${new Date().getFullYear()} NOIRÉ. ${isAr() ? "جميع الحقوق محفوظة." : "All rights reserved."}</small><p class="demo-disclaimer">${t("demo")}</p></footer>
    <div class="overlay ${state.cartOpen || state.selectedProduct || state.checkoutOpen ? "visible" : ""}" id="overlay"></div>
    <aside class="cart-drawer ${state.cartOpen ? "open" : ""}" aria-label="${t("cart")}" aria-modal="true" role="dialog">
      <div class="drawer-header"><h2>${t("cart")} <span class="drawer-count">(${cartCount()})</span></h2><button class="icon-button" id="closeCart" aria-label="${t("close")}">×</button></div>
      <div class="cart-items">${state.cart.length ? state.cart.map(item => { const p = state.products.find(x => x.id === item.productId); if (!p) return ""; return `<div class="cart-item"><img src="${escapeHtml(p.image_url || "")}" alt=""><div class="cart-item-info"><h3>${escapeHtml(productName(p))}</h3><p>${money(p.price,p.currency)}</p><div class="quantity-control"><button data-qty="${p.id}" data-change="-1" aria-label="−">−</button><span>${item.quantity}</span><button data-qty="${p.id}" data-change="1" aria-label="+">+</button></div></div><button class="remove-item" data-remove="${p.id}">${t("remove")}</button></div>`; }).join("") : `<div class="empty-cart"><span>◌</span><p>${t("empty")}</p><button class="text-button" id="continueShopping">${t("continue")} ↗</button></div>`}</div>
      ${state.cart.length ? `<div class="cart-footer"><div class="subtotal"><span>${t("subtotal")}</span><strong>${money(cartTotal())}</strong></div><p>${isAr() ? "تكاليف الشحن والضرائب تُحدد عند إتمام الطلب." : "Shipping and taxes are calculated at checkout."}</p><button class="primary-button full-button" id="startCheckout">${t("checkout")} <span>↗</span></button></div>` : ""}
    </aside>
    ${state.selectedProduct ? productModal(state.selectedProduct) : ""}
    ${state.checkoutOpen ? checkoutModal() : ""}
    <div class="toast" id="toast" role="status" aria-live="polite"></div>
  `;
  bindEvents();
}

function productModal(p) {
  return `<section class="product-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(productName(p))}"><button class="icon-button modal-close" id="closeProduct" aria-label="${t("close")}">×</button><img src="${escapeHtml(p.image_url || "")}" alt="${escapeHtml(productName(p))}"><div class="modal-info"><p class="product-category">${escapeHtml(productCategory(p))}</p><h2>${escapeHtml(productName(p))}</h2><p class="modal-price">${money(p.price,p.currency)}</p><p class="modal-description">${escapeHtml(productDescription(p) || "")}</p><div class="modal-rule"></div><p class="modal-label">${t("details")}</p><p class="modal-description">${isAr() ? "تصميم متعدد الاستخدامات، بتفاصيل مدروسة وسهل التنسيق." : "A versatile design with considered details, made to style with ease."}</p><button class="primary-button full-button" id="modalAdd">${t("add")} <span>＋</span></button></div></section>`;
}

function checkoutModal() {
  return `<section class="checkout-modal" role="dialog" aria-modal="true" aria-label="${t("checkoutTitle")}"><div class="drawer-header"><h2>${t("checkoutTitle")}</h2><button class="icon-button" id="closeCheckout" aria-label="${t("close")}">×</button></div>
    <p class="checkout-summary">${state.cart.length} ${isAr() ? "منتجات/قطع" : "items"} · ${money(cartTotal())}</p>
    ${!config.supabaseReady ? `<div class="inline-warning">${t("orderDemo")}</div>` : ""}
    <form id="checkoutForm" class="checkout-form">
      <label>${t("name")}<input name="name" autocomplete="name" required maxlength="120"></label>
      <label>${t("email")}<input name="email" type="email" autocomplete="email" required maxlength="254"></label>
      <label>${t("phone")}<input name="phone" type="tel" autocomplete="tel" required maxlength="40"></label>
      <label>${t("address")}<textarea name="address" autocomplete="street-address" rows="3" required maxlength="500"></textarea></label>
      <button class="primary-button full-button" type="submit" ${state.busy ? "disabled" : ""}>${state.busy ? t("loading") : t("placeOrder")} <span>↗</span></button>
      <p class="form-privacy">${isAr() ? "سيتم استخدام بياناتك لمعالجة الطلب فقط وفق سياسة الخصوصية الخاصة بالمتجر." : "Your details will be used to process your order under the store privacy policy."}</p>
    </form></section>`;
}

function bindEvents() {
  document.querySelector("#languageToggle")?.addEventListener("click", () => {
    state.locale = isAr() ? "en" : "ar"; localStorage.setItem("noire-locale", state.locale); render();
  });
  document.querySelector("#openCart")?.addEventListener("click", () => { state.cartOpen = true; render(); });
  document.querySelector("#closeCart")?.addEventListener("click", () => { state.cartOpen = false; render(); });
  document.querySelector("#continueShopping")?.addEventListener("click", () => { state.cartOpen = false; render(); });
  document.querySelector("#overlay")?.addEventListener("click", () => { state.cartOpen = false; state.selectedProduct = null; state.checkoutOpen = false; render(); });
  document.querySelector("#menuShop")?.addEventListener("click", () => document.querySelector("#collection")?.scrollIntoView({ behavior: "smooth" }));
  document.querySelectorAll("[data-category]").forEach(b => b.addEventListener("click", () => { state.category = b.dataset.category; render(); }));
  document.querySelector("#productSearch")?.addEventListener("input", e => {
    const pos = e.target.selectionStart; state.query = e.target.value;
    const inputValue = state.query; render();
    const input = document.querySelector("#productSearch"); input.focus(); input.setSelectionRange(pos, pos); input.value = inputValue;
  });
  document.querySelectorAll("[data-product]").forEach(b => b.addEventListener("click", () => { state.selectedProduct = state.products.find(p => p.id === b.dataset.product); render(); }));
  document.querySelectorAll("[data-add]").forEach(b => b.addEventListener("click", () => { addToCart(b.dataset.add); state.cartOpen = true; render(); }));
  document.querySelectorAll("[data-tile]").forEach(b => b.addEventListener("click", () => { state.category = b.dataset.tile; render(); document.querySelector("#collection").scrollIntoView(); }));
  document.querySelector("#closeProduct")?.addEventListener("click", () => { state.selectedProduct = null; render(); });
  document.querySelector("#modalAdd")?.addEventListener("click", () => { addToCart(state.selectedProduct.id); state.selectedProduct = null; state.cartOpen = true; render(); });
  document.querySelectorAll("[data-qty]").forEach(b => b.addEventListener("click", () => changeQty(b.dataset.qty, Number(b.dataset.change))));
  document.querySelectorAll("[data-remove]").forEach(b => b.addEventListener("click", () => { state.cart = state.cart.filter(x => x.productId !== b.dataset.remove); saveCart(); render(); }));
  document.querySelector("#startCheckout")?.addEventListener("click", () => { state.cartOpen = false; state.checkoutOpen = true; render(); });
  document.querySelector("#closeCheckout")?.addEventListener("click", () => { state.checkoutOpen = false; render(); });
  document.querySelector("#checkoutForm")?.addEventListener("submit", submitOrder);
}

function addToCart(productId) {
  const product = state.products.find(p => p.id === productId);
  if (!product || product.active === false) return;
  const found = state.cart.find(x => x.productId === productId);
  if (found) found.quantity = Math.min(20, found.quantity + 1);
  else state.cart.push({ productId, quantity: 1 });
  saveCart();
}
function changeQty(productId, delta) {
  const item = state.cart.find(x => x.productId === productId);
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) state.cart = state.cart.filter(x => x.productId !== productId);
  if (item.quantity > 20) item.quantity = 20;
  saveCart(); render();
}
function showToast(message) {
  const el = document.querySelector("#toast");
  if (!el) return;
  el.textContent = message; el.classList.add("show");
  window.setTimeout(() => el.classList.remove("show"), 4200);
}
async function submitOrder(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity() || !state.cart.length) return;
  if (!config.supabaseReady) {
    showToast(t("orderDemo"));
    return;
  }
  state.busy = true;
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true; submit.textContent = t("loading");
  const formData = new FormData(form);
  const customer = { name: formData.get("name"), email: formData.get("email"), phone: formData.get("phone"), address: formData.get("address") };
  try {
    const order = await createOrder({
      items: state.cart.map(i => ({ productId: i.productId, quantity: i.quantity })),
      customer, locale: state.locale, idempotencyKey: crypto.randomUUID()
    });
    state.cart = []; saveCart(); state.checkoutOpen = false; state.busy = false; render();
    showToast(`${t("orderSuccess")} ${order?.order_number ? "#" + order.order_number : ""}`);
  } catch (error) {
    console.error("Order submission failed:", error);
    state.busy = false;
    const freshForm = document.querySelector("#checkoutForm");
    if (freshForm) freshForm.querySelector('button[type="submit"]').disabled = false;
    showToast(t("orderFailed"));
  }
}

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !(state.cartOpen || state.selectedProduct || state.checkoutOpen)) return;
  state.cartOpen = false; state.selectedProduct = null; state.checkoutOpen = false; render();
});

async function init() {
  if (config.supabaseReady) {
    try {
      const products = await fetchProducts();
      state.products = products || [];
      if (!state.products.length) console.warn("Supabase is connected but there are no active products.");
    } catch (error) {
      console.error("Could not load Supabase catalogue:", error);
      state.products = [];
    }
  }
  render();
}
init();
