import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { ordersQueries } from "@/features/orders/api/ordersQueries";
import { OrderDetails } from "@/features/orders/components/OrderDetails/OrderDetails";
import {
  orderPath,
  shortOrderNumber,
} from "@/features/orders/helpers/orderLabels";
import { Button } from "@/shared/components/Button/Button";
import { Modal } from "@/shared/components/Modal";
import { normalizeError } from "@/shared/errors/normalizeError";
import { DEFAULT_USER_MESSAGES } from "@/shared/errors/errorCodes";
import styles from "./OrderDetailsModal.module.scss";

/** The order, once loaded: the list only has a summary of it. */
const OrderDetailsBody = ({ orderId }: { orderId: string }) => {
  const order = useQuery(ordersQueries.detail(orderId));

  if (order.data) {
    return <OrderDetails order={order.data} />;
  }

  if (order.error) {
    const error = normalizeError(order.error);
    return (
      <p role="alert" className={styles.error}>
        {error.userMessage ?? DEFAULT_USER_MESSAGES[error.code]}
      </p>
    );
  }

  return (
    <p role="status" className={styles.muted}>
      Loading the order…
    </p>
  );
};

type OrderDetailsModalProps = {
  /** The order to show; null keeps the popup closed. */
  orderId: string | null;
  onClose: () => void;
};

/** A placed order's details in a popup, e.g. from the orders list. */
export const OrderDetailsModal = ({
  orderId,
  onClose,
}: OrderDetailsModalProps) => (
  <Modal open={orderId !== null} onClose={onClose} size="wide">
    {orderId && (
      <>
        <Modal.Header>Order {shortOrderNumber(orderId)}</Modal.Header>

        <Modal.Body>
          <OrderDetailsBody orderId={orderId} />
        </Modal.Body>

        <Modal.Footer>
          <Link to={orderPath(orderId)} className={styles.pageLink}>
            Open order page
          </Link>
          <Button variant="primary" onClick={onClose}>
            Close
          </Button>
        </Modal.Footer>
      </>
    )}
  </Modal>
);
