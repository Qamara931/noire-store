import test from "node:test";
import assert from "node:assert/strict";

function total(items, products) {
  return items.reduce((sum, item) => sum + (products.find(p => p.id === item.productId)?.price || 0) * item.quantity, 0);
}
function formatMoney(value, locale, currency = "USD") {
  return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
}

test("cart total uses product price times quantity", () => {
  const products = [{ id: "a", price: 10 }, { id: "b", price: 7.5 }];
  assert.equal(total([{ productId: "a", quantity: 2 }, { productId: "b", quantity: 3 }], products), 42.5);
});
test("unknown products do not add a price to cart total", () => {
  assert.equal(total([{ productId: "missing", quantity: 4 }], []), 0);
});
test("Arabic and English money formatting both return a string", () => {
  assert.equal(typeof formatMoney(123.45, "ar"), "string");
  assert.equal(typeof formatMoney(123.45, "en"), "string");
});
test("empty cart total is zero", () => {
  assert.equal(total([], []), 0);
});
