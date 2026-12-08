import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { store } from "@/app/store/store";
import { productAdded } from "@/features/cart/cartSlice";
import { mockProducts } from "@/mocks/data";
import { LOAD_TIMEOUT, renderApp } from "@/test/utils";

// The cart on the real route tree, against the mock backend's products.

const product = (name: string) => {
  const found = mockProducts.find((candidate) => candidate.name === name);
  if (!found) throw new Error(`No mock product ${name}`);
  return found;
};

const openProducts = async (path = "/products") => {
  const router = renderApp(path);
  await screen.findByRole("table", { name: "Products" }, LOAD_TIMEOUT);
  return router;
};

const openCart = async () => {
  const router = renderApp("/cart");
  await screen.findByRole("heading", { name: "Cart", level: 1 }, LOAD_TIMEOUT);
  return router;
};

const cartButton = () => screen.getByRole("link", { name: /^Cart, / });

const addButton = (name: string) =>
  screen.getByRole("button", { name: `Add ${name} to cart` });

const increase = (name: string) =>
  screen.getByRole("button", { name: `Increase quantity of ${name}` });

const decrease = (name: string) =>
  screen.getByRole("button", { name: `Decrease quantity of ${name}` });

const quantityOf = (name: string) =>
  screen.getByRole("group", { name: `Quantity of ${name}` });

const notifications = () =>
  within(screen.getByRole("region", { name: "Notifications" }));

/** The text of each cell in the cart row of `name`. */
const cartRow = (name: string) => {
  const row = within(screen.getByRole("table", { name: "Cart" }))
    .getAllByRole("row")
    .find((candidate) => candidate.textContent?.startsWith(name));
  if (!row) throw new Error(`No cart row for ${name}`);

  const [, quantity, gbp, eur] = within(row)
    .getAllByRole("cell")
    .map((cell) => cell.textContent);
  return { quantity, gbp, eur };
};

describe("Adding to the cart", () => {
  it("adds a product, says so, and counts it in the header", async () => {
    await openProducts("/products?search=lamp");
    expect(cartButton()).toHaveAccessibleName("Cart, empty");

    await userEvent.click(addButton("Desk Lamp"));

    expect(notifications().getByText("Added to cart")).toBeInTheDocument();
    expect(notifications().getByText("Desk Lamp")).toBeInTheDocument();
    expect(cartButton()).toHaveAccessibleName("Cart, 1 item");
    // "Add" became a stepper.
    expect(within(quantityOf("Desk Lamp")).getByText("1")).toBeInTheDocument();
  });

  it("opens the cart from the toast", async () => {
    const router = await openProducts("/products?search=lamp");

    await userEvent.click(addButton("Desk Lamp"));
    await userEvent.click(
      notifications().getByRole("button", { name: "View cart" }),
    );

    await waitFor(() => expect(router.state.location.pathname).toBe("/cart"));
    expect(
      await screen.findByRole("table", { name: "Cart" }, LOAD_TIMEOUT),
    ).toBeInTheDocument();
  });

  it("changes the quantity, up to the stock", async () => {
    await openProducts("/products?search=oak");

    await userEvent.click(addButton("Oak Dining Table"));
    // 4 in stock.
    for (let i = 0; i < 3; i += 1) {
      await userEvent.click(increase("Oak Dining Table"));
    }

    expect(within(quantityOf("Oak Dining Table")).getByText("4")).toBeVisible();
    expect(increase("Oak Dining Table")).toBeDisabled();
    expect(cartButton()).toHaveAccessibleName("Cart, 4 items");

    await userEvent.click(decrease("Oak Dining Table"));

    expect(within(quantityOf("Oak Dining Table")).getByText("3")).toBeVisible();
    expect(increase("Oak Dining Table")).toBeEnabled();
  });

  it("brings Add back when the last one is taken out", async () => {
    await openProducts("/products?search=lamp");

    await userEvent.click(addButton("Desk Lamp"));
    await userEvent.click(decrease("Desk Lamp"));

    expect(addButton("Desk Lamp")).toBeEnabled();
    expect(cartButton()).toHaveAccessibleName("Cart, empty");
  });

  it("can't add a sold-out product, but can add a backorder", async () => {
    await openProducts("/products?category=furniture&pageSize=50");

    expect(addButton("Walnut Bookshelf")).toBeDisabled();

    await userEvent.click(addButton("Three-Seater Sofa"));

    expect(cartButton()).toHaveAccessibleName("Cart, 1 item");
  });
});

