import {
  MAX_PAGE_SIZE,
  type CursorPagination,
  type OffsetPagination,
  type Paginated,
  type UncountedPagination,
} from "@/shared/api/pagination";
import type {
  Product,
  ProductAvailability,
  ProductCategoryFilter,
  ProductSortField,
} from "@/features/products/types";

/**
 * GET /products as the backend implements it (products.schema.ts,
 * products.cursor.ts and the Postgres repository): validated query,
 * case-insensitive "contains" search, sorting with ties broken by id, then
 * one page, by number or after a cursor. Page-number answers count up to
 * MAX_COUNTED_PRODUCTS, except with a text filter (search, name or
 * description), which isn't counted.
 */

/** The backend stops counting here; totals above it are "1,000+". */
export const MAX_COUNTED_PRODUCTS = 1_000;

const SORT_FIELDS: ProductSortField[] = ["name", "inStock"];

const CATEGORY_FILTERS: ProductCategoryFilter[] = [
  "furniture",
  "electronics",
  "none",
];

const AVAILABILITY_FILTERS: ProductAvailability[] = [
  "in_stock",
  "backorder",
  "sold_out",
];

const availabilityOf = (product: Product): ProductAvailability =>
  product.inStock > 0
    ? "in_stock"
    : product.allowSellingWhenOutOfStock
      ? "backorder"
      : "sold_out";

type FieldErrors = Record<string, string[]>;

export type ProductsQueryResult =
  | {
      ok: true;
      page: Paginated<
        Product,
        OffsetPagination | UncountedPagination | CursorPagination
      >;
    }
  | {
      ok: false;
      code: "VALIDATION_ERROR" | "INVALID_CURSOR" | "CURSOR_MISMATCH";
      message: string;
      fieldErrors?: FieldErrors;
      formErrors?: string[];
    };

/** What a cursor holds: the page's sort and filters, and its last product. */
type ProductsCursor = {
  sortBy: ProductSortField;
  sortOrder: "asc" | "desc";
  search?: string;
  name?: string;
  description?: string;
  category?: ProductCategoryFilter;
  availability?: ProductAvailability;
  value: string | number;
  id: string;
};

const toBase64Url = (text: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");

const fromBase64Url = (text: string) => {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return new TextDecoder().decode(
    Uint8Array.from(binary, (char) => char.charCodeAt(0)),
  );
};

export const encodeProductsCursor = (cursor: ProductsCursor) =>
  toBase64Url(JSON.stringify(cursor));

const decodeProductsCursor = (text: string): ProductsCursor | null => {
  try {
    const value: unknown = JSON.parse(fromBase64Url(text));
    if (typeof value !== "object" || value === null) return null;

    const cursor = value as Partial<ProductsCursor>;
    const valid =
      SORT_FIELDS.includes(cursor.sortBy as ProductSortField) &&
      (cursor.sortOrder === "asc" || cursor.sortOrder === "desc") &&
      typeof cursor.id === "string" &&
      (cursor.sortBy === "name"
        ? typeof cursor.value === "string"
        : Number.isInteger(cursor.value));

    return valid ? (cursor as ProductsCursor) : null;
  } catch {
    return null;
  }
};

const positiveInt = (
  value: string | null,
  fallback: number,
  name: string,
  errors: FieldErrors,
  max?: number,
) => {
  if (value === null) return fallback;

  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) {
    errors[name] = ["Too small: expected number to be >0"];
  } else if (max !== undefined && number > max) {
    errors[name] = [`Too big: expected number to be <=${max}`];
  }
  return number;
};

