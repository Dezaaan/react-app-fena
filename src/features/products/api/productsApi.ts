import { httpClient } from "@/shared/api/httpClient";
import type { AnyPaginated } from "@/shared/api/pagination";
import type { Product, ProductsQuery } from "@/features/products/types";

type RequestConfig = { signal?: AbortSignal };

export const productsApi = {
  /**
   * One page of the catalogue: by page number (with a total unless a text
   * filter is set), or after a `cursor` (without one).
   */
  getProducts: (query: ProductsQuery = {}, { signal }: RequestConfig = {}) =>
    httpClient.get<AnyPaginated<Product>>("/products", { query, signal }),
};
