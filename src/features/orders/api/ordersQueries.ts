import { queryOptions } from "@tanstack/react-query";

import { ordersApi } from "@/features/orders/api/ordersApi";
import type { OrderInput, OrdersQuery } from "@/features/orders/types";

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

  detail: (orderId: string) =>
    queryOptions({
      queryKey: ordersKeys.detail(orderId),
      queryFn: ({ signal }) => ordersApi.getOrder(orderId, { signal }),
    }),
};
