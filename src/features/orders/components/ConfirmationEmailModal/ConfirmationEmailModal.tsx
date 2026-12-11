import { useQuery } from "@tanstack/react-query";

import { ordersQueries } from "@/features/orders/api/ordersQueries";
import { formatDateTime } from "@/features/orders/helpers/orderLabels";
import { Button } from "@/shared/components/Button/Button";
import { Modal } from "@/shared/components/Modal";
import { DEFAULT_USER_MESSAGES } from "@/shared/errors/errorCodes";
import type { OrderEmailKind } from "@/features/orders/types";
import { normalizeError } from "@/shared/errors/normalizeError";
import styles from "./ConfirmationEmailModal.module.scss";

/** The email, once loaded, as an email client shows it. */
const EmailBody = ({
  orderId,
  kind,
}: {
  orderId: string;
  kind: OrderEmailKind;
}) => {
  const email = useQuery(ordersQueries.email(orderId, kind));

  if (email.data) {
    const { from, to, subject, sentAt, text } = email.data;

    return (
      <article aria-label="Email" className={styles.email}>
        <dl className={styles.headers}>
          <dt>From</dt>
          <dd>{from}</dd>
          <dt>To</dt>
          <dd>{to}</dd>
          <dt>Subject</dt>
          <dd>{subject}</dd>
          <dt>Sent</dt>
          <dd>{formatDateTime(sentAt)}</dd>
        </dl>
        <p className={styles.text}>{text}</p>
      </article>
    );
  }

  if (email.error) {
    const error = normalizeError(email.error);
    return (
      <p role="alert" className={styles.error}>
        {error.userMessage ?? DEFAULT_USER_MESSAGES[error.code]}
      </p>
    );
  }

  return (
    <p role="status" className={styles.muted}>
      Loading the email…
    </p>
  );
};

const TITLES: Record<OrderEmailKind, string> = {
  confirmation: "Confirmation email",
  refund: "Refund email",
};

type ConfirmationEmailModalProps = {
  orderId: string;
  /** Which email: the payment's confirmation or the refund's. */
  kind?: OrderEmailKind;
  open: boolean;
  onClose: () => void;
};

/**
 * One of the order's emails in a popup, standing in for the customer's
 * inbox while emails are simulated.
 */
export const ConfirmationEmailModal = ({
  orderId,
  kind = "confirmation",
  open,
  onClose,
}: ConfirmationEmailModalProps) => (
  <Modal open={open} onClose={onClose}>
    <Modal.Header>{TITLES[kind]}</Modal.Header>

    <Modal.Body>
      <EmailBody orderId={orderId} kind={kind} />
    </Modal.Body>

    <Modal.Footer>
      <Button variant="primary" onClick={onClose}>
        Close
      </Button>
    </Modal.Footer>
  </Modal>
);
