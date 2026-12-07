export type Currency = "GBP" | "EUR";

const formatters: Record<Currency, Intl.NumberFormat> = {
  GBP: new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }),
  EUR: new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }),
};

/**
 * An amount in minor units (pence, cents), as the API sends money, shown
 * in the currency: 49900 GBP is "£499.00". Both currencies have 2 decimals.
 */
export const formatMoney = (amountMinor: number, currency: Currency) =>
  formatters[currency].format(amountMinor / 100);
