/**
 * Pagination of a page asked for by number (`?page=N`, or no page and no
 * cursor). Only this kind has a total.
 */
export type OffsetPagination = {
  /** 1-based. */
  page: number;
  pageSize: number;
  /**
   * The backend stops counting at a limit (1,000 items), so a large total
   * is only "at least this many": see `totalItemsCapped`.
   */
  totalItems: number;
  totalPages: number;
  /** True when there are more items than `totalItems` says: show "1,000+". */
  totalItemsCapped: boolean;
  /** Continues right after this page; null on the last page. */
  nextCursor: string | null;
};

/**
 * Pagination of a page asked for by number with `search` or `title`. The
 * backend doesn't count matches (it would double the cost of a search), so
 * there's no total: Next is there while `nextCursor` is set. A first page
 * with no `nextCursor` holds all the matches.
 */
export type UncountedPagination = {
  /** 1-based. */
  page: number;
  pageSize: number;
  /** Null on the last page. */
  nextCursor: string | null;
};

/**
 * Pagination of a page asked for with `?cursor=…`. The backend skips the
 * count, so there's no page number or total: only the way on.
 */
export type CursorPagination = {
  pageSize: number;
  /** Null on the last page. */
  nextCursor: string | null;
};

/** One page of a list, as the backend returns it. */
export type Paginated<T, P = OffsetPagination> = {
  items: T[];
  pagination: P;
};

type AnyPagination = OffsetPagination | UncountedPagination | CursorPagination;

/** A page that may have come from any kind of request. */
export type AnyPaginated<T> = Paginated<T, AnyPagination>;

/** Asked for by number, with or without a total. */
export const hasPageNumber = (
  pagination: AnyPagination,
): pagination is OffsetPagination | UncountedPagination => "page" in pagination;

/** Has a total (possibly capped). */
export const isCountedPagination = (
  pagination: AnyPagination,
): pagination is OffsetPagination => "totalItems" in pagination;

/**
 * The exact number of items, when the page tells: a counted total below
 * the cap, or an uncounted first page with nothing after it.
 */
export const knownTotal = ({ items, pagination }: AnyPaginated<unknown>) => {
  if (isCountedPagination(pagination)) {
    return pagination.totalItemsCapped ? undefined : pagination.totalItems;
  }
  return hasPageNumber(pagination) &&
    pagination.page === 1 &&
    !pagination.nextCursor
    ? items.length
    : undefined;
};

/** "1,000", or "1,000+" when the backend stopped counting. */
export const formatTotal = ({
  totalItems,
  totalItemsCapped,
}: Pick<OffsetPagination, "totalItems" | "totalItemsCapped">) =>
  `${totalItems.toLocaleString("en-US")}${totalItemsCapped ? "+" : ""}`;

/** The backend's largest allowed `pageSize`. */
export const MAX_PAGE_SIZE = 100;
