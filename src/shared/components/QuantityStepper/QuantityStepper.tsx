import styles from "./QuantityStepper.module.scss";

type QuantityStepperProps = {
  /** What is counted, e.g. a product name; names the buttons for screen readers. */
  label: string;
  quantity: number;
  /** "−" is disabled at this quantity. Default 0. */
  min?: number;
  /** "+" is disabled at this quantity. */
  max: number;
  onDecrease: () => void;
  onIncrease: () => void;
};

/** "− 2 +": changes a quantity one step at a time. */
export const QuantityStepper = ({
  label,
  quantity,
  min = 0,
  max,
  onDecrease,
  onIncrease,
}: QuantityStepperProps) => (
  <div
    role="group"
    aria-label={`Quantity of ${label}`}
    className={styles.stepper}
  >
    <button
      type="button"
      className={styles.step}
      aria-label={`Decrease quantity of ${label}`}
      disabled={quantity <= min}
      onClick={onDecrease}
    >
      −
    </button>

    {/* Read out when it changes, since the buttons themselves don't say. */}
    <span className={styles.value} aria-live="polite" aria-atomic="true">
      {quantity}
    </span>

    <button
      type="button"
      className={styles.step}
      aria-label={`Increase quantity of ${label}`}
      disabled={quantity >= max}
      onClick={onIncrease}
    >
      +
    </button>
  </div>
);
