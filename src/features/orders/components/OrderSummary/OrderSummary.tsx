import { useId, useMemo } from "react";

import { couponDescription } from "@/features/orders/helpers/orderLabels";
import type { OrderItem, OrderQuote } from "@/features/orders/types";
import { Table } from "@/shared/components/Table/Table";
import type { TableColumn } from "@/shared/components/Table/types";
import { cn } from "@/shared/utils/cn";
import { formatMoney, type Currency } from "@/shared/utils/formatMoney";
import styles from "./OrderSummary.module.scss";

const money = (amountMinor: number, currency: Currency) =>
  formatMoney(amountMinor, currency);

/** "−£4.99", or a dash when nothing was taken off. */
const discount = (amountMinor: number, currency: Currency) =>
  amountMinor > 0 ? (
    `−${money(amountMinor, currency)}`
  ) : (
    <span className={styles.muted}>—</span>
  );

const columnsFor = (currency: Currency): TableColumn<OrderItem>[] => [
  {
    id: "name",
    header: "Product",
    accessor: "name",
    width: "minmax(150px, 2fr)",
  },
  {
    id: "quantity",
    header: "Qty",
    accessor: "quantity",
    width: "minmax(56px, 0.5fr)",
  },
  {
    id: "unitPrice",
    header: "Price",
    accessor: "unitPriceMinor",
    width: "minmax(90px, 1fr)",
    render: (_value, item) => money(item.unitPriceMinor, currency),
  },
  {
    id: "subtotal",
    header: "Subtotal",
    accessor: "subtotalMinor",
    width: "minmax(90px, 1fr)",
    render: (_value, item) => money(item.subtotalMinor, currency),
  },
  {
    id: "discount",
    header: "Discount",
    accessor: "discountMinor",
    width: "minmax(90px, 1fr)",
    render: (_value, item) => discount(item.discountMinor, currency),
  },
  {
    id: "vat",
    header: "VAT",
    accessor: "vatMinor",
    width: "minmax(90px, 1fr)",
    render: (_value, item) => money(item.vatMinor, currency),
  },
  {
    id: "total",
    header: "Total",
    accessor: "totalMinor",
    width: "minmax(100px, 1fr)",
    render: (_value, item) => money(item.totalMinor, currency),
  },
];

type OrderSummaryProps = {
  /** A quote or a placed order: both carry the same prices. */
  order: OrderQuote;
};

/**
 * Each product with its quantity, discount, VAT and total, then the
 * order's totals and the amount payable.
 */
export const OrderSummary = ({ order }: OrderSummaryProps) => {
  const { currency, coupon } = order;
  const headingId = useId();
  const columns = useMemo(() => columnsFor(currency), [currency]);

  return (
    <div className={styles.summary}>
      <Table
        aria-label="Order items"
        minWidth={720}
        rowCount={order.items.length}
      >
        <Table.Header columns={columns} />
        <Table.Body data={order.items} columns={columns} />
      </Table>

      <section aria-labelledby={headingId} className={styles.totals}>
        <h2 id={headingId} className={styles.heading}>
          Totals
        </h2>

        <dl className={styles.rows}>
          <div className={styles.row}>
            <dt>Subtotal</dt>
            <dd>{money(order.subtotalMinor, currency)}</dd>
          </div>

          <div className={styles.row}>
            <dt>
              Discount
              {coupon && (
                <span className={styles.hint}>
                  {coupon.code}: {couponDescription(coupon)}
                </span>
              )}
            </dt>
            <dd>{discount(order.discountMinor, currency)}</dd>
          </div>

          <div className={styles.row}>
            <dt>VAT ({order.vatRate}%)</dt>
            <dd>{money(order.vatMinor, currency)}</dd>
          </div>

          <div className={cn(styles.row, styles.total)}>
            <dt>Total payable</dt>
            <dd>{money(order.totalMinor, currency)}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
};
