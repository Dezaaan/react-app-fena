import type { Order, PaymentAttempt } from "@/features/orders/types";

/**
 * Where the order's payment is, as the customer sees it:
 * - awaiting: no payment asked for yet;
 * - paying: a charge is under way;
 * - declined: the last charge was declined; the customer may pay again;
 * - paid;
 * - expired: not paid in time;
 * - refunding, refunded: a paid order given back.
 */
export type PaymentPhase =
  | "awaiting"
  | "paying"
  | "declined"
  | "paid"
  | "expired"
  | "refunding"
  | "refunded";

type PaymentFields = Pick<Order, "status" | "paymentStatus">;

export const paymentPhase = (order: PaymentFields): PaymentPhase => {
  switch (order.paymentStatus) {
    case "processing":
      return "paying";
    case "paid":
      return "paid";
    case "refund_pending":
      return "refunding";
    case "refunded":
      return "refunded";
    case "expired":
      return "expired";
    case "pending":
    case "failed":
      if (order.status === "abandoned") return "expired";
      return order.paymentStatus === "failed" ? "declined" : "awaiting";
  }
};

/** Whether the order has been paid for, refunded since or not. */
export const isPaid = (phase: PaymentPhase) =>
  phase === "paid" || phase === "refunding" || phase === "refunded";

/** The order's latest try to charge it, if any. */
export const latestCharge = (
  order: Pick<Order, "payments">,
): PaymentAttempt | null =>
  order.payments.findLast((attempt) => attempt.kind === "charge") ?? null;
