import { queryOptions } from "@tanstack/react-query";

import { ordersApi } from "@/features/orders/api/ordersApi";
import { emailPhase } from "@/features/orders/helpers/payment";
import type { OrderInput, OrdersQuery } from "@/features/orders/types";

/**
 * How often an order is asked for again while its payment, or then its
 * confirmation email, is under way.
 */
export const PAYMENT_POLL_INTERVAL_MS = 2_000;

export const ordersKeys = {
  all: ["orders"] as const,
  customers: () => [...ordersKeys.all, "customer"] as const,
  customer: (email: string) => [...ordersKeys.customers(), email] as const,
  quotes: () => [...ordersKeys.all, "quote"] as const,
  quote: (input: OrderInput) => [...ordersKeys.quotes(), input] as const,
  lists: () => [...ordersKeys.all, "list"] as const,
  list: (query: OrdersQuery) => [...ordersKeys.lists(), query] as const,
  details: () => [...ordersKeys.all, "detail"] as const,
  detail: (orderId: string) => [...ordersKeys.details(), orderId] as const,
  confirmationEmail: (orderId: string) =>
    [...ordersKeys.detail(orderId), "confirmation-email"] as const,
};

export const ordersQueries = {
  /** The customer checking out, by their lowercased email. */
  customer: (email: string) =>
    queryOptions({
      queryKey: ordersKeys.customer(email),
      queryFn: ({ signal }) => ordersApi.findCustomer(email, { signal }),
    }),

  /**
   * The order priced for review. The input is the key, so a change to the
   * cart, email or coupon prices it again.
   */
  quote: (input: OrderInput) =>
    queryOptions({
      queryKey: ordersKeys.quote(input),
      // Stock and coupons may change after it was priced; placing the
      // order checks everything again.
      queryFn: ({ signal }) => ordersApi.quote(input, { signal }),
    }),

  /** One page of the orders list; each page is cached on its own. */
  list: (query: OrdersQuery = {}) =>
    queryOptions({
      queryKey: ordersKeys.list(query),
      queryFn: ({ signal }) => ordersApi.list(query, { signal }),
    }),

  /**
   * One order. While a charge is under way it is asked for again every
   * couple of seconds, until the payment has an answer; once paid, until
   * its confirmation email has gone out (or is delayed, when the backend
   * sends it much later).
   */
  detail: (orderId: string) =>
    queryOptions({
      queryKey: ordersKeys.detail(orderId),
      queryFn: ({ signal }) => ordersApi.getOrder(orderId, { signal }),
      refetchInterval: ({ state: { data: order } }) =>
        order &&
        (order.paymentStatus === "processing" ||
          emailPhase(order) === "sending")
          ? PAYMENT_POLL_INTERVAL_MS
          : false,
    }),

  /** The order's confirmation email; once sent, it never changes. */
  confirmationEmail: (orderId: string) =>
    queryOptions({
      queryKey: ordersKeys.confirmationEmail(orderId),
      queryFn: ({ signal }) =>
        ordersApi.getConfirmationEmail(orderId, { signal }),
      staleTime: Infinity,
    }),
};
