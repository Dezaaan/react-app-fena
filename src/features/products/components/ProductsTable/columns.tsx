import type { TableColumn } from "@/shared/components/Table/types";
import { formatMoney, type Currency } from "@/shared/utils/formatMoney";
import type { Product } from "@/features/products/types";
import styles from "./ProductsTable.module.scss";

const CATEGORY_LABELS = {
  furniture: "Furniture",
  electronics: "Electronics",
} as const;

const price = (amountMinor: number | undefined, currency: Currency) =>
  amountMinor === undefined ? (
    <span className={styles.muted}>Not sold</span>
  ) : (
    formatMoney(amountMinor, currency)
  );

/**
 * The stock count, and what it means for ordering: at 0 or below, a product
 * that allows it is still sold ("backorder"; below 0 is how many were
 * ordered beyond the stock), the rest are sold out.
 */
const stock = ({ inStock, allowSellingWhenOutOfStock }: Product) => {
  if (inStock > 0) {
    return inStock;
  }

  return (
    <span className={styles.stock}>
      {inStock}
      <span className={styles.muted}>
        {allowSellingWhenOutOfStock ? "Backorder" : "Sold out"}
      </span>
    </span>
  );
};

// Filters and sorting run on the server, so only what the API supports is
// searchable (name) or sortable (name, stock).
export const columns: TableColumn<Product>[] = [
  {
    id: "name",
    header: "Name",
    accessor: "name",
    width: "minmax(150px, 2fr)",
    searchable: true,
    sortable: true,
  },
  {
    id: "shortDescription",
    header: "Description",
    accessor: "shortDescription",
    width: "minmax(180px, 3fr)",
  },
  {
    id: "category",
    header: "Category",
    accessor: "category",
    width: "minmax(110px, 1fr)",
    render: (_value, product) =>
      product.category ? (
        CATEGORY_LABELS[product.category]
      ) : (
        <span className={styles.muted}>None</span>
      ),
  },
  {
    id: "priceGbp",
    header: "Price (GBP)",
    accessor: "priceList",
    width: "minmax(110px, 1fr)",
    render: (_value, product) => price(product.priceList.gbpMinor, "GBP"),
  },
  {
    id: "priceEur",
    header: "Price (EUR)",
    accessor: "priceList",
    width: "minmax(110px, 1fr)",
    render: (_value, product) => price(product.priceList.eurMinor, "EUR"),
  },
  {
    id: "inStock",
    header: "In stock",
    accessor: "inStock",
    width: "minmax(110px, 1fr)",
    sortable: true,
    render: (_value, product) => stock(product),
  },
];
