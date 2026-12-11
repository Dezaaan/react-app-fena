import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { store } from "@/app/store/store";
import { userChanged } from "@/features/auth/authActions";
import { productAdded } from "@/features/cart/cartSlice";
import { mockProducts } from "@/mocks/data";
import { scenarios } from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { LOAD_TIMEOUT, renderApp } from "@/test/utils";

// Checkout on the real route tree, against the mock backend's customers:
// Oliver (GB, pays GBP; FURNITURE15, expired SUMMER20, WELCOME10) and Sean
// (Ireland, pays GBP; LOYAL5).

const OLIVER = "oliver.bennett@example.com";
const SEAN = "sean.obrien@example.com";

const addToCart = (name: string, quantity = 1) => {
  const product = mockProducts.find((candidate) => candidate.name === name);
  if (!product) throw new Error(`No mock product ${name}`);
  for (let i = 0; i < quantity; i += 1) store.dispatch(productAdded(product));
};

/** The cart page, with its Checkout button clicked. */
const openEmailPopup = async () => {
  const router = renderApp("/cart");
  await userEvent.click(
    await screen.findByRole("button", { name: "Checkout" }, LOAD_TIMEOUT),
  );
  return { router, dialog: screen.getByRole("dialog", { name: "Check out" }) };
};

const verify = async (email: string) => {
  const dialog = screen.getByRole("dialog", { name: "Check out" });
  const field = within(dialog).getByLabelText("Customer email");
  await userEvent.clear(field);
  if (email) await userEvent.type(field, email);
  await userEvent.click(within(dialog).getByRole("button", { name: "Verify" }));
};

/** Checks out as `email` from the cart, and waits for the checkout page. */
const checkOutAs = async (email: string) => {
  const { router } = await openEmailPopup();
  await verify(email);
  await screen.findByRole("heading", { name: "Checkout", level: 1 });
  return router;
};

const couponSelect = () => screen.getByRole("combobox", { name: "Coupon" });

const chooseCoupon = (label: string) =>
  userEvent.selectOptions(couponSelect(), label);

/** The value next to a label in the totals. */
const total = (label: string) =>
  within(screen.getByRole("region", { name: "Totals" })).getByText(label)
    .nextSibling?.textContent;

const placeButton = () =>
  screen.getByRole("button", { name: /^Place and Pay/ });

const totals = () => screen.findByRole("region", { name: "Totals" });