const trimmed = (value: string | null) => value?.trim() || undefined;

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export const queryProducts = (
  products: Product[],
  params: URLSearchParams,
): ProductsQueryResult => {
  const errors: FieldErrors = {};
  const pageParam = params.get("page");
  const cursorParam = params.get("cursor");
  const page = positiveInt(pageParam, 1, "page", errors);
  const pageSize = positiveInt(
    params.get("pageSize"),
    20,
    "pageSize",
    errors,
    MAX_PAGE_SIZE,
  );
  const sortByParam = params.get("sortBy");
  const sortOrderParam = params.get("sortOrder");
  const categoryParam = params.get("category");
  const availabilityParam = params.get("availability");

  if (sortByParam !== null && !SORT_FIELDS.includes(sortByParam as never)) {
    errors.sortBy = ["Invalid option"];
  }
  if (
    sortOrderParam !== null &&
    sortOrderParam !== "asc" &&
    sortOrderParam !== "desc"
  ) {
    errors.sortOrder = ["Invalid option"];
  }
  if (
    categoryParam !== null &&
    !CATEGORY_FILTERS.includes(categoryParam as never)
  ) {
    errors.category = ["Invalid option"];
  }
  if (
    availabilityParam !== null &&
    !AVAILABILITY_FILTERS.includes(availabilityParam as never)
  ) {
    errors.availability = ["Invalid option"];
  }

  const formErrors =
    pageParam !== null && cursorParam !== null
      ? ["Use either page or cursor, not both"]
      : [];

  if (Object.keys(errors).length > 0 || formErrors.length > 0) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Invalid request data",
      fieldErrors: errors,
      formErrors,
    };
  }

  const requested = {
    sortBy: (sortByParam ?? undefined) as ProductSortField | undefined,
    sortOrder: (sortOrderParam ?? undefined) as "asc" | "desc" | undefined,
    search: trimmed(params.get("search")),
    name: trimmed(params.get("name")),
    description: trimmed(params.get("description")),
    category: (categoryParam ?? undefined) as ProductCategoryFilter | undefined,
    availability: (availabilityParam ?? undefined) as
      | ProductAvailability
      | undefined,
  };

  let cursor: ProductsCursor | null = null;
  if (cursorParam !== null) {
    cursor = decodeProductsCursor(cursorParam);
    if (!cursor) {
      return {
        ok: false,
        code: "INVALID_CURSOR",
        message: "The cursor is not valid",
      };
    }

    // Sort and filters may be repeated next to the cursor, but not changed.
    const conflicts = (Object.keys(requested) as (keyof typeof requested)[])
      .filter((key) => requested[key] !== undefined)
      .some((key) => requested[key] !== cursor?.[key]);
    if (conflicts) {
      return {
        ok: false,
        code: "CURSOR_MISMATCH",
        message:
          "The cursor belongs to a different sort or filter; start again without it",
      };
    }
  }

  const sortBy = cursor?.sortBy ?? requested.sortBy ?? "name";
  const sortOrder = cursor?.sortOrder ?? requested.sortOrder ?? "asc";
  const search = cursor ? cursor.search : requested.search;
  const name = cursor ? cursor.name : requested.name;
  const description = cursor ? cursor.description : requested.description;
  const category = cursor ? cursor.category : requested.category;
  const availability = cursor ? cursor.availability : requested.availability;

  const lowerSearch = search?.toLowerCase();
  const lowerName = name?.toLowerCase();
  const lowerDescription = description?.toLowerCase();
  const matching = products.filter(
    (product) =>
      (!lowerSearch ||
        product.name.toLowerCase().includes(lowerSearch) ||
        product.shortDescription.toLowerCase().includes(lowerSearch)) &&
      (!lowerName || product.name.toLowerCase().includes(lowerName)) &&
      (!lowerDescription ||
        product.shortDescription.toLowerCase().includes(lowerDescription)) &&
      (!category ||
        (category === "none"
          ? product.category === null
          : product.category === category)) &&
      (!availability || availabilityOf(product) === availability),
  );

  const direction = sortOrder === "asc" ? 1 : -1;
  const compare = (
    a: { value: string | number; id: string },
    b: typeof a,
  ) => {
    const byValue =
      typeof a.value === "number" && typeof b.value === "number"
        ? a.value - b.value
        : String(a.value).localeCompare(String(b.value));
    return direction * (byValue || compareText(a.id, b.id));
  };
  const keyOf = (product: Product) => ({
    value: product[sortBy],
    id: product.id,
  });

  const sorted = matching.toSorted((a, b) => compare(keyOf(a), keyOf(b)));

  const start = cursor
    ? (() => {
        const index = sorted.findIndex(
          (product) => compare(keyOf(product), cursor) > 0,
        );
        return index === -1 ? sorted.length : index;
      })()
    : (page - 1) * pageSize;
  const items = sorted.slice(start, start + pageSize);
  const last = items.at(-1);

  const nextCursor =
    last && start + pageSize < sorted.length
      ? encodeProductsCursor({
          sortBy,
          sortOrder,
          ...(search && { search }),
          ...(name && { name }),
          ...(description && { description }),
          ...(category && { category }),
          ...(availability && { availability }),
          value: last[sortBy],
          id: last.id,
        })
      : null;

  if (cursor) {
    return { ok: true, page: { items, pagination: { pageSize, nextCursor } } };
  }

  // Text searches aren't counted.
  if (search || name || description) {
    return {
      ok: true,
      page: { items, pagination: { page, pageSize, nextCursor } },
    };
  }

  const totalItems = Math.min(sorted.length, MAX_COUNTED_PRODUCTS);

  return {
    ok: true,
    page: {
      items,
      pagination: {
        page,
        pageSize,
        totalItems,
        totalPages: Math.ceil(totalItems / pageSize),
        totalItemsCapped: sorted.length > MAX_COUNTED_PRODUCTS,
        nextCursor,
      },
    },
  };
};
