import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useLoaderData } from "react-router-dom";

import { ROUTES } from "@/app/router/routes";
import { ordersQueries } from "@/features/orders/api/ordersQueries";
import { OrderSummary } from "@/features/orders/components/OrderSummary/OrderSummary";
import {
  COUNTRY_NAMES,
  PAYMENT_STATUS_LABELS,
} from "@/features/orders/helpers/orderLabels";
import type { orderPageLoader } from "@/features/orders/loaders/orderPageLoader";
import { PageHeader } from "@/layouts/PageHeader/PageHeader";
import styles from "./OrderPage.module.scss";

// In the viewer's own time zone: the payment deadline is a time to act on.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});
const timeFormat = new Intl.DateTimeFormat("en-GB", { timeStyle: "short" });

const dateTime = (iso: string) => dateTimeFormat.format(new Date(iso));
const time = (iso: string) => timeFormat.format(new Date(iso));

const OrderPage = () => {
  const { orderId } = useLoaderData<typeof orderPageLoader>();
  const { data: order } = useSuspenseQuery(ordersQueries.detail(orderId));

  return (
    <div className={styles.container}>
      <PageHeader description={`Placed ${dateTime(order.createdAt)}.`} />

      <dl className={styles.details}>
        <dt>Order number</dt>
        <dd className={styles.id}>{order.id}</dd>

        <dt>Payment</dt>
        <dd>
          <span className={styles.status}>
            {PAYMENT_STATUS_LABELS[order.paymentStatus]}
          </span>
          {order.paymentStatus === "pending" && (
            <span className={styles.muted}>
              {" "}
              until {time(order.expiresAt)}, then it expires
            </span>
          )}
        </dd>

        <dt>Customer</dt>
        <dd>{order.customer.email}</dd>

        <dt>Delivery</dt>
        <dd>{COUNTRY_NAMES[order.customer.deliveryCountry]}</dd>

        <dt>Currency</dt>
        <dd>{order.currency}</dd>
      </dl>

      <OrderSummary order={order} />

      <Link to={ROUTES.PRODUCTS} className={styles.continue}>
        Continue shopping
      </Link>
    </div>
  );
};

export default OrderPage;