describe("Checkout", () => {
  describe("the email popup", () => {
    it("opens from the cart and closes again", async () => {
      addToCart("Desk Lamp");
      const { router, dialog } = await openEmailPopup();

      expect(within(dialog).getByLabelText("Customer email")).toHaveFocus();

      await userEvent.click(
        within(dialog).getByRole("button", { name: "Close" }),
      );

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(router.state.location.pathname).toBe("/cart");
    });

    it("asks for an email before checking it", async () => {
      addToCart("Desk Lamp");
      const { dialog } = await openEmailPopup();

      await verify("");

      expect(within(dialog).getByRole("alert")).toHaveTextContent(
        "Enter the customer's email address.",
      );
    });

    it("shows an error for an email no customer has", async () => {
      addToCart("Desk Lamp");
      const { router, dialog } = await openEmailPopup();

      await verify("nobody@example.com");

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        "No customer has this email address.",
      );
      expect(within(dialog).getByLabelText("Customer email")).toHaveAttribute(
        "aria-invalid",
        "true",
      );
      expect(router.state.location.pathname).toBe("/cart");
    });

    it("continues to the checkout for an existing customer", async () => {
      addToCart("Desk Lamp", 2);
      const router = await checkOutAs(`  ${OLIVER.toUpperCase()} `);

      expect(router.state.location.pathname).toBe("/checkout");
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.getByText(OLIVER)).toBeInTheDocument();
      expect(
        screen.getByText("Delivers to United Kingdom · Pays in GBP"),
      ).toBeInTheDocument();

      await totals();
      expect(total("Subtotal")).toBe("£59.98");
      expect(total("VAT (20%)")).toBe("£12.00");
      expect(total("Total payable")).toBe("£71.98");
      expect(placeButton()).toHaveTextContent("Place and Pay · £71.98");
    });
  });

  it("fills in the email again after going back to the cart", async () => {
    addToCart("Desk Lamp");
    const router = await checkOutAs(OLIVER);

    await userEvent.click(screen.getByRole("link", { name: "Back to cart" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/cart"));
    await userEvent.click(screen.getByRole("button", { name: "Checkout" }));

    expect(screen.getByLabelText("Customer email")).toHaveValue(OLIVER);
  });

  it("forgets the email when the user logs out", async () => {
    addToCart("Desk Lamp");
    await checkOutAs(OLIVER);

    store.dispatch(userChanged());

    expect(store.getState().checkout.customerEmail).toBeNull();
  });

  it("sends the checkout without a verified email back to the cart", async () => {
    addToCart("Desk Lamp");
    const router = renderApp("/checkout");

    await waitFor(() => expect(router.state.location.pathname).toBe("/cart"));
  });

  it("has nothing to order with an empty cart", async () => {
    renderApp("/checkout");

    expect(
      await screen.findByText(
        "The cart is empty, so there is nothing to order.",
        {},
        LOAD_TIMEOUT,
      ),
    ).toBeInTheDocument();
  });

  it("charges Irish VAT in the customer's own currency", async () => {
    addToCart("Desk Lamp");
    await checkOutAs(SEAN);

    expect(
      screen.getByText("Delivers to Ireland · Pays in GBP"),
    ).toBeInTheDocument();
    await totals();
    expect(total("VAT (23%)")).toBe("£6.90");
    expect(total("Total payable")).toBe("£36.89");
  });

  it("names the products the customer's currency can't pay for", async () => {
    addToCart("Desk Lamp");
    addToCart("Bluetooth Speaker");
    await checkOutAs(OLIVER);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Bluetooth Speaker isn't sold in GBP, the customer's currency.",
    );
    expect(placeButton()).toBeDisabled();
  });

  it("offers None and the customer's coupons", async () => {
    addToCart("Desk Lamp");
    await checkOutAs(OLIVER);

    const options = within(couponSelect()).getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "None",
      "FURNITURE15 — 15% off furniture",
      "SUMMER20 — 20% off everything",
      "WELCOME10 — 10% off everything",
    ]);
    expect(couponSelect()).toHaveValue("");
  });

  it("applies the chosen coupon to the review, and None takes it off", async () => {
    addToCart("Oak Dining Table");
    addToCart("Desk Lamp", 2);
    await checkOutAs(OLIVER);
    await totals();

    await chooseCoupon("WELCOME10 — 10% off everything");

    await waitFor(() => expect(total("Total payable")).toBe("£603.70"));
    expect(total("Discount")).toBe("−£55.90");
    expect(screen.getByText("WELCOME10: 10% off everything")).toBeVisible();

    await chooseCoupon("None");

    await waitFor(() => expect(total("Discount")).toBe("—"));
  });

  it.each([
    ["SUMMER20 — 20% off everything", "This coupon has expired."],
    [
      "FURNITURE15 — 15% off furniture",
      "This coupon is only for furniture, and the cart has none.",
    ],
  ])("says why %s can't be used", async (label, message) => {
    addToCart("Desk Lamp");
    await checkOutAs(OLIVER);
    await totals();

    await chooseCoupon(label);

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(couponSelect()).toHaveAttribute("aria-invalid", "true");
    expect(
      screen.getByText("Choose another coupon, or None, to see the prices."),
    ).toBeInTheDocument();
    expect(placeButton()).toBeDisabled();

    await chooseCoupon("None");

    await totals();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(placeButton()).toBeEnabled();
  });

  it("starts afresh when the customer changes", async () => {
    addToCart("Oak Dining Table");
    await checkOutAs(OLIVER);
    await totals();
    await chooseCoupon("WELCOME10 — 10% off everything");
    await waitFor(() => expect(total("Discount")).toBe("−£49.90"));

    await userEvent.click(screen.getByRole("button", { name: "Change" }));
    expect(screen.getByLabelText("Customer email")).toHaveValue(OLIVER);
    await verify(SEAN);

    expect(await screen.findByText(SEAN)).toBeInTheDocument();
    await waitFor(() => expect(total("VAT (23%)")).toBeDefined());
    expect(total("Discount")).toBe("—");
    expect(couponSelect()).toHaveValue("");
    expect(
      within(couponSelect())
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["None", "LOYAL5 — 5% off everything"]);
  });

  it("places the order, opens it and empties the cart", async () => {
    addToCart("Oak Dining Table");
    const requests: Request[] = [];
    server.events.on("request:start", ({ request }) => {
      if (request.method === "POST" && request.url.endsWith("/orders")) {
        requests.push(request.clone());
      }
    });
    const router = await checkOutAs(OLIVER);
    await totals();
    await chooseCoupon("WELCOME10 — 10% off everything");
    await waitFor(() =>
      expect(placeButton()).toHaveTextContent("Place and Pay · £538.92"),
    );

    await userEvent.click(placeButton());

    await waitFor(() =>
      expect(router.state.location.pathname).toMatch(/^\/orders\/[\w-]+$/),
    );
    expect(
      await screen.findByRole("heading", { name: "Order", level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText("Taking payment")).toBeInTheDocument();
    expect(screen.getByText(OLIVER)).toBeInTheDocument();
    expect(total("Total payable")).toBe("£538.92");
    expect(store.getState().cart.items).toEqual([]);
    expect(
      screen.getByRole("link", { name: "Cart, empty" }),
    ).toBeInTheDocument();

    expect(requests).toHaveLength(1);
    expect(requests[0].headers.get("Idempotency-Key")).toMatch(
      /^[0-9a-f-]{36}$/,
    );
    expect(await requests[0].json()).toEqual({
      email: OLIVER,
      items: [{ productId: "prod_001", quantity: 1 }],
      couponCode: "WELCOME10",
    });
  });

  it("says why the order couldn't be placed and keeps the cart", async () => {
    server.use(...scenarios["order-out-of-stock"]);
    addToCart("Oak Dining Table", 2);
    const router = await checkOutAs(OLIVER);
    await totals();

    await userEvent.click(placeButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Not enough stock: Oak Dining Table (1 left).",
    );
    expect(screen.getByRole("link", { name: "Edit the cart" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/checkout");
    expect(store.getState().cart.items).toHaveLength(1);
  });
});

describe("Order page", () => {
  it("says when the order doesn't exist", async () => {
    renderApp("/orders/00000000-0000-4000-8000-999999999999");

    expect(
      await screen.findByRole("alert", {}, LOAD_TIMEOUT),
    ).toBeInTheDocument();
  });
});
