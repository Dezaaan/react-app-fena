import { useEffect, useRef } from "react";

import { emailPhase } from "@/features/orders/helpers/payment";
import type { Order, OrderEmailKind } from "@/features/orders/types";
import { useToast } from "@/shared/components/Toast/toastContext";

const TOASTS: Record<
  OrderEmailKind,
  { sent: string; delayed: string; delayedNote: string }
> = {
  confirmation: {
    sent: "Confirmation email sent",
    delayed: "Confirmation email delayed",
    delayedNote: "Your order is paid.",
  },
  refund: {
    sent: "Refund email sent",
    delayed: "Refund email delayed",
    delayedNote: "Your order is refunded.",
  },
};

/**
 * Tells the customer when one of the order's emails goes out, with a
 * button to open it, or when it is delayed. Only a change seen while
 * watching counts, so opening an order whose email went out long ago shows
 * nothing.
 */
export const useEmailToasts = (
  order: Order,
  kind: OrderEmailKind,
  onViewEmail: () => void,
) => {
  const toast = useToast();
  const phase = emailPhase(
    kind === "confirmation" ? order.confirmationEmail : order.refundEmail,
  );
  const previousPhase = useRef(phase);

  useEffect(() => {
    const was = previousPhase.current;
    previousPhase.current = phase;

    if (was !== "sending" || phase === "sending") return;

    const text = TOASTS[kind];

    if (phase === "sent") {
      toast.show({
        tone: "success",
        title: text.sent,
        description: `Sent to ${order.customer.email}.`,
        action: { label: "View email", onClick: onViewEmail },
      });
    } else if (phase === "delayed") {
      toast.show({
        title: text.delayed,
        description: `We couldn't send it yet and will try again later. ${text.delayedNote}`,
      });
    }
  }, [phase, kind, order.customer.email, onViewEmail, toast]);
};
