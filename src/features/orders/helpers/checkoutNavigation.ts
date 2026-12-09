import { useCallback } from "react";
import { useNavigate } from "react-router-dom";

import { ROUTES } from "@/app/router/routes";
import { useAppDispatch } from "@/app/store/hooks";
import { customerVerified } from "@/features/orders/checkoutSlice";

/**
 * The checkout page's navigation state: the verified customer's email.
 * Kept out of the URL, so it isn't in the browser history or logs.
 */
type CheckoutState = { customerEmail: string };

/**
 * Opens the checkout for the customer with this (verified) email, and
 * remembers the email for the next checkout.
 */
export const useOpenCheckout = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  return useCallback(
    (customerEmail: string, { replace = false } = {}) => {
      dispatch(customerVerified(customerEmail));
      const state: CheckoutState = { customerEmail };
      return navigate(ROUTES.CHECKOUT, { state, replace });
    },
    [dispatch, navigate],
  );
};

/** The customer's email from the checkout page's state, if it has one. */
export const checkoutEmailFrom = (state: unknown): string | null =>
  typeof state === "object" &&
  state !== null &&
  "customerEmail" in state &&
  typeof state.customerEmail === "string" &&
  state.customerEmail !== ""
    ? state.customerEmail
    : null;
