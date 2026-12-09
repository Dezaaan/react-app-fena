import type { Product } from "@/features/products/types";

/**
 * What the cart keeps of a product: enough to show it and limit its
 * quantity without asking the server again. A copy from when it was last
 * added, so stock and prices may have changed since; the backend checks
 * both again when the order is created.
 */
export type CartProduct = Pick<
  Product,
  | "id"
  | "name"
  | "category"
  | "priceList"
  | "inStock"
  | "allowSellingWhenOutOfStock"
>;

export type CartItem = {
  product: CartProduct;
  /** At least 1: an item whose quantity drops to 0 leaves the cart. */
  quantity: number;
};

export type CartState = {
  /** In the order they were added. */
  items: CartItem[];
};
