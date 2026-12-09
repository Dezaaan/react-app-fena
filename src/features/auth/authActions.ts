import { createAction } from "@reduxjs/toolkit";

/**
 * Someone logged in or out. Every part of the store that holds the user's
 * own data (the cart, the customer's email at checkout) forgets it, so the next person on this browser never
 * sees it.
 */
export const userChanged = createAction("auth/userChanged");
