import { useQuery } from "@tanstack/react-query";

import { ordersQueries } from "@/features/orders/api/ordersQueries";
import { formatDateTime } from "@/features/orders/helpers/orderLabels";
import { Button } from "@/shared/components/Button/Button";
import { Modal } from "@/shared/components/Modal";
import { DEFAULT_USER_MESSAGES } from "@/shared/errors/errorCodes";
import { normalizeError } from "@/shared/errors/normalizeError";
import styles from "./ConfirmationEmailModal.module.scss";

/** The email, once loaded, as an email client shows it. */
const EmailBody = ({ orderId }: { orderId: string }) => {
  const email = useQuery(ordersQueries.email(orderId, "confirmation"));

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

type ConfirmationEmailModalProps = {
  orderId: string;
  open: boolean;
  onClose: () => void;
};

/**
 * The order's confirmation email in a popup, standing in for the
 * customer's inbox while emails are simulated.
 */
export const ConfirmationEmailModal = ({
  orderId,
  open,
  onClose,
}: ConfirmationEmailModalProps) => (
  <Modal open={open} onClose={onClose}>
    <Modal.Header>Confirmation email</Modal.Header>

    <Modal.Body>
      <EmailBody orderId={orderId} />
    </Modal.Body>

    <Modal.Footer>
      <Button variant="primary" onClick={onClose}>
        Close
      </Button>
    </Modal.Footer>
  </Modal>
);
