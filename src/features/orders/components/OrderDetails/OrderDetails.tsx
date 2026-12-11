import { OrderSummary } from "@/features/orders/components/OrderSummary/OrderSummary";
import {
  COUNTRY_NAMES,
  couponDescription,
  formatDateTime,
  formatTime,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/features/orders/helpers/orderLabels";
import type { Order } from "@/features/orders/types";
import { formatMoney } from "@/shared/utils/formatMoney";
import styles from "./OrderDetails.module.scss";

type OrderDetailsProps = {
  order: Order;
};

/**
 * Everything about a placed order: who placed it and when, its status,
 * payment status and coupon, then each product with its quantity and prices, and
 * the totals.
 */
export const OrderDetails = ({ order }: OrderDetailsProps) => (
  <div className={styles.orderDetails}>
    <dl className={styles.details}>
      <dt>Order number</dt>
      <dd className={styles.id}>{order.id}</dd>

      <dt>Placed</dt>
      <dd>{formatDateTime(order.createdAt)}</dd>

      <dt>Status</dt>
      <dd>
        <span className={styles.status}>
          {ORDER_STATUS_LABELS[order.status]}
        </span>
      </dd>

      <dt>Payment</dt>
      <dd>
        <span className={styles.status}>
          {PAYMENT_STATUS_LABELS[order.paymentStatus]}
        </span>
        {order.status === "pending" && (
          <span className={styles.muted}>
            {" "}
            until {formatTime(order.expiresAt)}, then it expires
          </span>
        )}
      </dd>

      <dt>Customer</dt>
      <dd>{order.customer.email}</dd>

      <dt>Delivery</dt>
      <dd>{COUNTRY_NAMES[order.customer.deliveryCountry]}</dd>

      <dt>Currency</dt>
      <dd>{order.currency}</dd>

      <dt>Coupon</dt>
      <dd>
        {order.coupon ? (
          <>
            <span className={styles.status}>{order.coupon.code}</span>{" "}
            {couponDescription(order.coupon)}, saving{" "}
            {formatMoney(order.discountMinor, order.currency)}
          </>
        ) : (
          <span className={styles.muted}>None</span>
        )}
      </dd>
    </dl>

    <OrderSummary order={order} />
  </div>
);
