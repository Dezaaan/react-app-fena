import { describe, expect, it } from "vitest";

import { userChanged } from "@/features/auth/authActions";
import {
  cartCleared,
  cartReducer,
  productAdded,
  productRemoved,
  quantityDecreased,
  quantityIncreased,
  selectCartCount,
  selectQuantity,
} from "@/features/cart/cartSlice";
import { MAX_QUANTITY_PER_PRODUCT } from "@/features/cart/helpers/cartLimits";
import type { CartState } from "@/features/cart/types";
import type { Product } from "@/features/products/types";

const product = (overrides: Partial<Product> = {}): Product => ({
  id: "prod_001",
  name: "Oak Dining Table",
  shortDescription: "Solid oak table that seats six.",
  inStock: 4,
  allowSellingWhenOutOfStock: false,
  category: "furniture",
  priceList: { gbpMinor: 49900, eurMinor: 57900 },
  ...overrides,
});

const empty: CartState = { items: [] };

/** The cart after these actions, from empty. */
const cartAfter = (...actions: Parameters<typeof cartReducer>[1][]) =>
  actions.reduce(cartReducer, empty);

const quantities = (state: CartState) =>
  state.items.map((item) => [item.product.id, item.quantity]);

describe("cart", () => {
  it("adds a product once, then counts up", () => {
    const state = cartAfter(productAdded(product()), productAdded(product()));

    expect(quantities(state)).toEqual([["prod_001", 2]]);
  });

  it("keeps only the fields it needs from the product", () => {
    const state = cartAfter(productAdded(product()));

    expect(state.items[0].product).not.toHaveProperty("shortDescription");
    expect(state.items[0].product.priceList).toEqual({
      gbpMinor: 49900,
      eurMinor: 57900,
    });
  });

  it("keeps products in the order they were added", () => {
    const state = cartAfter(
      productAdded(product({ id: "a", name: "A" })),
      productAdded(product({ id: "b", name: "B" })),
      productAdded(product({ id: "a", name: "A" })),
    );

    expect(quantities(state)).toEqual([
      ["a", 2],
      ["b", 1],
    ]);
  });

  it("stops at the stock", () => {
    const state = cartAfter(
      productAdded(product({ inStock: 2 })),
      quantityIncreased("prod_001"),
      quantityIncreased("prod_001"),
      productAdded(product({ inStock: 2 })),
    );

    expect(quantities(state)).toEqual([["prod_001", 2]]);
  });

  it("goes past the stock for a backorder product, up to the limit", () => {
    let state = cartAfter(
      productAdded(product({ inStock: -3, allowSellingWhenOutOfStock: true })),
    );
    for (let i = 0; i < MAX_QUANTITY_PER_PRODUCT + 5; i += 1) {
      state = cartReducer(state, quantityIncreased("prod_001"));
    }

    expect(quantities(state)).toEqual([["prod_001", MAX_QUANTITY_PER_PRODUCT]]);
  });

  it("doesn't add a sold-out product", () => {
    expect(cartAfter(productAdded(product({ inStock: 0 })))).toEqual(empty);
    expect(cartAfter(productAdded(product({ inStock: -2 })))).toEqual(empty);
  });

  it("doesn't add a product without any price", () => {
    expect(cartAfter(productAdded(product({ priceList: {} })))).toEqual(empty);
  });

  it("takes the newer copy of a product and holds the quantity to its stock", () => {
    const state = cartAfter(
      productAdded(product({ inStock: 10 })),
      quantityIncreased("prod_001"),
      quantityIncreased("prod_001"),
      // Only 2 left by the time it is added again.
      productAdded(product({ inStock: 2, priceList: { gbpMinor: 45000 } })),
    );

    expect(quantities(state)).toEqual([["prod_001", 2]]);
    expect(state.items[0].product.priceList).toEqual({ gbpMinor: 45000 });
  });

  it("takes the product out when its new copy is sold out", () => {
    const state = cartAfter(
      productAdded(product()),
      productAdded(product({ inStock: 0 })),
    );

    expect(state).toEqual(empty);
  });

  it("takes the product out when the last one is decreased", () => {
    const state = cartAfter(
      productAdded(product()),
      quantityIncreased("prod_001"),
      quantityDecreased("prod_001"),
    );
    expect(quantities(state)).toEqual([["prod_001", 1]]);

    expect(cartReducer(state, quantityDecreased("prod_001"))).toEqual(empty);
  });

  it("ignores changes to a product that isn't in the cart", () => {
    const state = cartAfter(productAdded(product()));

    expect(cartReducer(state, quantityIncreased("other"))).toBe(state);
    expect(cartReducer(state, quantityDecreased("other"))).toBe(state);
  });

  it("removes one product", () => {
    const state = cartAfter(
      productAdded(product({ id: "a" })),
      productAdded(product({ id: "b" })),
      productRemoved("a"),
    );

    expect(quantities(state)).toEqual([["b", 1]]);
  });

  it("empties when cleared, and when the user changes", () => {
    const full = cartAfter(productAdded(product()));

    expect(cartReducer(full, cartCleared())).toEqual(empty);
    expect(cartReducer(full, userChanged())).toEqual(empty);
  });

  it("counts units, and the quantity of one product", () => {
    const cart = cartAfter(
      productAdded(product({ id: "a" })),
      productAdded(product({ id: "a" })),
      productAdded(product({ id: "b" })),
    );

    expect(selectCartCount({ cart })).toBe(3);
    expect(selectQuantity({ cart }, "a")).toBe(2);
    expect(selectQuantity({ cart }, "missing")).toBe(0);
  });
});
