import { TABLE_PARAMS } from "@/shared/components/Table/useTableUrlState";
import type {
  ProductAvailability,
  ProductCategoryFilter,
  ProductSortField,
  ProductsQuery,
  SortOrder,
} from "@/features/products/types";

export const PRODUCT_PAGE_SIZES = [20, 50, 100] as const;
export const DEFAULT_PRODUCT_PAGE_SIZE = 20;

/** Matches the backend's default: by name, A to Z. */
export const DEFAULT_PRODUCT_SORT = {
  columnId: "name",
  order: "asc",
} as const satisfies { columnId: ProductSortField; order: SortOrder };

/** URL parameters edited by the filter inputs; also sent to the API. */
export const PRODUCT_FILTER_KEYS = [
  "search",
  "name",
  "description",
  "category",
  "availability",
] as const;

export const CATEGORY_FILTER_OPTIONS: {
  value: ProductCategoryFilter;
  label: string;
}[] = [
  { value: "furniture", label: "Furniture" },
  { value: "electronics", label: "Electronics" },
  { value: "none", label: "No category" },
];

/** Same words as the stock column shows. */
export const AVAILABILITY_FILTER_OPTIONS: {
  value: ProductAvailability;
  label: string;
}[] = [
  { value: "in_stock", label: "In stock" },
  { value: "backorder", label: "Backorder" },
  { value: "sold_out", label: "Sold out" },
];

const SORT_FIELDS: readonly string[] = ["name", "inStock"];

const CATEGORY_FILTERS: readonly string[] = CATEGORY_FILTER_OPTIONS.map(
  (option) => option.value,
);

const AVAILABILITY_FILTERS: readonly string[] = AVAILABILITY_FILTER_OPTIONS.map(
  (option) => option.value,
);

// The backend's cursors are base64url. Anything else can't be one, so it
// isn't sent.
const CURSOR_PATTERN = /^[A-Za-z0-9_-]{1,1000}$/;

const text = (value: string | null) => {
  const trimmed = value?.trim().slice(0, 200);
  return trimmed || undefined;
};

/**
 * The products page URL as an API query. Anything invalid (a hand-edited
 * URL) falls back to the default instead of making the backend answer 400.
 *
 * With a cursor, only the cursor and page size are sent: the cursor
 * carries its own sort and filters, and the backend rejects a page number
 * next to it, or sort and filters that differ from it.
 */
export const productsQueryFromUrl = (
  params: URLSearchParams,
): ProductsQuery => {
  const page = Number(params.get(TABLE_PARAMS.page));
  const pageSizeParam = Number(params.get(TABLE_PARAMS.pageSize));
  const pageSize = (PRODUCT_PAGE_SIZES as readonly number[]).includes(
    pageSizeParam,
  )
    ? pageSizeParam
    : DEFAULT_PRODUCT_PAGE_SIZE;
  const cursor = params.get(TABLE_PARAMS.cursor);
  const sortBy = params.get(TABLE_PARAMS.sortBy) ?? "";
  const sortOrder = params.get(TABLE_PARAMS.sortOrder);
  const category = params.get("category") ?? "";
  const availability = params.get("availability") ?? "";

  if (cursor && CURSOR_PATTERN.test(cursor)) {
    return { cursor, pageSize };
  }

  return {
    page: Number.isInteger(page) && page > 1 ? page : 1,
    pageSize,
    search: text(params.get("search")),
    name: text(params.get("name")),
    description: text(params.get("description")),
    category: CATEGORY_FILTERS.includes(category)
      ? (category as ProductCategoryFilter)
      : undefined,
    availability: AVAILABILITY_FILTERS.includes(availability)
      ? (availability as ProductAvailability)
      : undefined,
    sortBy: SORT_FIELDS.includes(sortBy)
      ? (sortBy as ProductSortField)
      : DEFAULT_PRODUCT_SORT.columnId,
    sortOrder:
      sortOrder === "asc" || sortOrder === "desc"
        ? sortOrder
        : DEFAULT_PRODUCT_SORT.order,
  };
};
