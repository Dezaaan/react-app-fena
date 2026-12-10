import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useId, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ROUTES } from "@/app/router/routes";
import { useAppDispatch } from "@/app/store/hooks";
import { cartCleared } from "@/features/cart/cartSlice";
import type { CartItem } from "@/features/cart/types";
import { ordersApi } from "@/features/orders/api/ordersApi";
import { ordersKeys, ordersQueries } from "@/features/orders/api/ordersQueries";
import { OrderSummary } from "@/features/orders/components/OrderSummary/OrderSummary";
import { VerifyCustomerModal } from "@/features/orders/components/VerifyCustomerModal/VerifyCustomerModal";
import { useOpenCheckout } from "@/features/orders/helpers/checkoutNavigation";
import {
  COUNTRY_NAMES,
  couponDescription,
  orderPath,
} from "@/features/orders/helpers/orderLabels";
import {
  orderProblem,
  type OrderProblem,
} from "@/features/orders/helpers/orderProblem";
import type { CheckoutCustomer, OrderInput } from "@/features/orders/types";
import { productsKeys } from "@/features/products/api/productsQueries";
import { Button } from "@/shared/components/Button/Button";
import { useToast } from "@/shared/components/Toast/toastContext";
import { formatMoney } from "@/shared/utils/formatMoney";
import styles from "./Checkout.module.scss";

type PlaceVariables = {
  input: OrderInput;
  /** The input as JSON: tells which version of the order an error is about. */
  inputKey: string;
  idempotencyKey: string;
};

/** Shows a problem with the order, linking to where it can be fixed. */
const ProblemNotice = ({ problem }: { problem: OrderProblem }) => (
  <div role="alert" className={styles.problem}>
    <p>{problem.message}</p>
    {problem.field === "cart" && <Link to={ROUTES.CART}>Edit the cart</Link>}
  </div>
);

type CheckoutStepsProps = {
  customer: CheckoutCustomer;
  /** The cart; never empty. */
  items: CartItem[];
};

/**
 * The checkout of a verified customer: their details, a coupon to choose,
 * then a review of the prices with Place and Pay.
 *
 * The backend prices the order again whenever the cart or coupon changes,
 * so the review shows exactly what placing it will charge, and a coupon
 * that can't be used (expired, used, for another category) says why.
 */
