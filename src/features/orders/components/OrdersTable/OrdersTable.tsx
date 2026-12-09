import { useId, useState } from "react";

import { OrderDetailsModal } from "@/features/orders/components/OrderDetailsModal/OrderDetailsModal";
import {
  DEFAULT_ORDER_PAGE_SIZE,
  DEFAULT_ORDER_SORT,
  ORDER_FILTER_KEYS,
  ORDER_PAGE_SIZES,
} from "@/features/orders/helpers/ordersQuery";
import type { OrdersPage } from "@/features/orders/types";
import { Pagination } from "@/shared/components/Pagination/Pagination";
import { Table } from "@/shared/components/Table/Table";
import { useTableUrlState } from "@/shared/components/Table/useTableUrlState";
import { columns } from "./columns";
import styles from "./OrdersTable.module.scss";

const formatCount = (count: number) => count.toLocaleString("en-US");

const ordersWord = (count: number) => (count === 1 ? "order" : "orders");

/** "Showing 21–40 of 45 orders", "3 orders", "No orders found". */
const summary = ({ items, pagination }: OrdersPage) => {
  const { page, pageSize, totalItems } = pagination;

  if (totalItems === 0) return "No orders found";
  if (totalItems <= pageSize && page === 1) {
    return `${formatCount(totalItems)} ${ordersWord(totalItems)}`;
  }
  if (items.length === 0) return `No orders on page ${page}`;

  const first = (page - 1) * pageSize + 1;
  const last = first + items.length - 1;
  return `Showing ${formatCount(first)}–${formatCount(last)} of ${formatCount(totalItems)} orders`;
};

type OrdersTableProps = {
  /** The page of orders for the current URL. */
  orders: OrdersPage;
};

/**
 * Every customer's orders, newest first, one page at a time; the filters
 * and page live in the URL. Clicking an order shows its details in a
 * popup.
 */
export const OrdersTable = ({ orders }: OrdersTableProps) => {
  const pageSizeId = useId();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { filters, onFilterChange, pageSize, setPageSize, hrefForPage } =
    useTableUrlState({
      filterKeys: ORDER_FILTER_KEYS,
      defaultSort: DEFAULT_ORDER_SORT,
      defaultPageSize: DEFAULT_ORDER_PAGE_SIZE,
      pageSizes: ORDER_PAGE_SIZES,
    });

  const { items, pagination } = orders;

  return (
    <div className={styles.ordersTable}>
      {/* Announced when the results change. */}
      <p role="status" className={styles.status}>
        {summary(orders)}
      </p>

      <Table
        aria-label="Orders"
        minWidth={1000}
        rowCount={pagination.totalItems}
      >
        <Table.Header
          columns={columns}
          filters={filters}
          onFilterChange={onFilterChange}
        />
        <Table.Body
          data={items}
          columns={columns}
          firstRowIndex={(pagination.page - 1) * pagination.pageSize}
          onRowClick={(order) => setSelectedId(order.id)}
        />
      </Table>

      <div className={styles.footer}>
        <label htmlFor={pageSizeId} className={styles.select}>
          Rows per page
          <select
            id={pageSizeId}
            value={pageSize}
            onChange={(event) => setPageSize(Number(event.target.value))}
          >
            {ORDER_PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>

        {pagination.totalPages > 1 && (
          <Pagination
            label="Orders pages"
            page={pagination.page}
            totalPages={pagination.totalPages}
            hrefForPage={hrefForPage}
          />
        )}
      </div>

      <OrderDetailsModal
        orderId={selectedId}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
};
