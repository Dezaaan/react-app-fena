import { PAYMENT_STATUS_LABELS } from "@/features/orders/helpers/orderLabels";
import type { OrdersQuery, PaymentStatus } from "@/features/orders/types";
import { TABLE_PARAMS } from "@/shared/components/Table/useTableUrlState";

export const ORDER_PAGE_SIZES = [20, 50, 100] as const;
export const DEFAULT_ORDER_PAGE_SIZE = 20;

/** The only order the backend lists them in; the table doesn't sort. */
export const DEFAULT_ORDER_SORT = {
  columnId: "createdAt",
  order: "desc",
} as const;

/** URL parameters edited by the filter inputs; also sent to the API. */
export const ORDER_FILTER_KEYS = ["customer", "paymentStatus"] as const;

export const PAYMENT_STATUS_FILTER_OPTIONS = (
  Object.entries(PAYMENT_STATUS_LABELS) as [PaymentStatus, string][]
).map(([value, label]) => ({ value, label }));

const isPaymentStatus = (value: string | null): value is PaymentStatus =>
  value !== null && value in PAYMENT_STATUS_LABELS;

/**
 * The orders page URL as an API query. Anything invalid (a hand-edited
 * URL) falls back to the default instead of making the backend answer 400.
 */
export const ordersQueryFromUrl = (params: URLSearchParams): OrdersQuery => {
  const page = Number(params.get(TABLE_PARAMS.page));
  const pageSize = Number(params.get(TABLE_PARAMS.pageSize));
  const customer = params.get("customer")?.trim().slice(0, 254);
  const paymentStatus = params.get("paymentStatus");

  return {
    page: Number.isInteger(page) && page > 1 ? Math.min(page, 10_000) : 1,
    pageSize: (ORDER_PAGE_SIZES as readonly number[]).includes(pageSize)
      ? pageSize
      : DEFAULT_ORDER_PAGE_SIZE,
    ...(customer && { customer }),
    ...(isPaymentStatus(paymentStatus) && { paymentStatus }),
  };
};
