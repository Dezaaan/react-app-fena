import { formatTime } from "@/features/orders/helpers/orderLabels";
import {
  emailPhase,
  isPaid,
  latestCharge,
  type PaymentPhase,
} from "@/features/orders/helpers/payment";
import type { Order } from "@/features/orders/types";
import { cn } from "@/shared/utils/cn";
import styles from "./PaymentProgress.module.scss";

type StepState = "done" | "current" | "failed" | "upcoming";

type Step = { label: string; state: StepState; detail?: string };

/** Read out with each step, since its mark and colour are only seen. */
const STATE_TEXT: Record<StepState, string> = {
  done: "done",
  current: "in progress",
  failed: "failed",
  upcoming: "not yet",
};

const MARKS: Record<StepState, string> = {
  done: "✓",
  current: "•",
  failed: "✕",
  upcoming: "",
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

const emailStep = (order: Order): Step => {
  switch (emailPhase(order)) {
    case "sending":
      return { label: "Email sent", state: "current", detail: "Sending…" };
    case "sent":
      return {
        label: "Email sent",
        state: "done",
        detail: order.confirmationEmail?.sentAt
          ? formatTime(order.confirmationEmail.sentAt)
          : undefined,
      };
    // Not given up on: the backend sends it again later.
    case "delayed":
      return {
        label: "Email sent",
        state: "current",
        detail: "Delayed, we'll send it later",
      };
    case "none":
      return { label: "Email sent", state: "upcoming" };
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
    emailStep(order),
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
