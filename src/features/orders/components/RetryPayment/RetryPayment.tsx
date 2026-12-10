import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { ROUTES } from "@/app/router/routes";
import { ordersApi } from "@/features/orders/api/ordersApi";
import { ordersKeys } from "@/features/orders/api/ordersQueries";
import type { Order } from "@/features/orders/types";
import { Button } from "@/shared/components/Button/Button";
import { useToast } from "@/shared/components/Toast/toastContext";
import { apiErrorCode } from "@/shared/errors/apiErrorCode";
import { DEFAULT_USER_MESSAGES } from "@/shared/errors/errorCodes";
import { normalizeError } from "@/shared/errors/normalizeError";
import { formatMoney } from "@/shared/utils/formatMoney";
import styles from "./RetryPayment.module.scss";

/** Why paying again didn't start; null when the order page shows it. */
const retryProblem = (error: unknown) => {
  switch (apiErrorCode(error)) {
    // The order is asked for again, and its page then follows the payment
    // under way or shows it paid: nothing to add.
    case "PAYMENT_IN_PROGRESS":
    case "ORDER_ALREADY_PAID":
      return null;
    case "ORDER_EXPIRED":
      return {
        message: "This order has expired, place it again.",
        expired: true,
      };
    default: {
      const appError = normalizeError(error);
      return {
        message: appError.userMessage ?? DEFAULT_USER_MESSAGES[appError.code],
        expired: false,
      };
    }
  }
};

type RetryPaymentProps = {
  order: Order;
  /** Whether an earlier charge was declined, or none was asked for yet. */
  declined: boolean;
};

/** Pays for an order whose payment was declined, while it still waits. */
export const RetryPayment = ({ order, declined }: RetryPaymentProps) => {
  const queryClient = useQueryClient();
  const toast = useToast();

  const retry = useMutation({
    mutationFn: () => ordersApi.retryPayment(order.id),
    onSuccess: (updated) => {
      // Processing again, so the order is followed until it is answered.
      queryClient.setQueryData(ordersKeys.detail(order.id), updated);
    },
    onError: (error) => {
      const code = apiErrorCode(error);

      if (code === "ORDER_ALREADY_PAID") {
        toast.show({ title: "This order has already been paid" });
      }
      if (code === "PAYMENT_IN_PROGRESS") {
        toast.show({ title: "A payment for this order is already under way" });
      }
      // Something else changed the order: show where it is now.
      if (
        code === "ORDER_ALREADY_PAID" ||
        code === "PAYMENT_IN_PROGRESS" ||
        code === "ORDER_EXPIRED"
      ) {
        void queryClient.invalidateQueries({
          queryKey: ordersKeys.detail(order.id),
        });
      }
    },
  });

  const problem = retry.error ? retryProblem(retry.error) : null;
  const amount = formatMoney(order.totalMinor, order.currency);

  return (
    <div className={styles.retry}>
      <Button
        variant="primary"
        onClick={() => retry.mutate()}
        disabled={retry.isPending}
        aria-busy={retry.isPending}
      >
        {retry.isPending
          ? "Starting payment…"
          : `${declined ? "Retry payment" : "Pay"} · ${amount}`}
      </Button>

      {problem && (
        <div role="alert" className={styles.problem}>
          <p>{problem.message}</p>
          {problem.expired && (
            <Link to={ROUTES.PRODUCTS}>Back to the products</Link>
          )}
        </div>
      )}
    </div>
  );
};
