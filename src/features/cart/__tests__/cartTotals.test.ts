import { describe, expect, it } from "vitest";

import { lineTotal, subtotal } from "@/features/cart/helpers/cartTotals";
import type { CartItem, CartProduct } from "@/features/cart/types";

const item = (
  name: string,
  priceList: CartProduct["priceList"],
  quantity: number,
): CartItem => ({
  product: {
    id: name,
    name,
    category: null,
    inStock: 10,
    allowSellingWhenOutOfStock: false,
    priceList,
  },
  quantity,
});

const lamp = item("Desk Lamp", { gbpMinor: 2999, eurMinor: 3499 }, 2);
const clock = item("Wall Clock", { gbpMinor: 1999 }, 1);
const speaker = item("Bluetooth Speaker", { eurMinor: 6999 }, 1);

describe("cart totals", () => {
  it("multiplies the unit price by the quantity", () => {
    expect(lineTotal(lamp, "GBP")).toBe(5998);
    expect(lineTotal(clock, "EUR")).toBeUndefined();
  });

  it("adds up the cart in each currency", () => {
    expect(subtotal([lamp, clock], "GBP")).toEqual({
      available: true,
      amountMinor: 7997,
    });
    expect(subtotal([], "EUR")).toEqual({ available: true, amountMinor: 0 });
  });

  it("names the products a currency can't pay for", () => {
    expect(subtotal([lamp, clock, speaker], "EUR")).toEqual({
      available: false,
      notSold: [clock.product],
    });
    expect(subtotal([speaker], "GBP")).toEqual({
      available: false,
      notSold: [speaker.product],
    });
  });
});
