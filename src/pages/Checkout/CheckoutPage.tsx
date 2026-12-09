import { Link, Navigate, useLocation } from "react-router-dom";

import { ROUTES } from "@/app/router/routes";
import { useAppSelector } from "@/app/store/hooks";
import { selectCartItems } from "@/features/cart/cartSlice";
import { Checkout } from "@/features/orders/components/Checkout/Checkout";
import { checkoutEmailFrom } from "@/features/orders/helpers/checkoutNavigation";
import { PageHeader } from "@/layouts/PageHeader/PageHeader";
import styles from "./CheckoutPage.module.scss";

const CheckoutPage = () => {
  const items = useAppSelector(selectCartItems);
  const email = checkoutEmailFrom(useLocation().state);

  // Checkout starts from the cart, where the customer's email is verified.
  if (items.length > 0 && !email) {
    return <Navigate to={ROUTES.CART} replace />;
  }

  return (
    <div>
      <PageHeader />

      {items.length === 0 ? (
        <div className={styles.empty}>
          <p>The cart is empty, so there is nothing to order.</p>
          <Link to={ROUTES.PRODUCTS}>Browse products</Link>
        </div>
      ) : (
        // Keyed: another customer starts the checkout afresh, coupon too.
        email && <Checkout key={email} email={email} items={items} />
      )}
    </div>
  );
};

export default CheckoutPage;
