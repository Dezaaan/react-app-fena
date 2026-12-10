import { httpClient } from "@/shared/api/httpClient";
import type {
  CheckoutCustomer,
  Order,
  OrderInput,
  OrderQuote,
  OrdersPage,
  OrdersQuery,
  SentEmail,
} from "@/features/orders/types";

type RequestConfig = { signal?: AbortSignal };

export const ordersApi = {
  /**
   * The customer with this email, and their coupons. Fails with
   * CUSTOMER_NOT_FOUND when no customer has it. A POST, so the email stays
   * out of URLs and logs.
   */
  findCustomer: (email: string, { signal }: RequestConfig = {}) =>
    httpClient.post<CheckoutCustomer>(
      "/orders/customer",
      { email },
      { signal },
    ),

  /**
   * Prices the order without placing it. Fails like placing it would, e.g.
   * CUSTOMER_NOT_FOUND for an unknown email, so it also checks the email
   * and the coupon.
   */
  quote: (input: OrderInput, { signal }: RequestConfig = {}) =>
    httpClient.post<OrderQuote>("/orders/quote", input, { signal }),

  /**
   * Places the order. Repeating a call with the same `idempotencyKey`
   * returns the order the first call placed instead of placing another, so
   * a retry after a lost response is safe.
   */
  place: (input: OrderInput, idempotencyKey: string) =>
    httpClient.post<Order>("/orders", input, {
      headers: { "Idempotency-Key": idempotencyKey },
    }),

  /** Every customer's orders, newest first. Needs `orders.view`. */
  list: (query: OrdersQuery = {}, { signal }: RequestConfig = {}) =>
    httpClient.get<OrdersPage>("/orders", { query, signal }),

  getOrder: (orderId: string, { signal }: RequestConfig = {}) =>
    httpClient.get<Order>(`/orders/${encodeURIComponent(orderId)}`, {
      signal,
    }),

  /**
   * Charges a declined order again (202), answering with the order, its
   * payment processing. 409 ORDER_ALREADY_PAID, ORDER_EXPIRED or
   * PAYMENT_IN_PROGRESS when there is nothing to pay.
   */
  retryPayment: (orderId: string) =>
    httpClient.post<Order>(`/orders/${encodeURIComponent(orderId)}/payments`),

  /**
   * The order's confirmation email as the customer received it. 404
   * EMAIL_NOT_SENT until it has gone out.
   */
  getConfirmationEmail: (orderId: string, { signal }: RequestConfig = {}) =>
    httpClient.get<SentEmail>(
      `/orders/${encodeURIComponent(orderId)}/confirmation-email`,
      { signal },
    ),
};
