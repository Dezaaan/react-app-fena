import { PaymentProgress } from "@/features/orders/components/PaymentProgress/PaymentProgress";
import { RetryPayment } from "@/features/orders/components/RetryPayment/RetryPayment";
import { paymentPhase } from "@/features/orders/helpers/payment";
import { usePaymentToasts } from "@/features/orders/hooks/usePaymentToasts";
import type { Order } from "@/features/orders/types";
import styles from "./OrderPayment.module.scss";

type OrderPaymentProps = {
  order: Order;
};

/**
 * The order's payment on its page: how far it has got, and paying again
 * after a decline.
 */
export const OrderPayment = ({ order }: OrderPaymentProps) => {
  const phase = paymentPhase(order);
  usePaymentToasts(order);

  return (
    <section aria-label="Payment" className={styles.payment}>
      <PaymentProgress order={order} phase={phase} />

      {(phase === "declined" || phase === "awaiting") && (
        <RetryPayment order={order} declined={phase === "declined"} />
      )}
    </section>
  );
};
