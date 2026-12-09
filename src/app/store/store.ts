import { configureStore } from "@reduxjs/toolkit";

import { cartReducer } from "@/features/cart/cartSlice";
import { loadCart, persistCart } from "@/features/cart/cartStorage";

/**
 * State that belongs to this browser rather than the server: for now, the
 * cart. Server data (products, orders) stays in TanStack Query.
 *
 * A module, like the query client, so code outside React (route loaders
 * and actions, the session) can dispatch to it too.
 */
export const store = configureStore({
  reducer: { cart: cartReducer },
  preloadedState: { cart: loadCart() },
});

persistCart(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
