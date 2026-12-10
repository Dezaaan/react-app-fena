import { formatTime } from "@/features/orders/helpers/orderLabels";
import {
  isPaid,
  latestCharge,
  type PaymentPhase,
} from "@/features/orders/helpers/payment";
import type { Order } from "@/features/orders/types";
import { cn } from "@/shared/utils/cn";
import styles from "./PaymentProgress.module.scss";

type StepState = "done" | "current" | "failed" | "upcoming" | "soon";

type Step = { label: string; state: StepState; detail?: string };

/** Read out with each step, since its mark and colour are only seen. */
const STATE_TEXT: Record<StepState, string> = {
  done: "done",
  current: "in progress",
  failed: "failed",
  upcoming: "not yet",
  soon: "not available yet",
};

const MARKS: Record<StepState, string> = {
  done: "✓",
  current: "•",
  failed: "✕",
  upcoming: "",
  soon: "",
};

const payingStep = (order: Order, phase: PaymentPhase): Step => {
  if (isPaid(phase)) return { label: "Paying", state: "done" };

  switch (phase) {
    case "paying":
      return { label: "Paying", state: "current", detail: "Taking payment…" };
    case "declined":
      return {
        label: "Paying",
        state: "failed",
        detail: `Declined: ${latestCharge(order)?.failureReason ?? "the payment didn't go through"}`,
      };
    case "expired":
      return { label: "Paying", state: "failed", detail: "Not paid in time" };
    default:
      return {
        label: "Paying",
        state: "current",
        detail: "Waiting for payment",
      };
  }
};

const stepsOf = (order: Order, phase: PaymentPhase): Step[] => {
  const paidAt = isPaid(phase) ? latestCharge(order)?.completedAt : null;

  return [
    { label: "Placed", state: "done", detail: formatTime(order.createdAt) },
    payingStep(order, phase),
    {
      label: "Paid",
      state: isPaid(phase) ? "done" : "upcoming",
      detail: paidAt ? formatTime(paidAt) : undefined,
    },
    // The backend doesn't send the confirmation email yet.
    { label: "Email sent", state: "soon", detail: "Coming soon" },
  ];
};

type PaymentProgressProps = {
  order: Order;
  phase: PaymentPhase;
};

/** The order's way from placed to paid: Placed → Paying → Paid → Email sent. */
export const PaymentProgress = ({ order, phase }: PaymentProgressProps) => (
  <ol className={styles.steps} aria-label="Payment progress">
    {stepsOf(order, phase).map((step) => (
      <li
        key={step.label}
        className={cn(styles.step, styles[step.state])}
        aria-current={step.state === "current" ? "step" : undefined}
      >
        <span className={styles.mark} aria-hidden="true">
          {MARKS[step.state]}
        </span>
        <span className={styles.label}>
          {step.label}
          <span className={styles.hidden}>, {STATE_TEXT[step.state]}</span>
        </span>
        {step.detail && <span className={styles.detail}>{step.detail}</span>}
      </li>
    ))}
  </ol>
);
