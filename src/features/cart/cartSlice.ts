import {
  createSelector,
  createSlice,
  type PayloadAction,
} from "@reduxjs/toolkit";

import { userChanged } from "@/features/auth/authActions";
import { maxQuantity } from "@/features/cart/helpers/cartLimits";
import type { CartItem, CartProduct, CartState } from "@/features/cart/types";

const initialState: CartState = { items: [] };

/** Keeps only the fields the cart needs, so stored carts stay small. */
const toCartProduct = ({
  id,
  name,
  category,
  priceList,
  inStock,
  allowSellingWhenOutOfStock,
}: CartProduct): CartProduct => ({
  id,
  name,
  category,
  priceList: { ...priceList },
  inStock,
  allowSellingWhenOutOfStock,
});

const findItem = (state: CartState, productId: string) =>
  state.items.find((item) => item.product.id === productId);

/**
 * Sets the item's quantity within what its product allows. At 0 (or when
 * the product can't be ordered any more) the item leaves the cart.
 */
const setQuantity = (state: CartState, item: CartItem, quantity: number) => {
  const allowed = Math.min(quantity, maxQuantity(item.product));

  if (allowed <= 0) {
    state.items = state.items.filter(
      (other) => other.product.id !== item.product.id,
    );
    return;
  }

  item.quantity = allowed;
};

/**
 * The products picked for the next order, kept in the browser until the
 * order is created. Products, prices and stock come from the server
 * (TanStack Query); only the choice lives here.
 */
export const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    /**
     * One more of `product`; puts it in the cart if it isn't there. Also
     * refreshes the cart's copy of the product, since the caller has the
     * latest one from the server.
     */
    productAdded: {
      reducer: (state, { payload: product }: PayloadAction<CartProduct>) => {
        const item = findItem(state, product.id);

        if (item) {
          item.product = product;
          setQuantity(state, item, item.quantity + 1);
        } else if (maxQuantity(product) > 0) {
          state.items.push({ product, quantity: 1 });
        }
      },
      prepare: (product: CartProduct) => ({ payload: toCartProduct(product) }),
    },

    /** One more of a product already in the cart, up to what it allows. */
    quantityIncreased: (
      state,
      { payload: productId }: PayloadAction<string>,
    ) => {
      const item = findItem(state, productId);
      if (item) setQuantity(state, item, item.quantity + 1);
    },

    /** One fewer; the last one takes the product out of the cart. */
    quantityDecreased: (
      state,
      { payload: productId }: PayloadAction<string>,
    ) => {
      const item = findItem(state, productId);
      if (item) setQuantity(state, item, item.quantity - 1);
    },

    productRemoved: (state, { payload: productId }: PayloadAction<string>) => {
      state.items = state.items.filter((item) => item.product.id !== productId);
    },

    cartCleared: () => initialState,

    /** The cart as another tab saved it. */
    cartReplaced: (_state, { payload: items }: PayloadAction<CartItem[]>) => ({
      items,
    }),
  },
  extraReducers: (builder) => {
    builder.addCase(userChanged, () => initialState);
  },
});

export const {
  productAdded,
  quantityIncreased,
  quantityDecreased,
  productRemoved,
  cartCleared,
  cartReplaced,
} = cartSlice.actions;

export const cartReducer = cartSlice.reducer;

/** Any store with the cart in it; keeps the selectors free of the app's store. */
type StateWithCart = { cart: CartState };

export const selectCartItems = (state: StateWithCart) => state.cart.items;

/** How many units are in the cart, for the header badge. */
export const selectCartCount = createSelector([selectCartItems], (items) =>
  items.reduce((count, item) => count + item.quantity, 0),
);

/** How many of the product are in the cart; 0 when it isn't. */
export const selectQuantity = (state: StateWithCart, productId: string) =>
  findItem(state.cart, productId)?.quantity ?? 0;
