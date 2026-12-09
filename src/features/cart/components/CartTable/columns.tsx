import { lineTotal, unitPrice } from "@/features/cart/helpers/cartTotals";
import type { CartItem } from "@/features/cart/types";
import type { TableColumn } from "@/shared/components/Table/types";
import { formatMoney, type Currency } from "@/shared/utils/formatMoney";
import { CartItemControls } from "./CartItemControls";
import styles from "./CartTable.module.scss";

/** "£59.98 · £29.99 each", or just "£29.99" for one; "Not sold" without a price. */
const price = (item: CartItem, currency: Currency) => {
  const total = lineTotal(item, currency);
  const unit = unitPrice(item.product, currency);

  if (total === undefined || unit === undefined) {
    return <span className={styles.muted}>Not sold</span>;
  }

  return (
    <>
      {formatMoney(total, currency)}
      {item.quantity > 1 && (
        <span className={styles.muted}>
          {" · "}
          {formatMoney(unit, currency)} each
        </span>
      )}
    </>
  );
};

export const columns: TableColumn<CartItem>[] = [
  {
    id: "name",
    header: "Product",
    accessor: "product",
    width: "minmax(160px, 2fr)",
    render: (_value, item) => item.product.name,
  },
  {
    id: "quantity",
    header: "Quantity",
    accessor: "quantity",
    width: "minmax(210px, 1.5fr)",
    render: (_value, item) => <CartItemControls item={item} />,
  },
  {
    id: "priceGbp",
    header: "Price (GBP)",
    accessor: "product",
    width: "minmax(150px, 1.25fr)",
    render: (_value, item) => price(item, "GBP"),
  },
  {
    id: "priceEur",
    header: "Price (EUR)",
    accessor: "product",
    width: "minmax(150px, 1.25fr)",
    render: (_value, item) => price(item, "EUR"),
  },
];
