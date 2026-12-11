import { useCallback, useState } from "react";
import { Link } from "react-router-dom";

import { ROUTES } from "@/app/router/routes";
import { ConfirmationEmailModal } from "@/features/orders/components/ConfirmationEmailModal/ConfirmationEmailModal";
import { PaymentProgress } from "@/features/orders/components/PaymentProgress/PaymentProgress";
import { RequestRefund } from "@/features/orders/components/RequestRefund/RequestRefund";
import { RetryPayment } from "@/features/orders/components/RetryPayment/RetryPayment";
import { formatTime } from "@/features/orders/helpers/orderLabels";
import {
  formatCountdown,
  isPaymentSlow,
  paymentPhase,
} from "@/features/orders/helpers/payment";
import { useEmailToasts } from "@/features/orders/hooks/useEmailToasts";
import { usePaymentToasts } from "@/features/orders/hooks/usePaymentToasts";
import type { Order, OrderEmailKind } from "@/features/orders/types";
import { useModal } from "@/shared/components/Modal";
import { useNow } from "@/shared/hooks/useNow";
import styles from "./OrderPayment.module.scss";

type OrderPaymentProps = {
  order: Order;
};

/**
 * The order's payment on its page: its progress, the time left to pay,
 * paying again after a decline, a payment that is slow to answer, the
 * confirmation email once it is sent, and asking for a refund.
 */
export const OrderPayment = ({ order }: OrderPaymentProps) => {
  // The clock only matters while the order waits for payment, or while it
  // can be refunded (checked once a minute).
  const now = useNow(
    order.status === "pending" ? 1_000 : order.refundableUntil ? 60_000 : null,
  );
  const phase = paymentPhase(order, now);
  const timeLeft = Date.parse(order.expiresAt) - now;
  const emailModal = useModal();
  const { openModal } = emailModal;
  const [emailKind, setEmailKind] = useState<OrderEmailKind>("confirmation");
  const viewEmail = useCallback(
    (kind: OrderEmailKind) => {
      setEmailKind(kind);
      openModal();
    },
    [openModal],
  );
  const viewConfirmation = useCallback(
    () => viewEmail("confirmation"),
    [viewEmail],
  );
  const viewRefundEmail = useCallback(() => viewEmail("refund"), [viewEmail]);
  usePaymentToasts(order);
  useEmailToasts(order, "confirmation", viewConfirmation);
  useEmailToasts(order, "refund", viewRefundEmail);

  const waiting =
    phase === "awaiting" || phase === "declined" || phase === "paying";

  return (
    <section aria-label="Payment" className={styles.payment}>
      <PaymentProgress order={order} phase={phase} onViewEmail={viewEmail} />

      {isPaymentSlow(order, now) && (
        <p role="status" className={styles.slow}>
          Taking longer than usual. The payment provider hasn't answered yet; we
          keep trying, and this page updates by itself.
        </p>
      )}

      {waiting && timeLeft > 0 && (
        <p role="timer" className={styles.countdown}>
          Pay within {formatCountdown(timeLeft)}
        </p>
      )}

      {(phase === "declined" || phase === "awaiting") && (
        <RetryPayment order={order} declined={phase === "declined"} />
      )}

      {phase === "paid" &&
        order.refundableUntil &&
        Date.parse(order.refundableUntil) > now && (
          <RequestRefund
            order={order}
            refundableUntil={order.refundableUntil}
          />
        )}

      {phase === "expired" && (
        <p className={styles.note}>
          This order wasn't paid by {formatTime(order.expiresAt)}, so it has
          expired. <Link to={ROUTES.PRODUCTS}>Order the products again</Link>
        </p>
      )}

      <ConfirmationEmailModal
        orderId={order.id}
        kind={emailKind}
        open={emailModal.isModalOpen}
        onClose={emailModal.closeModal}
      />
    </section>
  );
};
