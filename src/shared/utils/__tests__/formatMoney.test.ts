import { describe, expect, it } from "vitest";

import { formatMoney } from "@/shared/utils/formatMoney";

describe("formatMoney", () => {
  it("turns minor units into the currency's major units", () => {
    expect(formatMoney(49900, "GBP")).toBe("£499.00");
    expect(formatMoney(6999, "EUR")).toBe("€69.99");
  });

  it("keeps both decimals for small amounts", () => {
    expect(formatMoney(5, "GBP")).toBe("£0.05");
    expect(formatMoney(0, "EUR")).toBe("€0.00");
  });

  it("groups thousands", () => {
    expect(formatMoney(104900000, "EUR")).toBe("€1,049,000.00");
  });
});
