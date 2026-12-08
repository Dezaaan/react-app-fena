import { useState } from "react";
import { Link } from "react-router-dom";

import { ROUTES } from "@/app/router/routes";
import { useAppDispatch, useAppSelector } from "@/app/store/hooks";
import { cartCleared, selectCartItems } from "@/features/cart/cartSlice";
import { CartSummary } from "@/features/cart/components/CartSummary/CartSummary";
import { CartTable } from "@/features/cart/components/CartTable/CartTable";
import { PageHeader } from "@/layouts/PageHeader/PageHeader";
import { Button } from "@/shared/components/Button/Button";
import { ConfirmationModal } from "@/shared/components/ConfirmationModal";
import styles from "./CartPage.module.scss";

const CartPage = () => {
  const items = useAppSelector(selectCartItems);
  const dispatch = useAppDispatch();
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);

  const isEmpty = items.length === 0;

  return (
    <div className={styles.container}>
      <PageHeader
        actions={
          !isEmpty && (
            <Button onClick={() => setIsConfirmingClear(true)}>
              Clear cart
            </Button>
          )
        }
      />

      {isEmpty ? (
        <div className={styles.empty}>
          <p>Your cart is empty.</p>
          <Link to={ROUTES.PRODUCTS}>Browse products</Link>
        </div>
      ) : (
        <>
          <CartTable items={items} />
          <CartSummary items={items} />
          <Link to={ROUTES.PRODUCTS} className={styles.continue}>
            Continue shopping
          </Link>
        </>
      )}

      <ConfirmationModal
        isOpen={isConfirmingClear}
        title="Clear the cart?"
        body="All products will be taken out of the cart."
        confirmLabel="Clear cart"
        onCancel={() => setIsConfirmingClear(false)}
        onConfirm={() => {
          dispatch(cartCleared());
          setIsConfirmingClear(false);
        }}
      />
    </div>
  );
};

export default CartPage;
