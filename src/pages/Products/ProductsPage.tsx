import { useSuspenseQuery } from "@tanstack/react-query";
import { useLoaderData } from "react-router-dom";

import { PageHeader } from "@/layouts/PageHeader/PageHeader";
import { productsQueries } from "@/features/products/api/productsQueries";
import { ProductsTable } from "@/features/products/components/ProductsTable/ProductsTable";
import type { productsPageLoader } from "@/features/products/loaders/productsPageLoader";
import styles from "./ProductsPage.module.scss";

const ProductsPage = () => {
  const { query } = useLoaderData<typeof productsPageLoader>();
  // The loader already put this in the cache, so it never waits here.
  // Stale data is refetched in the background and the table updates.
  const { data: products } = useSuspenseQuery(productsQueries.list(query));

  return (
    <div className={styles.container}>
      <PageHeader />

      <ProductsTable products={products} />
    </div>
  );
};

export default ProductsPage;
