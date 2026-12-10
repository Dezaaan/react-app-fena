import { describe, expect, it } from "vitest";

import {
  emailPhase,
  formatCountdown,
  isPaymentSlow,
  paymentPhase,
  SLOW_PAYMENT_MS,
} from "@/features/orders/helpers/payment";
import type { Order, PaymentAttempt } from "@/features/orders/types";

const EXPIRES_AT = "2026-12-10T12:10:00.000Z";
const BEFORE = Date.parse(EXPIRES_AT) - 1;
const AFTER = Date.parse(EXPIRES_AT);

const charge = (changes: Partial<PaymentAttempt> = {}): PaymentAttempt => ({
  id: "attempt",
  kind: "charge",
  status: "processing",
  amountMinor: 1_000,
  failureReason: null,
  createdAt: "2026-12-10T12:00:00.000Z",
  completedAt: null,
  ...changes,
});

const order = (
  changes: Partial<
    Pick<Order, "status" | "paymentStatus" | "expiresAt" | "payments">
  > = {},
) => ({
  status: "pending" as const,
  paymentStatus: "pending" as const,
  expiresAt: EXPIRES_AT,
  payments: [] as PaymentAttempt[],
  ...changes,
});

describe("paymentPhase", () => {
  it.each([
    ["pending", "pending", "awaiting"],
    ["pending", "processing", "paying"],
    ["pending", "failed", "declined"],
    ["completed", "paid", "paid"],
    ["abandoned", "expired", "expired"],
    ["completed", "refund_pending", "refunding"],
    ["completed", "refunded", "refunded"],
  ] as const)("%s and %s: %s", (status, paymentStatus, phase) => {
    expect(paymentPhase(order({ status, paymentStatus }), BEFORE)).toBe(phase);
  });

  it("counts an unpaid order past its time as expired", () => {
    expect(paymentPhase(order({ paymentStatus: "failed" }), AFTER)).toBe(
      "expired",
    );
    expect(paymentPhase(order(), AFTER)).toBe("expired");
  });

  it("goes by the statuses alone without the time", () => {
    expect(paymentPhase(order({ paymentStatus: "failed" }))).toBe("declined");
  });

  it("keeps waiting for a charge under way past the order's time", () => {
    expect(paymentPhase(order({ paymentStatus: "processing" }), AFTER)).toBe(
      "paying",
    );
  });
});

describe("formatCountdown", () => {
  it.each([
    [600_000, "10:00"],
    [462_000, "7:42"],
    [461_001, "7:42"],
    [9_000, "0:09"],
    [1, "0:01"],
    [0, "0:00"],
    [-5_000, "0:00"],
  ])("%i ms: %s", (milliseconds, text) => {
    expect(formatCountdown(milliseconds)).toBe(text);
  });
});

describe("isPaymentSlow", () => {
  const startedAt = Date.parse(charge().createdAt);

  it("is slow once the charge has waited 30 seconds", () => {
    const paying = order({ paymentStatus: "processing", payments: [charge()] });

    expect(isPaymentSlow(paying, startedAt + SLOW_PAYMENT_MS - 1)).toBe(false);
    expect(isPaymentSlow(paying, startedAt + SLOW_PAYMENT_MS)).toBe(true);
  });

  it("is slow at once when the backend gave up on the charge", () => {
    const dead = order({
      paymentStatus: "processing",
      payments: [charge({ status: "dead" })],
    });

    expect(isPaymentSlow(dead, startedAt)).toBe(true);
  });

  it("goes by the latest charge", () => {
    const retried = order({
      paymentStatus: "processing",
      payments: [
        charge({ status: "failed", failureReason: "Card expired" }),
        charge({ createdAt: "2026-12-10T12:05:00.000Z" }),
      ],
    });

    expect(isPaymentSlow(retried, startedAt + SLOW_PAYMENT_MS)).toBe(false);
  });

  it("isn't slow once the payment is answered", () => {
    const paid = order({
      status: "completed",
      paymentStatus: "paid",
      payments: [charge({ status: "succeeded" })],
    });

    expect(isPaymentSlow(paid, startedAt + SLOW_PAYMENT_MS * 2)).toBe(false);
  });
});

describe("emailPhase", () => {
  it.each([
    ["pending", "sending"],
    ["sending", "sending"],
    ["sent", "sent"],
    ["dead", "delayed"],
  ] as const)("%s: %s", (status, phase) => {
    expect(
      emailPhase({
        confirmationEmail: {
          status,
          sentAt: status === "sent" ? "2026-12-10T12:01:00.000Z" : null,
        },
      }),
    ).toBe(phase);
  });

  it("has none before the order is paid", () => {
    expect(emailPhase({ confirmationEmail: null })).toBe("none");
  });
});
