import type { Store } from "@reduxjs/toolkit";

import { cartReplaced } from "@/features/cart/cartSlice";
import { maxQuantity } from "@/features/cart/helpers/cartLimits";
import type { CartItem, CartProduct, CartState } from "@/features/cart/types";

/**
 * Where the cart is kept between visits. The version changes when the
 * saved shape does, so an old cart is dropped instead of misread.
 */
export const CART_STORAGE_KEY = "fena.cart";
const VERSION = 1;

type SavedCart = { version: typeof VERSION; items: CartItem[] };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isOptionalAmount = (value: unknown) =>
  value === undefined ||
  (typeof value === "number" && Number.isInteger(value) && value >= 0);

const isCartProduct = (value: unknown): value is CartProduct =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.name === "string" &&
  (value.category === null ||
    value.category === "furniture" ||
    value.category === "electronics") &&
  typeof value.inStock === "number" &&
  typeof value.allowSellingWhenOutOfStock === "boolean" &&
  isRecord(value.priceList) &&
  isOptionalAmount(value.priceList.gbpMinor) &&
  isOptionalAmount(value.priceList.eurMinor);

/**
 * The items of a saved cart, or an empty list when there is none or it
 * can't be read. Storage is user-editable, so every item is checked, and
 * quantities are held to what the product allows.
 */
export const parseCart = (json: string | null): CartItem[] => {
  if (!json) return [];

  let saved: unknown;
  try {
    saved = JSON.parse(json);
  } catch {
    return [];
  }

  if (
    !isRecord(saved) ||
    saved.version !== VERSION ||
    !Array.isArray(saved.items)
  ) {
    return [];
  }

  const seen = new Set<string>();
  const items: CartItem[] = [];

  for (const item of saved.items) {
    if (
      !isRecord(item) ||
      !isCartProduct(item.product) ||
      typeof item.quantity !== "number" ||
      !Number.isInteger(item.quantity) ||
      seen.has(item.product.id)
    ) {
      continue;
    }

    const quantity = Math.min(item.quantity, maxQuantity(item.product));
    if (quantity < 1) continue;

    seen.add(item.product.id);
    items.push({ product: item.product, quantity });
  }

  return items;
};

const serialize = (items: CartItem[]) =>
  JSON.stringify({ version: VERSION, items } satisfies SavedCart);

// Storage may be missing or refuse access (some private modes, a full
// quota). The cart then lasts until the page is closed, which is fine.
const read = () => {
  try {
    return window.localStorage.getItem(CART_STORAGE_KEY);
  } catch {
    return null;
  }
};

const write = (items: CartItem[]) => {
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(CART_STORAGE_KEY, serialize(items));
    }
  } catch {
    // See above: keeping it in memory only is the fallback.
  }
};

/** The cart saved by the last visit, to start the store with. */
export const loadCart = (): CartState => ({ items: parseCart(read()) });

/**
 * Saves the cart whenever it changes, and takes over changes made in
 * other tabs, so every open tab shows the same cart.
 */
export const persistCart = (store: Store<{ cart: CartState }>) => {
  let saved = store.getState().cart.items;
  // True while applying another tab's cart, which is already saved.
  let applyingOtherTab = false;

  store.subscribe(() => {
    const { items } = store.getState().cart;

    if (items === saved) return;
    saved = items;

    if (!applyingOtherTab) write(items);
  });

  // Fired only in the other tabs, never in the one that wrote.
  window.addEventListener("storage", (event) => {
    if (event.key !== CART_STORAGE_KEY && event.key !== null) return;

    applyingOtherTab = true;
    try {
      store.dispatch(cartReplaced(parseCart(event.newValue)));
    } finally {
      applyingOtherTab = false;
    }
  });
};
