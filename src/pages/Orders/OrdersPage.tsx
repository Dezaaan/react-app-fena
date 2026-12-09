import { useSuspenseQuery } from "@tanstack/react-query";
import { useLoaderData } from "react-router-dom";

import { ordersQueries } from "@/features/orders/api/ordersQueries";
import { OrdersTable } from "@/features/orders/components/OrdersTable/OrdersTable";
import type { ordersPageLoader } from "@/features/orders/loaders/ordersPageLoader";
import { PageHeader } from "@/layouts/PageHeader/PageHeader";
import styles from "./OrdersPage.module.scss";

const OrdersPage = () => {
  const { query } = useLoaderData<typeof ordersPageLoader>();
  // The loader already put this in the cache, so it never waits here.
  const { data: orders } = useSuspenseQuery(ordersQueries.list(query));

  return (
    <div className={styles.container}>
      <PageHeader />

      <OrdersTable orders={orders} />
    </div>
  );
};

export default OrdersPage;
