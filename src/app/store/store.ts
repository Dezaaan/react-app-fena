import { configureStore } from "@reduxjs/toolkit";

import { cartReducer } from "@/features/cart/cartSlice";
import { loadCart, persistCart } from "@/features/cart/cartStorage";
import { checkoutReducer } from "@/features/orders/checkoutSlice";

/**
 * State that belongs to this browser rather than the server: the cart, and
 * the email last verified at checkout. Server data (products, orders) stays in TanStack Query.
 *
 * A module, like the query client, so code outside React (route loaders
 * and actions, the session) can dispatch to it too.
 */
export const store = configureStore({
  reducer: { cart: cartReducer, checkout: checkoutReducer },
  preloadedState: { cart: loadCart() },
});

persistCart(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
