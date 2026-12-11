import { formatTime } from "@/features/orders/helpers/orderLabels";
import {
  emailPhase,
  isPaid,
  latestCharge,
  type PaymentPhase,
} from "@/features/orders/helpers/payment";
import type {
  Order,
  OrderEmail,
  OrderEmailKind,
  PaymentAttempt,
} from "@/features/orders/types";
import { cn } from "@/shared/utils/cn";
import styles from "./PaymentProgress.module.scss";

type StepState = "done" | "current" | "failed" | "upcoming";

type Step = {
  label: string;
  state: StepState;
  detail?: string;
  action?: { label: string; onClick: () => void };
};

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

const emailStep = (
  label: string,
  email: OrderEmail | null,
  onViewEmail: () => void,
): Step => {
  switch (emailPhase(email)) {
    case "sending":
      return { label, state: "current", detail: "Sending…" };
    case "sent":
      return {
        label,
        state: "done",
        detail: email?.sentAt ? formatTime(email.sentAt) : undefined,
        action: { label: "View email", onClick: onViewEmail },
      };
    // Not given up on: the backend sends it again later.
    case "delayed":
      return {
        label,
        state: "current",
        detail: "Delayed, we'll send it later",
      };
    case "none":
      return { label, state: "upcoming" };
  }
};

const paymentSteps = (
  order: Order,
  phase: PaymentPhase,
  onViewEmail: (kind: OrderEmailKind) => void,
): Step[] => {
  const paidAt = isPaid(phase) ? latestCharge(order)?.completedAt : null;

  return [
    { label: "Placed", state: "done", detail: formatTime(order.createdAt) },
    payingStep(order, phase),
    {
      label: "Paid",
      state: isPaid(phase) ? "done" : "upcoming",
      detail: paidAt ? formatTime(paidAt) : undefined,
    },
    emailStep("Email sent", order.confirmationEmail, () =>
      onViewEmail("confirmation"),
    ),
  ];
};

/** The order's latest refund, if any. */
const latestRefund = (order: Order): PaymentAttempt | null =>
  order.payments.findLast((attempt) => attempt.kind === "refund") ?? null;

const refundSteps = (
  order: Order,
  phase: PaymentPhase,
  onViewEmail: (kind: OrderEmailKind) => void,
): Step[] => {
  const refund = latestRefund(order);

  return [
    {
      label: "Refund asked",
      state: "done",
      detail: refund ? formatTime(refund.createdAt) : undefined,
    },
    phase === "refunded"
      ? {
          label: "Refunded",
          state: "done",
          detail: refund?.completedAt
            ? formatTime(refund.completedAt)
            : undefined,
        }
      : { label: "Refunded", state: "current", detail: "Refunding…" },
    emailStep("Refund email sent", order.refundEmail, () =>
      onViewEmail("refund"),
    ),
  ];
};

const Steps = ({ label, steps }: { label: string; steps: Step[] }) => (
  <ol className={styles.steps} aria-label={label}>
    {steps.map((step) => (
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
        {step.action && (
          <button
            type="button"
            className={styles.action}
            onClick={step.action.onClick}
          >
            {step.action.label}
          </button>
        )}
      </li>
    ))}
  </ol>
);

type PaymentProgressProps = {
  order: Order;
  phase: PaymentPhase;
  /** Opens one of the order's emails, once it is sent. */
  onViewEmail: (kind: OrderEmailKind) => void;
};

/**
 * The order's way from placed to paid: Placed → Paying → Paid → Email
 * sent; then, for a refunded order, Refund asked → Refunded → Refund email
 * sent.
 */
export const PaymentProgress = ({
  order,
  phase,
  onViewEmail,
}: PaymentProgressProps) => (
  <>
    <Steps
      label="Payment progress"
      steps={paymentSteps(order, phase, onViewEmail)}
    />
    {(phase === "refunding" || phase === "refunded") && (
      <Steps
        label="Refund progress"
        steps={refundSteps(order, phase, onViewEmail)}
      />
    )}
  </>
);