const CheckoutSteps = ({ customer, items }: CheckoutStepsProps) => {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const openCheckout = useOpenCheckout();
  const toast = useToast();
  const customerHeadingId = useId();
  const couponHeadingId = useId();
  const couponSelectId = useId();
  const couponErrorId = useId();
  const reviewHeadingId = useId();

  /** The chosen coupon's code; empty for None. */
  const [couponCode, setCouponCode] = useState("");
  const [isChangingCustomer, setIsChangingCustomer] = useState(false);

  const lines = useMemo(
    () =>
      items.map(({ product, quantity }) => ({
        productId: product.id,
        quantity,
      })),
    [items],
  );

  const nameOf = useCallback(
    (productId: string) =>
      items.find((item) => item.product.id === productId)?.product.name ??
      productId,
    [items],
  );

  const input: OrderInput = {
    email: customer.email,
    items: lines,
    ...(couponCode && { couponCode }),
  };

  // Keeps showing the last prices while the next ones load, instead of
  // flashing an empty review on every change.
  const quote = useQuery({
    ...ordersQueries.quote(input),
    placeholderData: keepPreviousData,
  });
  const quoteProblem = quote.error ? orderProblem(quote.error, nameOf) : null;
  const couponProblem = quoteProblem?.field === "coupon" ? quoteProblem : null;
  /** The prices of this exact order, once known. */
  const prices = quote.isPlaceholderData ? null : (quote.data ?? null);

  // One key per attempt to place this exact order: clicking again, or
  // retrying after a lost response, returns the same order instead of
  // placing a second one. A different order gets a new key.
  const attempt = useRef<{ inputKey: string; key: string } | null>(null);

  const placeOrder = useMutation({
    mutationFn: ({ input: order, idempotencyKey }: PlaceVariables) =>
      ordersApi.place(order, idempotencyKey),
    onSuccess: async (order) => {
      queryClient.setQueryData(ordersKeys.detail(order.id), order);
      queryClient.removeQueries({ queryKey: ordersKeys.quotes() });
      // The order took stock, and maybe the coupon.
      queryClient.removeQueries({ queryKey: ordersKeys.customers() });
      void queryClient.invalidateQueries({ queryKey: ordersKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: productsKeys.all });

      // Paying is one click for the customer, but the charge is answered
      // later: the order's page follows it.
      toast.show(
        order.paymentStatus === "paid"
          ? {
              tone: "success",
              title: "Order placed",
              description: "The coupon covers it all: nothing to pay.",
            }
          : {
              tone: "info",
              title: "Order placed, taking payment",
              description: `${formatMoney(order.totalMinor, order.currency)}. This page shows when it's paid.`,
            },
      );

      // Replaced, so Back doesn't return to a checkout with no cart.
      await navigate(orderPath(order.id), { replace: true });
      dispatch(cartCleared());
    },
  });

  const inputKey = JSON.stringify(input);
  // An error about another version of the order (since changed) is old news.
  const placeProblem =
    placeOrder.error && placeOrder.variables?.inputKey === inputKey
      ? orderProblem(placeOrder.error, nameOf)
      : null;

  const place = () => {
    if (attempt.current?.inputKey !== inputKey) {
      attempt.current = { inputKey, key: crypto.randomUUID() };
    }
    placeOrder.mutate({
      input,
      inputKey,
      idempotencyKey: attempt.current.key,
    });
  };

  const canPlace = prices !== null && !quote.isFetching;
  const isPlacing = placeOrder.isPending || placeOrder.isSuccess;

  return (
    <div className={styles.checkout}>
      <section aria-labelledby={customerHeadingId} className={styles.step}>
        <h2 id={customerHeadingId} className={styles.heading}>
          1. Customer
        </h2>

        <div className={styles.verified}>
          <div>
            <p className={styles.strong}>
              <span aria-hidden="true">✓ </span>
              {customer.email}
            </p>
            <p className={styles.muted}>
              Delivers to {COUNTRY_NAMES[customer.deliveryCountry]} · Pays in{" "}
              {customer.currency}
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => setIsChangingCustomer(true)}
            disabled={isPlacing}
          >
            Change
          </Button>
        </div>
      </section>

      <section aria-labelledby={couponHeadingId} className={styles.step}>
        <h2 id={couponHeadingId} className={styles.heading}>
          2. Coupon
        </h2>

        {customer.coupons.length === 0 ? (
          <p className={styles.muted}>This customer has no coupons.</p>
        ) : (
          <div className={styles.field}>
            <label htmlFor={couponSelectId} className={styles.label}>
              Coupon
            </label>
            <select
              id={couponSelectId}
              className={styles.select}
              value={couponCode}
              disabled={isPlacing}
              aria-invalid={couponProblem ? true : undefined}
              aria-describedby={couponProblem ? couponErrorId : undefined}
              onChange={(event) => setCouponCode(event.target.value)}
            >
              <option value="">None</option>
              {customer.coupons.map((coupon) => (
                <option key={coupon.code} value={coupon.code}>
                  {coupon.code} — {couponDescription(coupon)}
                </option>
              ))}
            </select>
            {couponProblem && (
              <p id={couponErrorId} role="alert" className={styles.error}>
                {couponProblem.message}
              </p>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby={reviewHeadingId} className={styles.step}>
        <h2 id={reviewHeadingId} className={styles.heading}>
          3. Review
        </h2>

        {quote.data && !quote.isError ? (
          <div
            className={quote.isPlaceholderData ? styles.updating : undefined}
            aria-busy={quote.isPlaceholderData}
          >
            <OrderSummary order={quote.data} />
          </div>
        ) : couponProblem ? (
          <p className={styles.muted}>
            Choose another coupon, or None, to see the prices.
          </p>
        ) : quoteProblem ? (
          <ProblemNotice problem={quoteProblem} />
        ) : (
          <p role="status" className={styles.muted}>
            Working out the prices…
          </p>
        )}

        {placeProblem && <ProblemNotice problem={placeProblem} />}

        <div className={styles.actions}>
          <Link to={ROUTES.CART}>Back to cart</Link>
          <Button
            variant="primary"
            onClick={place}
            disabled={!canPlace || isPlacing}
            aria-busy={isPlacing}
          >
            {isPlacing
              ? "Placing order…"
              : prices
                ? `Place and Pay · ${formatMoney(prices.totalMinor, prices.currency)}`
                : "Place and Pay"}
          </Button>
        </div>
      </section>

      <VerifyCustomerModal
        open={isChangingCustomer}
        initialEmail={customer.email}
        onClose={() => setIsChangingCustomer(false)}
        onVerified={(next) => {
          setIsChangingCustomer(false);
          // Replaced: Back goes to the cart, not to the previous customer.
          void openCheckout(next.email, { replace: true });
        }}
      />
    </div>
  );
};

type CheckoutProps = {
  /** The verified customer's email, lowercased. */
  email: string;
  /** The cart; never empty. */
  items: CartItem[];
};

/** Loads the customer verified in the cart, then shows their checkout. */
export const Checkout = ({ email, items }: CheckoutProps) => {
  const customer = useQuery(ordersQueries.customer(email));

  if (customer.data) {
    return <CheckoutSteps customer={customer.data} items={items} />;
  }

  if (customer.error) {
    return (
      <div className={styles.checkout}>
        <ProblemNotice problem={orderProblem(customer.error, (id) => id)} />
        <Link to={ROUTES.CART}>Back to cart</Link>
      </div>
    );
  }

  return (
    <p role="status" className={styles.muted}>
      Loading the customer…
    </p>
  );
};
