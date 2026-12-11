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

type PaymentFields = Pick<Order, "status" | "paymentStatus" | "expiresAt">;

/**
 * `now` (milliseconds) also counts an order past its `expiresAt` as
 * expired before the backend marks it so. Not while a charge is under
 * way: its answer may still arrive, and the backend still takes it.
 */
export const paymentPhase = (
  order: PaymentFields,
  now?: number,
): PaymentPhase => {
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
      if (now !== undefined && now >= Date.parse(order.expiresAt)) {
        return "expired";
      }
      return order.paymentStatus === "failed" ? "declined" : "awaiting";
  }
};

/**
 * Where the paid order's confirmation email is:
 * - none: not asked for (the order isn't paid);
 * - sending: on its way;
 * - sent;
 * - delayed: every try failed so far; the backend sends it again later.
 */
export type EmailPhase = "none" | "sending" | "sent" | "delayed";

export const emailPhase = ({
  confirmationEmail,
}: Pick<Order, "confirmationEmail">): EmailPhase => {
  switch (confirmationEmail?.status) {
    case undefined:
      return "none";
    case "pending":
    case "sending":
      return "sending";
    case "sent":
      return "sent";
    case "dead":
      return "delayed";
  }
};

/** Whether the order has been paid for, refunded since or not. */
export const isPaid = (phase: PaymentPhase) =>
  phase === "paid" || phase === "refunding" || phase === "refunded";

/**
 * How long a charge may take before it counts as slow. The backend asks a
 * provider that doesn't answer 5 times over about 30 seconds, then waits
 * for it to come back.
 */
export const SLOW_PAYMENT_MS = 30_000;

/** The order's latest try to charge it, if any. */
export const latestCharge = (
  order: Pick<Order, "payments">,
): PaymentAttempt | null =>
  order.payments.findLast((attempt) => attempt.kind === "charge") ?? null;

/** "7:42": minutes and seconds, rounded up, so 0:00 only once it is over. */
export const formatCountdown = (milliseconds: number) => {
  const seconds = Math.max(Math.ceil(milliseconds / 1000), 0);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

/**
 * Whether the charge under way is taking longer than usual: the provider
 * hasn't answered any of the backend's tries.
 */
export const isPaymentSlow = (
  order: Pick<Order, "paymentStatus" | "payments">,
  now: number,
) => {
  const charge = latestCharge(order);

  return (
    order.paymentStatus === "processing" &&
    charge !== null &&
    (charge.status === "dead" ||
      now - Date.parse(charge.createdAt) >= SLOW_PAYMENT_MS)
  );
};
