import { useState } from "react";
import { Link } from "react-router-dom";

import { ROUTES } from "@/app/router/routes";
import { useAppDispatch, useAppSelector } from "@/app/store/hooks";
import { cartCleared, selectCartItems } from "@/features/cart/cartSlice";
import { CartSummary } from "@/features/cart/components/CartSummary/CartSummary";
import { CartTable } from "@/features/cart/components/CartTable/CartTable";
import { VerifyCustomerModal } from "@/features/orders/components/VerifyCustomerModal/VerifyCustomerModal";
import { selectCheckoutEmail } from "@/features/orders/checkoutSlice";
import { useOpenCheckout } from "@/features/orders/helpers/checkoutNavigation";
import { PageHeader } from "@/layouts/PageHeader/PageHeader";
import { Button } from "@/shared/components/Button/Button";
import { ConfirmationModal } from "@/shared/components/ConfirmationModal";
import styles from "./CartPage.module.scss";

const CartPage = () => {
  const items = useAppSelector(selectCartItems);
  const dispatch = useAppDispatch();
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const openCheckout = useOpenCheckout();
  // Filled in when coming back from the checkout, e.g. to change the cart.
  const lastEmail = useAppSelector(selectCheckoutEmail);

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
          <div className={styles.actions}>
            <Link to={ROUTES.PRODUCTS}>Continue shopping</Link>
            <Button variant="primary" onClick={() => setIsCheckingOut(true)}>
              Checkout
            </Button>
          </div>
        </>
      )}

      <VerifyCustomerModal
        open={isCheckingOut}
        initialEmail={lastEmail ?? ""}
        onClose={() => setIsCheckingOut(false)}
        onVerified={(customer) => void openCheckout(customer.email)}
      />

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
