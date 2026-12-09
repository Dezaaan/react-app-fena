import type { CartProduct } from "@/features/cart/types";

/**
 * The most of one product a single order may hold, even when it can be
 * sold out of stock. An assumption, not a rule from the business: it stops
 * a held-down "+" from creating an order nobody meant.
 */
export const MAX_QUANTITY_PER_PRODUCT = 99;

/** False when the product has no price at all, so nobody can be charged for it. */
const hasPrice = ({ priceList }: CartProduct) =>
  priceList.gbpMinor !== undefined || priceList.eurMinor !== undefined;

/**
 * How many of `product` the cart may hold: what is in stock, or up to the
 * per-product limit when it may be sold out of stock (a backorder). 0 means
 * it can't be added at all.
 */
export const maxQuantity = (product: CartProduct): number => {
  if (!hasPrice(product)) {
    return 0;
  }

  if (product.allowSellingWhenOutOfStock) {
    return MAX_QUANTITY_PER_PRODUCT;
  }

  return Math.min(Math.max(product.inStock, 0), MAX_QUANTITY_PER_PRODUCT);
};
