import { generatePath } from "react-router-dom";

import { ROUTES } from "@/app/router/routes";
import type {
  AppliedCoupon,
  Country,
  OrderStatus,
  PaymentStatus,
} from "@/features/orders/types";

export const COUNTRY_NAMES: Record<Country, string> = {
  GB: "United Kingdom",
  IE: "Ireland",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  completed: "Completed",
  abandoned: "Abandoned",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "Awaiting payment",
  processing: "Taking payment",
  paid: "Paid",
  failed: "Declined",
  expired: "Expired",
  refund_pending: "Refunding",
  refunded: "Refunded",
};

/** "10% off everything", "15% off furniture". */
export const couponDescription = ({
  discountPercentage,
  category,
}: Pick<AppliedCoupon, "discountPercentage" | "category">) =>
  `${discountPercentage}% off ${category ?? "everything"}`;

/** The order page of `orderId`. */
export const orderPath = (orderId: string) =>
  generatePath(ROUTES.ORDER, { orderId });

/** The end of the order's id, "#9F3B1C2A": enough to tell orders apart. */
export const shortOrderNumber = (orderId: string) =>
  `#${orderId.slice(-8).toUpperCase()}`;

// In the viewer's own time zone: the payment deadline is a time to act on.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});
const timeFormat = new Intl.DateTimeFormat("en-GB", { timeStyle: "short" });

/** "8 Dec 2026, 14:25". */
export const formatDateTime = (iso: string) =>
  dateTimeFormat.format(new Date(iso));

/** "14:25". */
export const formatTime = (iso: string) => timeFormat.format(new Date(iso));
