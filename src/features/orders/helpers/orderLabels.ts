import { generatePath } from "react-router-dom";

import { ROUTES } from "@/app/router/routes";
import type {
  AppliedCoupon,
  Country,
  PaymentStatus,
} from "@/features/orders/types";

export const COUNTRY_NAMES: Record<Country, string> = {
  GB: "United Kingdom",
  IE: "Ireland",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "Awaiting payment",
  paid: "Paid",
  expired: "Expired",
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
