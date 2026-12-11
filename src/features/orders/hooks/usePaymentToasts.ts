import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { ordersKeys } from "@/features/orders/api/ordersQueries";
import { shortOrderNumber } from "@/features/orders/helpers/orderLabels";
import { latestCharge } from "@/features/orders/helpers/payment";
import type { Order } from "@/features/orders/types";
import { useToast } from "@/shared/components/Toast/toastContext";
import { formatMoney } from "@/shared/utils/formatMoney";

/**
 * Tells the customer when the charge under way gets its answer: paid, or
 * declined and why; and when a refund under way is done. Only a change
 * seen while watching counts, so opening an order that was paid long ago
 * shows nothing.
 */
export const usePaymentToasts = (order: Order) => {
  const toast = useToast();
  const queryClient = useQueryClient();
  const previousStatus = useRef(order.paymentStatus);

  useEffect(() => {
    const was = previousStatus.current;
    previousStatus.current = order.paymentStatus;

    if (was === "refund_pending" && order.paymentStatus === "refunded") {
      void queryClient.invalidateQueries({ queryKey: ordersKeys.lists() });
      toast.show({
        tone: "success",
        title: "Refund done",
        description: `${formatMoney(order.totalMinor, order.currency)} given back for order ${shortOrderNumber(order.id)}.`,
      });
      return;
    }

    if (was !== "processing" || order.paymentStatus === "processing") return;

    // The list shows payment statuses too.
    void queryClient.invalidateQueries({ queryKey: ordersKeys.lists() });

    if (order.paymentStatus === "paid") {
      toast.show({
        tone: "success",
        title: "Payment received",
        description: `${formatMoney(order.totalMinor, order.currency)} paid for order ${shortOrderNumber(order.id)}.`,
      });
    } else if (order.paymentStatus === "failed") {
      const reason = latestCharge(order)?.failureReason;
      toast.show({
        tone: "error",
        title: reason ? `Payment declined: ${reason}` : "Payment declined",
        description: "Nothing was taken. Try again before the order expires.",
      });
    }
  }, [order, queryClient, toast]);
};
