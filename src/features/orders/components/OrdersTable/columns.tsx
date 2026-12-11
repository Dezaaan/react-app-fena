import {
  formatDateTime,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  shortOrderNumber,
} from "@/features/orders/helpers/orderLabels";
import {
  ORDER_STATUS_FILTER_OPTIONS,
  PAYMENT_STATUS_FILTER_OPTIONS,
} from "@/features/orders/helpers/ordersQuery";
import type { OrderListItem } from "@/features/orders/types";
import type { TableColumn } from "@/shared/components/Table/types";
import { formatMoney } from "@/shared/utils/formatMoney";
import styles from "./OrdersTable.module.scss";

const dash = <span className={styles.muted}>—</span>;

// Filters run on the server: part of the customer's email, the order's
// status and its payment status. Orders are always newest first, so
// nothing sorts.
export const columns: TableColumn<OrderListItem>[] = [
  {
    id: "id",
    header: "Order",
    accessor: "id",
    width: "minmax(120px, 1fr)",
    // The keyboard's way to open the order. Its click reaches the row,
    // which opens it, so it needs no handler of its own.
    render: (_value, order) => (
      <button
        type="button"
        className={styles.orderButton}
        aria-label={`Order ${shortOrderNumber(order.id)}, show details`}
      >
        {shortOrderNumber(order.id)}
      </button>
    ),
  },
  {
    id: "createdAt",
    header: "Placed",
    accessor: "createdAt",
    width: "minmax(150px, 1.2fr)",
    render: (_value, order) => formatDateTime(order.createdAt),
  },
  {
    id: "customer",
    header: "Customer",
    accessor: "customer",
    width: "minmax(200px, 2fr)",
    searchable: true,
    render: (_value, order) => order.customer.email,
  },
  {
    id: "itemCount",
    header: "Items",
    accessor: "itemCount",
    width: "minmax(64px, 0.5fr)",
  },
  {
    id: "couponCode",
    header: "Coupon",
    accessor: "couponCode",
    width: "minmax(110px, 1fr)",
    render: (_value, order) => order.couponCode ?? dash,
  },
  {
    id: "discount",
    header: "Discount",
    accessor: "discountMinor",
    width: "minmax(100px, 1fr)",
    render: (_value, order) =>
      order.discountMinor > 0
        ? `−${formatMoney(order.discountMinor, order.currency)}`
        : dash,
  },
  {
    id: "total",
    header: "Total",
    accessor: "totalMinor",
    width: "minmax(100px, 1fr)",
    render: (_value, order) => formatMoney(order.totalMinor, order.currency),
  },
  {
    id: "status",
    header: "Status",
    accessor: "status",
    width: "minmax(130px, 1fr)",
    filterOptions: ORDER_STATUS_FILTER_OPTIONS,
    render: (_value, order) => ORDER_STATUS_LABELS[order.status],
  },
  {
    id: "paymentStatus",
    header: "Payment",
    accessor: "paymentStatus",
    width: "minmax(150px, 1.2fr)",
    filterOptions: PAYMENT_STATUS_FILTER_OPTIONS,
    render: (_value, order) => PAYMENT_STATUS_LABELS[order.paymentStatus],
  },
];
