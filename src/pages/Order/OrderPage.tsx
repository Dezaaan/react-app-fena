import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useLoaderData } from "react-router-dom";

import { ROUTES } from "@/app/router/routes";
import { ordersQueries } from "@/features/orders/api/ordersQueries";
import { OrderDetails } from "@/features/orders/components/OrderDetails/OrderDetails";
import { OrderPayment } from "@/features/orders/components/OrderPayment/OrderPayment";
import type { orderPageLoader } from "@/features/orders/loaders/orderPageLoader";
import { PageHeader } from "@/layouts/PageHeader/PageHeader";
import styles from "./OrderPage.module.scss";

const OrderPage = () => {
  const { orderId } = useLoaderData<typeof orderPageLoader>();
  const { data: order } = useSuspenseQuery(ordersQueries.detail(orderId));

  return (
    <div className={styles.container}>
      <PageHeader />

      <OrderPayment order={order} />

      <OrderDetails order={order} />

      <Link to={ROUTES.PRODUCTS} className={styles.continue}>
        Continue shopping
      </Link>
    </div>
  );
};

export default OrderPage;
