import { queryOptions } from "@tanstack/react-query";

import { productsApi } from "@/features/products/api/productsApi";
import type { ProductsQuery } from "@/features/products/types";

/**
 * Cache keys for products, from broad to narrow. Invalidating a broader key
 * also covers the narrower ones: after an order changes stock,
 * `invalidateQueries({ queryKey: productsKeys.all })` refetches every list.
 */
export const productsKeys = {
  all: ["products"] as const,
  lists: () => [...productsKeys.all, "list"] as const,
  list: (query: ProductsQuery) => [...productsKeys.lists(), query] as const,
};

/**
 * What to fetch for each key. The loader and the page use the same
 * definition, so they share one cache entry.
 */
export const productsQueries = {
  /**
   * One page of products; `query` is part of the key, so each page is
   * cached on its own. With `cursor` in the query, the page has no total.
   */
  list: (query: ProductsQuery = {}) =>
    queryOptions({
      queryKey: productsKeys.list(query),
      queryFn: ({ signal }) => productsApi.getProducts(query, { signal }),
    }),
};
