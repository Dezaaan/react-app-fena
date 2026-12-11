import { useEffect, useRef } from "react";

import { emailPhase } from "@/features/orders/helpers/payment";
import type { Order } from "@/features/orders/types";
import { useToast } from "@/shared/components/Toast/toastContext";

/**
 * Tells the customer when the confirmation email goes out, with a button
 * to open it, or when it is delayed. Only a change seen while watching
 * counts, so opening an order whose email went out long ago shows nothing.
 */
export const useEmailToasts = (order: Order, onViewEmail: () => void) => {
  const toast = useToast();
  const phase = emailPhase(order.confirmationEmail);
  const previousPhase = useRef(phase);

  useEffect(() => {
    const was = previousPhase.current;
    previousPhase.current = phase;

    if (was !== "sending" || phase === "sending") return;

    if (phase === "sent") {
      toast.show({
        tone: "success",
        title: "Confirmation email sent",
        description: `Sent to ${order.customer.email}.`,
        action: { label: "View email", onClick: onViewEmail },
      });
    } else if (phase === "delayed") {
      toast.show({
        title: "Confirmation email delayed",
        description:
          "We couldn't send it yet and will try again later. Your order is paid.",
      });
    }
  }, [phase, order.customer.email, onViewEmail, toast]);
};
