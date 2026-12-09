import { useQueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";

import { ordersQueries } from "@/features/orders/api/ordersQueries";
import { orderProblem } from "@/features/orders/helpers/orderProblem";
import type { CheckoutCustomer } from "@/features/orders/types";
import { Button } from "@/shared/components/Button/Button";
import { Modal } from "@/shared/components/Modal";
import styles from "./VerifyCustomerModal.module.scss";

/** Enough to catch typos like a missing @; the backend checks the rest. */
const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type VerifyCustomerFormProps = {
  initialEmail: string;
  onClose: () => void;
  onVerified: (customer: CheckoutCustomer) => void;
};

// Mounted only while the modal is open, so each opening starts afresh.
const VerifyCustomerForm = ({
  initialEmail,
  onClose,
  onVerified,
}: VerifyCustomerFormProps) => {
  const queryClient = useQueryClient();
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const verify = async (event: FormEvent) => {
    event.preventDefault();
    if (isPending) return;

    // Emails are case-insensitive; the backend stores them lowercased.
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      setError("Enter the customer's email address.");
      return;
    }
    if (!LOOKS_LIKE_EMAIL.test(normalized)) {
      setError("Enter an email address like name@example.com.");
      return;
    }

    setIsPending(true);
    setError(null);
    try {
      // Cached, so the checkout page shows the customer straight away.
      const customer = await queryClient.fetchQuery(
        ordersQueries.customer(normalized),
      );
      onVerified(customer);
    } catch (caught) {
      setError(orderProblem(caught, (id) => id).message);
    } finally {
      setIsPending(false);
    }
  };

  const describedBy = error ? `${hintId} ${errorId}` : hintId;

  return (
    // noValidate: the messages come from here and the server, the same in
    // every browser.
    <form onSubmit={verify} noValidate>
      <Modal.Header>Check out</Modal.Header>

      <Modal.Body className={styles.body}>
        <label htmlFor={inputId} className={styles.label}>
          Customer email
        </label>
        <input
          id={inputId}
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          className={styles.input}
          value={email}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            setEmail(event.target.value);
            setError(null);
          }}
        />
        <p id={hintId} className={styles.hint}>
          Orders can only be placed by existing customers.
        </p>
        {error && (
          <p id={errorId} role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </Modal.Body>

      <Modal.Footer>
        <Button onClick={onClose}>Close</Button>
        <Button type="submit" variant="primary" aria-busy={isPending}>
          {isPending ? "Verifying…" : "Verify"}
        </Button>
      </Modal.Footer>
    </form>
  );
};

type VerifyCustomerModalProps = {
  open: boolean;
  /** Prefills the field, e.g. when changing the customer. */
  initialEmail?: string;
  onClose: () => void;
  /** Called with the customer once the backend has found them. */
  onVerified: (customer: CheckoutCustomer) => void;
};

/**
 * Asks for the email of the customer placing the order, and checks that a
 * customer has it before checkout goes on.
 */
export const VerifyCustomerModal = ({
  open,
  initialEmail = "",
  onClose,
  onVerified,
}: VerifyCustomerModalProps) => (
  <Modal open={open} onClose={onClose}>
    <VerifyCustomerForm
      initialEmail={initialEmail}
      onClose={onClose}
      onVerified={onVerified}
    />
  </Modal>
);
