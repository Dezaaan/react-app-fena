import { AddToCart } from "@/features/cart/components/AddToCart/AddToCart";
import type { TableColumn } from "@/shared/components/Table/types";
import { formatMoney, type Currency } from "@/shared/utils/formatMoney";
import {
  AVAILABILITY_FILTER_OPTIONS,
  CATEGORY_FILTER_OPTIONS,
} from "@/features/products/helpers/productsQuery";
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
// filtered (name, description, category, availability) or sortable (name,
// stock). Prices have no filter: a text match means nothing for a number.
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
    searchable: true,
    filterKey: "description",
  },
  {
    id: "category",
    header: "Category",
    accessor: "category",
    width: "minmax(130px, 1fr)",
    filterOptions: CATEGORY_FILTER_OPTIONS,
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
    width: "minmax(130px, 1fr)",
    sortable: true,
    // Whether it can be ordered, rather than an exact count.
    filterOptions: AVAILABILITY_FILTER_OPTIONS,
    filterKey: "availability",
    render: (_value, product) => stock(product),
  },
  {
    id: "cart",
    header: "Cart",
    accessor: "id",
    width: "minmax(130px, 1fr)",
    render: (_value, product) => <AddToCart product={product} />,
  },
];
