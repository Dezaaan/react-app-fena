import { PaymentProgress } from "@/features/orders/components/PaymentProgress/PaymentProgress";
import { paymentPhase } from "@/features/orders/helpers/payment";
import type { Order } from "@/features/orders/types";
import styles from "./OrderPayment.module.scss";

type OrderPaymentProps = {
  order: Order;
};

/** The order's payment on its page: how far it has got. */
export const OrderPayment = ({ order }: OrderPaymentProps) => {
  const phase = paymentPhase(order);

  return (
    <section aria-label="Payment" className={styles.payment}>
      <PaymentProgress order={order} phase={phase} />
    </section>
  );
};
