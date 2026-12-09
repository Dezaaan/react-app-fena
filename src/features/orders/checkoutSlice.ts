import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { RootState } from "@/app/store/store";
import { userChanged } from "@/features/auth/authActions";

type CheckoutState = {
  /**
   * The email last verified at checkout, to fill in the next time the
   * checkout opens, e.g. after going back to the cart to change it.
   */
  customerEmail: string | null;
};

const initialState: CheckoutState = { customerEmail: null };

const checkoutSlice = createSlice({
  name: "checkout",
  initialState,
  reducers: {
    customerVerified: (state, action: PayloadAction<string>) => {
      state.customerEmail = action.payload;
    },
  },
  extraReducers: (builder) => {
    // A customer's email is personal data: the next user doesn't see it.
    builder.addCase(userChanged, () => initialState);
  },
});

export const { customerVerified } = checkoutSlice.actions;
export const checkoutReducer = checkoutSlice.reducer;

export const selectCheckoutEmail = (state: RootState) =>
  state.checkout.customerEmail;
