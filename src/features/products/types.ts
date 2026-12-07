import type { SortOrder } from "@/shared/components/Table/types";

export type { SortOrder };

export type ProductCategory = "furniture" | "electronics";

/** A product as GET /products returns it. */
export type Product = {
  id: string;
  name: string;
  shortDescription: string;
  /**
   * Below 0 only when `allowSellingWhenOutOfStock`: units ordered that
   * aren't in stock.
   */
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
  category: ProductCategory | null;
  /**
   * Prices in minor units (pence, cents), excluding VAT. A currency is
   * missing when the product isn't sold in it.
   */
  priceList: {
    gbpMinor?: number;
    eurMinor?: number;
  };
};

export type ProductSortField = "name" | "inStock";

/** "none": products without a category. */
export type ProductCategoryFilter = ProductCategory | "none";

/**
 * in_stock: stock above 0. backorder: none in stock but still sold.
 * sold_out: none in stock and not sold.
 */
export type ProductAvailability = "in_stock" | "backorder" | "sold_out";

/** GET /products query. Every field is optional; the backend has defaults. */
export type ProductsQuery = {
  /** 1-based, default 1. Not sent together with `cursor`. */
  page?: number;
  /**
   * `nextCursor` from an earlier page: continues right after it, with that
   * page's sort and filters (the backend answers CURSOR_MISMATCH when other
   * ones are sent). The answer has no page number or total.
   */
  cursor?: string;
  /** Default 20, at most MAX_PAGE_SIZE (100). */
  pageSize?: number;
  /** Matches name or description, case-insensitive. Not counted. */
  search?: string;
  /** Matches the name, case-insensitive. Not counted. */
  name?: string;
  /** Matches the description, case-insensitive. Not counted. */
  description?: string;
  category?: ProductCategoryFilter;
  availability?: ProductAvailability;
  /** Default "name". */
  sortBy?: ProductSortField;
  /** Default "asc". */
  sortOrder?: SortOrder;
};