describe("Cart page", () => {
  it("opens from the cart button in the header, not the menu", async () => {
    const router = renderApp("/");

    await userEvent.click(
      await screen.findByRole("button", { name: "Open menu" }, LOAD_TIMEOUT),
    );
    expect(screen.queryByRole("link", { name: "Cart" })).toBeNull();

    await userEvent.click(cartButton());

    expect(
      await screen.findByRole(
        "heading",
        { name: "Cart", level: 1 },
        LOAD_TIMEOUT,
      ),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/cart");
  });

  it("says when it is empty", async () => {
    await openCart();

    expect(screen.getByText("Your cart is empty.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Browse products" }),
    ).toHaveAttribute("href", "/products");
    expect(screen.queryByRole("button", { name: "Clear cart" })).toBeNull();
  });

  it("shows each product's price and the subtotals", async () => {
    store.dispatch(productAdded(product("Desk Lamp")));
    store.dispatch(productAdded(product("Desk Lamp")));
    store.dispatch(productAdded(product("Oak Dining Table")));

    await openCart();

    expect(cartRow("Desk Lamp")).toMatchObject({
      quantity: expect.stringContaining("2"),
      gbp: "£59.98 · £29.99 each",
      eur: "€69.98 · €34.99 each",
    });
    expect(cartRow("Oak Dining Table")).toMatchObject({
      gbp: "£499.00",
      eur: "€579.00",
    });

    const summary = within(screen.getByRole("region", { name: "Summary" }));
    expect(summary.getByText("Items").nextSibling).toHaveTextContent("3");
    expect(summary.getByText("Subtotal (GBP)").nextSibling).toHaveTextContent(
      "£558.98",
    );
    expect(summary.getByText("Subtotal (EUR)").nextSibling).toHaveTextContent(
      "€648.98",
    );
  });

  it("names the products a currency can't pay for", async () => {
    store.dispatch(productAdded(product("Desk Lamp")));
    store.dispatch(productAdded(product("Bluetooth Speaker")));

    await openCart();

    expect(cartRow("Bluetooth Speaker").gbp).toBe("Not sold");
    const summary = within(screen.getByRole("region", { name: "Summary" }));
    expect(summary.getByText("Subtotal (GBP)").nextSibling).toHaveTextContent(
      "Not availableBluetooth Speaker isn't sold in GBP",
    );
    expect(summary.getByText("Subtotal (EUR)").nextSibling).toHaveTextContent(
      "€104.98",
    );
  });

  it("changes quantities, but only Remove takes a product out", async () => {
    store.dispatch(productAdded(product("Desk Lamp")));
    store.dispatch(productAdded(product("Wall Clock")));

    await openCart();

    await userEvent.click(increase("Desk Lamp"));
    expect(cartRow("Desk Lamp").gbp).toBe("£59.98 · £29.99 each");

    await userEvent.click(decrease("Desk Lamp"));
    expect(decrease("Desk Lamp")).toBeDisabled();

    await userEvent.click(
      screen.getByRole("button", { name: "Remove Desk Lamp from cart" }),
    );

    expect(screen.queryByText("Desk Lamp")).toBeNull();
    expect(cartRow("Wall Clock").gbp).toBe("£19.99");
    expect(cartButton()).toHaveAccessibleName("Cart, 1 item");
  });

  it("clears after asking", async () => {
    store.dispatch(productAdded(product("Desk Lamp")));

    await openCart();
    await userEvent.click(screen.getByRole("button", { name: "Clear cart" }));

    const dialog = within(screen.getByRole("alertdialog"));
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(cartRow("Desk Lamp")).toBeDefined();

    await userEvent.click(screen.getByRole("button", { name: "Clear cart" }));
    await userEvent.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Clear cart",
      }),
    );

    expect(screen.getByText("Your cart is empty.")).toBeInTheDocument();
    expect(cartButton()).toHaveAccessibleName("Cart, empty");
  });

  it("is emptied by logging out", async () => {
    store.dispatch(productAdded(product("Desk Lamp")));
    const router = await openCart();

    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(store.getState().cart.items).toEqual([]);
  });
});
