import { useAppDispatch } from "@/app/store/hooks";
import {
  productRemoved,
  quantityDecreased,
  quantityIncreased,
} from "@/features/cart/cartSlice";
import { maxQuantity } from "@/features/cart/helpers/cartLimits";
import type { CartItem } from "@/features/cart/types";
import { Button } from "@/shared/components/Button/Button";
import { QuantityStepper } from "@/shared/components/QuantityStepper/QuantityStepper";
import styles from "./CartTable.module.scss";

/**
 * The quantity of one cart item, and Remove. "−" stops at 1 here: a row
 * vanishing on a "−" click would be a surprise, so leaving the cart takes
 * the Remove button.
 */
export const CartItemControls = ({ item }: { item: CartItem }) => {
  const dispatch = useAppDispatch();
  const { product, quantity } = item;

  return (
    <span className={styles.controls}>
      <QuantityStepper
        label={product.name}
        quantity={quantity}
        min={1}
        max={maxQuantity(product)}
        onDecrease={() => dispatch(quantityDecreased(product.id))}
        onIncrease={() => dispatch(quantityIncreased(product.id))}
      />
      <Button
        size="sm"
        variant="danger"
        aria-label={`Remove ${product.name} from cart`}
        onClick={() => dispatch(productRemoved(product.id))}
      >
        Remove
      </Button>
    </span>
  );
};
