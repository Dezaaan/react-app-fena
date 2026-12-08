import type { CartItem, CartProduct } from "@/features/cart/types";
import type { Currency } from "@/shared/utils/formatMoney";

/** The product's price in `currency`, in minor units; undefined when it isn't sold in it. */
export const unitPrice = (
  { priceList }: CartProduct,
  currency: Currency,
): number | undefined =>
  currency === "GBP" ? priceList.gbpMinor : priceList.eurMinor;

/** Unit price × quantity in minor units; undefined when not sold in `currency`. */
export const lineTotal = (
  { product, quantity }: CartItem,
  currency: Currency,
): number | undefined => {
  const price = unitPrice(product, currency);
  return price === undefined ? undefined : price * quantity;
};

export type Subtotal =
  | { available: true; amountMinor: number }
  /** Some products aren't sold in the currency, so no order in it is possible. */
  | { available: false; notSold: CartProduct[] };

/**
 * The cart's total in `currency`, excluding VAT and discounts. Which
 * currency the order is charged in depends on the customer, who is only
 * known when the order is created, so the cart shows both.
 */
export const subtotal = (items: CartItem[], currency: Currency): Subtotal => {
  const notSold = items
    .filter((item) => unitPrice(item.product, currency) === undefined)
    .map((item) => item.product);

  if (notSold.length > 0) {
    return { available: false, notSold };
  }

  return {
    available: true,
    amountMinor: items.reduce(
      (sum, item) => sum + (lineTotal(item, currency) ?? 0),
      0,
    ),
  };
};
