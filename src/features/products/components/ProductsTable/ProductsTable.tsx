import { useId } from "react";

import {
  formatTotal,
  hasPageNumber,
  isCountedPagination,
  knownTotal,
  type AnyPaginated,
} from "@/shared/api/pagination";
import { CursorPagination } from "@/shared/components/Pagination/CursorPagination";
import { Pagination } from "@/shared/components/Pagination/Pagination";
import { Table } from "@/shared/components/Table/Table";
import { useTableUrlState } from "@/shared/components/Table/useTableUrlState";
import {
  CATEGORY_FILTER_OPTIONS,
  DEFAULT_PRODUCT_PAGE_SIZE,
  DEFAULT_PRODUCT_SORT,
  PRODUCT_FILTER_KEYS,
  PRODUCT_PAGE_SIZES,
} from "@/features/products/helpers/productsQuery";
import type { Product } from "@/features/products/types";
import { columns } from "./columns";
import styles from "./ProductsTable.module.scss";

type ProductsTableProps = {
  /** The page of products for the current URL: by page number or cursor. */
  products: AnyPaginated<Product>;
};

/** Names the pager's navigation landmark, whichever pager is shown. */
const PAGER_LABEL = "Products pages";

const formatCount = (count: number) => count.toLocaleString("en-US");

const productsWord = (count: number) => (count === 1 ? "product" : "products");

/**
 * "Showing 21–40 of 45 products", "… of 1,000+ products" when the server
 * stopped counting, "No products found", "1 product". Text searches aren't
 * counted: "Showing 21–40 products". A page reached by cursor has no
 * position either: "Showing 20 more products".
 */
const summary = (products: AnyPaginated<Product>) => {
  const { items, pagination } = products;

  if (!hasPageNumber(pagination)) {
    return items.length === 0
      ? "No more products"
      : `Showing ${formatCount(items.length)} more ${productsWord(items.length)}`;
  }

  const { page, pageSize } = pagination;
  const total = knownTotal(products);

  if (total === 0) return "No products found";
  if (total !== undefined && total <= pageSize && page === 1) {
    return `${formatCount(total)} ${productsWord(total)}`;
  }
  if (items.length === 0) return `No products on page ${page}`;

  const first = (page - 1) * pageSize + 1;
  const last = first + items.length - 1;
  const of = isCountedPagination(pagination)
    ? ` of ${formatTotal(pagination)}`
    : "";
  return `Showing ${formatCount(first)}–${formatCount(last)}${of} products`;
};

/**
 * The catalogue one page at a time; filters, sorting and page live in the
 * URL. Page links reach as far as the server counts (1,000 products); Next
 * goes on from there by cursor. Text searches aren't counted, so their Next
 * is a cursor from the start.
 */
export const ProductsTable = ({ products }: ProductsTableProps) => {
  const pageSizeId = useId();
  const categoryId = useId();
  const {
    filters,
    onFilterChange,
    sort,
    onSortChange,
    pageSize,
    setPageSize,
    hrefForPage,
    hrefForCursor,
  } = useTableUrlState({
    filterKeys: PRODUCT_FILTER_KEYS,
    defaultSort: DEFAULT_PRODUCT_SORT,
    defaultPageSize: DEFAULT_PRODUCT_PAGE_SIZE,
    pageSizes: PRODUCT_PAGE_SIZES,
  });

  const { items, pagination } = products;
  const numbered = hasPageNumber(pagination) ? pagination : undefined;
  const counted = isCountedPagination(pagination) ? pagination : undefined;
  const nextHref = pagination.nextCursor
    ? hrefForCursor(pagination.nextCursor)
    : undefined;

  return (
    <div className={styles.productsTable}>
      <div className={styles.toolbar}>
        <div className={styles.filters}>
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search name or description"
            className={styles.search}
            value={filters.search ?? ""}
            onChange={(event) => onFilterChange("search", event.target.value)}
          />

          <label htmlFor={categoryId} className={styles.select}>
            Category
            <select
              id={categoryId}
              value={filters.category ?? ""}
              onChange={(event) =>
                onFilterChange("category", event.target.value)
              }
            >
              <option value="">All</option>
              {CATEGORY_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Announced when the results change. */}
        <p role="status" className={styles.status}>
          {summary(products)}
        </p>
      </div>

      <Table
        aria-label="Products"
        minWidth={760}
        // Unknown on cursor pages, for most text searches, and when the
        // server stopped counting.
        rowCount={knownTotal(products)}
      >
        <Table.Header
          columns={columns}
          filters={filters}
          onFilterChange={onFilterChange}
          sort={sort}
          onSortChange={onSortChange}
        />
        <Table.Body
          data={items}
          columns={columns}
          firstRowIndex={numbered ? (numbered.page - 1) * numbered.pageSize : 0}
        />
      </Table>

      <div className={styles.footer}>
        <div className={styles.footerInfo}>
          <label htmlFor={pageSizeId} className={styles.select}>
            Rows per page
            <select
              id={pageSizeId}
              value={pageSize}
              onChange={(event) => setPageSize(Number(event.target.value))}
            >
              {PRODUCT_PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>

          <p className={styles.note}>Prices exclude VAT.</p>
        </div>

        {counted ? (
          <Pagination
            label={PAGER_LABEL}
            page={counted.page}
            // A capped total isn't the end: a page typed into the URL
            // past it still counts as a numbered page.
            totalPages={
              counted.totalItemsCapped
                ? Math.max(counted.totalPages, counted.page)
                : counted.totalPages
            }
            hrefForPage={hrefForPage}
            nextHref={counted.totalItemsCapped ? nextHref : undefined}
          />
        ) : numbered ? (
          // Text searches: links up to this page, then Next by cursor.
          <Pagination
            label={PAGER_LABEL}
            page={numbered.page}
            totalPages={numbered.page}
            hrefForPage={hrefForPage}
            nextHref={nextHref}
          />
        ) : (
          <CursorPagination
            label={PAGER_LABEL}
            firstHref={hrefForPage(1)}
            nextHref={nextHref ?? null}
          />
        )}
      </div>
    </div>
  );
};
