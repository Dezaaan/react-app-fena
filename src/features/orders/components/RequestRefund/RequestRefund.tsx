import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { ordersApi } from "@/features/orders/api/ordersApi";
import { ordersKeys } from "@/features/orders/api/ordersQueries";
import { formatDateTime } from "@/features/orders/helpers/orderLabels";
import type { Order } from "@/features/orders/types";
import { Button } from "@/shared/components/Button/Button";
import { ConfirmationModal } from "@/shared/components/ConfirmationModal";
import { useToast } from "@/shared/components/Toast/toastContext";
import { apiErrorCode } from "@/shared/errors/apiErrorCode";
import { DEFAULT_USER_MESSAGES } from "@/shared/errors/errorCodes";
import { normalizeError } from "@/shared/errors/normalizeError";
import { formatMoney } from "@/shared/utils/formatMoney";
import styles from "./RequestRefund.module.scss";

/** Why the refund didn't start; null when the order page shows it. */
const refundProblem = (error: unknown) => {
  switch (apiErrorCode(error)) {
    // The order is asked for again, and its page then follows the refund
    // under way or shows it refunded: nothing to add.
    case "REFUND_IN_PROGRESS":
    case "ORDER_ALREADY_REFUNDED":
      return null;
    case "REFUND_WINDOW_CLOSED":
      return "The time to ask for a refund of this order has passed.";
    default: {
      const appError = normalizeError(error);
      return appError.userMessage ?? DEFAULT_USER_MESSAGES[appError.code];
    }
  }
};

type RequestRefundProps = {
  /** A paid order that can still be refunded. */
  order: Order;
  /** Its `refundableUntil`. */
  refundableUntil: string;
};

/** Asks for the whole order's money back, once the customer confirms. */
export const RequestRefund = ({
  order,
  refundableUntil,
}: RequestRefundProps) => {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const amount = formatMoney(order.totalMinor, order.currency);

  const refund = useMutation({
    mutationFn: () => ordersApi.requestRefund(order.id),
    onSuccess: (updated) => {
      // Refunding now, so the order is followed until it is refunded.
      queryClient.setQueryData(ordersKeys.detail(order.id), updated);
      void queryClient.invalidateQueries({ queryKey: ordersKeys.lists() });
    },
    onError: (error) => {
      const code = apiErrorCode(error);

      if (code === "REFUND_IN_PROGRESS") {
        toast.show({ title: "A refund for this order is already under way" });
      }
      if (code === "ORDER_ALREADY_REFUNDED") {
        toast.show({ title: "This order has already been refunded" });
      }
      // Something else changed the order: show where it is now.
      void queryClient.invalidateQueries({
        queryKey: ordersKeys.detail(order.id),
      });
    },
  });

  const problem = refund.error ? refundProblem(refund.error) : null;

  return (
    <div className={styles.refund}>
      <Button
        onClick={() => setConfirming(true)}
        disabled={refund.isPending}
        aria-busy={refund.isPending}
      >
        {refund.isPending ? "Asking for a refund…" : "Ask for a refund"}
      </Button>
      <p className={styles.note}>
        You can ask for a refund until {formatDateTime(refundableUntil)}.
      </p>

      {problem && (
        <p role="alert" className={styles.problem}>
          {problem}
        </p>
      )}

      <ConfirmationModal
        isOpen={confirming}
        title="Refund this order?"
        body={`${amount} goes back to the card you paid with. This can't be undone.`}
        confirmLabel={`Refund ${amount}`}
        cancelLabel="Keep the order"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          refund.mutate();
        }}
      />
    </div>
  );
};
