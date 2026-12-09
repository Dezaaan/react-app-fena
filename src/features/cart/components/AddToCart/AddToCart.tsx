import { useNavigate } from "react-router-dom";

import { ROUTES } from "@/app/router/routes";
import { useAppDispatch, useAppSelector } from "@/app/store/hooks";
import {
  productAdded,
  quantityDecreased,
  selectQuantity,
} from "@/features/cart/cartSlice";
import { maxQuantity } from "@/features/cart/helpers/cartLimits";
import type { CartProduct } from "@/features/cart/types";
import { Button } from "@/shared/components/Button/Button";
import { QuantityStepper } from "@/shared/components/QuantityStepper/QuantityStepper";
import { useToast } from "@/shared/components/Toast/toastContext";
import styles from "./AddToCart.module.scss";

/** Shorter than the default: it confirms a click, nothing to read. */
const ADDED_TOAST_MS = 5_000;

type AddToCartProps = {
  /** The product as the server last sent it. */
  product: CartProduct;
};

/**
 * "Add" for a product not in the cart; once it is, "− 2 +". Taking the
 * last one out brings "Add" back.
 */
export const AddToCart = ({ product }: AddToCartProps) => {
  const dispatch = useAppDispatch();
  const quantity = useAppSelector((state) => selectQuantity(state, product.id));
  const toast = useToast();
  const navigate = useNavigate();

  const max = maxQuantity(product);

  const add = () => {
    dispatch(productAdded(product));
  };

  if (quantity === 0) {
    return (
      <span className={styles.control}>
        <Button
          size="sm"
          aria-label={`Add ${product.name} to cart`}
          // Sold out, or not sold in any currency.
          disabled={max === 0}
          onClick={() => {
            add();
            toast.show({
              tone: "success",
              title: "Added to cart",
              description: product.name,
              action: {
                label: "View cart",
                onClick: () => navigate(ROUTES.CART),
              },
              durationMs: ADDED_TOAST_MS,
            });
          }}
        >
          Add
        </Button>
      </span>
    );
  }

  return (
    <span className={styles.control}>
      <QuantityStepper
        label={product.name}
        quantity={quantity}
        max={max}
        onDecrease={() => dispatch(quantityDecreased(product.id))}
        // "Add" again, so the cart gets this newer copy of the product.
        onIncrease={add}
      />
    </span>
  );
};
