import { configureStore } from "@reduxjs/toolkit";
import { describe, expect, it } from "vitest";

import { cartReducer, productAdded } from "@/features/cart/cartSlice";
import {
  CART_STORAGE_KEY,
  parseCart,
  persistCart,
} from "@/features/cart/cartStorage";
import type { CartProduct } from "@/features/cart/types";

const lamp: CartProduct = {
  id: "prod_008",
  name: "Desk Lamp",
  category: null,
  inStock: 30,
  allowSellingWhenOutOfStock: false,
  priceList: { gbpMinor: 2999, eurMinor: 3499 },
};

const saved = (items: unknown, version = 1) =>
  JSON.stringify({ version, items });

/** A store of its own, saving to (the test's) localStorage. */
const createStore = () => {
  const store = configureStore({ reducer: { cart: cartReducer } });
  persistCart(store);
  return store;
};

describe("parseCart", () => {
  it("reads a saved cart", () => {
    expect(parseCart(saved([{ product: lamp, quantity: 2 }]))).toEqual([
      { product: lamp, quantity: 2 },
    ]);
  });

  it("starts empty when there is nothing readable", () => {
    expect(parseCart(null)).toEqual([]);
    expect(parseCart("not json")).toEqual([]);
    expect(parseCart(JSON.stringify([]))).toEqual([]);
    // Saved by a version of the app that stored it differently.
    expect(parseCart(saved([{ product: lamp, quantity: 2 }], 0))).toEqual([]);
  });

  it("drops items it can't trust and keeps the rest", () => {
    const items = [
      { product: lamp, quantity: 1 },
      {
        product: { ...lamp, id: "x", priceList: { gbpMinor: "free" } },
        quantity: 1,
      },
      { product: { ...lamp, id: "y", category: "food" }, quantity: 1 },
      { product: { ...lamp, id: "z" }, quantity: 1.5 },
      { product: { ...lamp, id: "w" }, quantity: 0 },
      { product: lamp, quantity: 3 }, // the same product again
      "junk",
    ];

    expect(parseCart(saved(items))).toEqual([{ product: lamp, quantity: 1 }]);
  });

  it("holds quantities to what the product allows", () => {
    expect(
      parseCart(saved([{ product: { ...lamp, inStock: 3 }, quantity: 50 }])),
    ).toEqual([{ product: { ...lamp, inStock: 3 }, quantity: 3 }]);
  });
});

describe("persistCart", () => {
  it("saves every change, and forgets an empty cart", () => {
    const store = createStore();

    store.dispatch(productAdded(lamp));

    expect(parseCart(localStorage.getItem(CART_STORAGE_KEY))).toEqual([
      { product: lamp, quantity: 1 },
    ]);

    store.dispatch({ type: "cart/cartCleared" });

    expect(localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("takes over the cart another tab saved", () => {
    const store = createStore();
    const otherTab = saved([{ product: lamp, quantity: 4 }]);

    window.dispatchEvent(
      new StorageEvent("storage", {
        key: CART_STORAGE_KEY,
        newValue: otherTab,
      }),
    );

    expect(store.getState().cart.items).toEqual([
      { product: lamp, quantity: 4 },
    ]);
  });

  it("empties when another tab clears the storage", () => {
    const store = createStore();
    store.dispatch(productAdded(lamp));

    window.dispatchEvent(new StorageEvent("storage", { key: null }));

    expect(store.getState().cart.items).toEqual([]);
  });
});
