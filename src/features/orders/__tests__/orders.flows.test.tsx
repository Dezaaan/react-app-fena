import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import {
  formatDateTime,
  shortOrderNumber,
} from "@/features/orders/helpers/orderLabels";
import type { OrderInput } from "@/features/orders/types";
import { placeOrder, updateMockOrder } from "@/mocks/orders";
import { LOAD_TIMEOUT, renderApp } from "@/test/utils";

// The orders page on the real route tree, with orders placed in the mock
// backend: Oliver (GB, GBP) and Sean (Ireland, GBP).

const OLIVER = "oliver.bennett@example.com";
const SEAN = "sean.obrien@example.com";

const OAK_TABLE = { productId: "prod_001", quantity: 1 };
const DESK_LAMPS = { productId: "prod_008", quantity: 2 };

/** Places an order in the mock backend, dated `minutesAgo` before now. */
const seedOrder = (input: OrderInput, minutesAgo = 0) => {
  const result = placeOrder(input, null);
  if (!result.ok) throw new Error(result.error.message);
  const createdAt = new Date(Date.now() - minutesAgo * 60_000).toISOString();
  updateMockOrder(result.value.order.id, { createdAt });
  return { ...result.value.order, createdAt };
};

const openOrders = async (path = "/orders") => {
  const router = renderApp(path);
  await screen.findByRole(
    "heading",
    { name: "Orders", level: 1 },
    LOAD_TIMEOUT,
  );
  return router;
};

const ordersTable = () => screen.getByRole("table", { name: "Orders" });

/** The data rows, top to bottom: the ones with an order button. */
const orderRows = () =>
  within(ordersTable())
    .getAllByRole("row")
    .filter((row) => within(row).queryByRole("button") !== null);

const rowOf = (orderId: string) =>
  within(ordersTable())
    .getByRole("button", {
      name: `Order ${shortOrderNumber(orderId)}, show details`,
    })
    .closest<HTMLElement>("[role='row']")!;

describe("Orders page", () => {
  it("is in the navigation", async () => {
    const router = renderApp("/");

    await userEvent.click(
      await screen.findByRole("link", { name: "Orders" }, LOAD_TIMEOUT),
    );

    // The page loads its orders before it shows.
    await screen.findByRole(
      "heading",
      { name: "Orders", level: 1 },
      LOAD_TIMEOUT,
    );
    expect(router.state.location.pathname).toBe("/orders");
  });

  it("says when there are no orders", async () => {
    await openOrders();

    expect(screen.getByRole("status")).toHaveTextContent("No orders found");
  });

  it("lists the orders newest first", async () => {
    const olivers = seedOrder(
      { email: OLIVER, items: [OAK_TABLE], couponCode: "WELCOME10" },
      5,
    );
    const seans = seedOrder({ email: SEAN, items: [DESK_LAMPS] }, 1);

    await openOrders();

    expect(screen.getByRole("status")).toHaveTextContent("2 orders");
    const [first, second] = orderRows();
    expect(first).toBe(rowOf(seans.id));
    expect(second).toBe(rowOf(olivers.id));

    const oliverRow = within(rowOf(olivers.id));
    expect(
      oliverRow.getByText(formatDateTime(olivers.createdAt)),
    ).toBeVisible();
    expect(oliverRow.getByText(OLIVER)).toBeVisible();
    expect(oliverRow.getByText("WELCOME10")).toBeVisible();
    expect(oliverRow.getByText("−£49.90")).toBeVisible();
    expect(oliverRow.getByText("£538.92")).toBeVisible();
    expect(oliverRow.getByText("Taking payment")).toBeVisible();

    const seanRow = within(rowOf(seans.id));
    expect(seanRow.getByText("2")).toBeVisible();
    expect(seanRow.getByText("£73.78")).toBeVisible();
  });

  it("shows the clicked order's details in a popup", async () => {
    const order = seedOrder({
      email: OLIVER,
      items: [OAK_TABLE, DESK_LAMPS],
      couponCode: "WELCOME10",
    });
    await openOrders();

    await userEvent.click(within(rowOf(order.id)).getByText(OLIVER));

    const dialog = await screen.findByRole("dialog", {
      name: `Order ${shortOrderNumber(order.id)}`,
    });
    const details = within(dialog);
    expect(await details.findByText(order.id)).toBeVisible();
    expect(details.getByText(formatDateTime(order.createdAt))).toBeVisible();
    expect(details.getByText(OLIVER)).toBeVisible();
    expect(details.getByText("United Kingdom")).toBeVisible();
    expect(details.getByText("Taking payment")).toBeVisible();
    expect(details.getByText("WELCOME10").closest("dd")).toHaveTextContent(
      "WELCOME10 10% off everything, saving £55.90",
    );

    const items = within(details.getByRole("table", { name: "Order items" }));
    const lamp = items
      .getByText("Desk Lamp")
      .closest<HTMLElement>("[role='row']")!;
    expect(within(lamp).getByText("2")).toBeVisible();
    expect(within(lamp).getByText("£29.99")).toBeVisible();
    expect(within(lamp).getByText("£59.98")).toBeVisible();
    expect(items.getByText("Oak Dining Table")).toBeVisible();

    const totals = within(details.getByRole("region", { name: "Totals" }));
    expect(totals.getByText("Discount").nextSibling).toHaveTextContent(
      "−£55.90",
    );
    expect(totals.getByText("Total payable").nextSibling).toHaveTextContent(
      "£603.70",
    );

    await userEvent.click(details.getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens an order from the keyboard", async () => {
    const order = seedOrder({ email: SEAN, items: [DESK_LAMPS] });
    await openOrders();

    within(rowOf(order.id)).getByRole("button").focus();
    await userEvent.keyboard("{Enter}");

    const dialog = await screen.findByRole("dialog", {
      name: `Order ${shortOrderNumber(order.id)}`,
    });
    expect(await within(dialog).findByText(SEAN)).toBeVisible();
    expect(within(dialog).getByText("None")).toBeVisible();
  });

  it("opens the order's own page from the popup", async () => {
    const order = seedOrder({ email: SEAN, items: [DESK_LAMPS] });
    const router = await openOrders();
    await userEvent.click(within(rowOf(order.id)).getByText(SEAN));

    await userEvent.click(
      await screen.findByRole("link", { name: "Open order page" }),
    );

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/orders/${order.id}`),
    );
    expect(
      await screen.findByRole("heading", { name: "Order", level: 1 }),
    ).toBeVisible();
  });

  it("finds the orders of customers whose email has the text", async () => {
    seedOrder({ email: OLIVER, items: [OAK_TABLE] }, 2);
    const seans = seedOrder({ email: SEAN, items: [DESK_LAMPS] }, 1);
    const router = await openOrders();

    await userEvent.type(
      screen.getByRole("searchbox", { name: "Filter by Customer" }),
      "OBrien",
    );

    await waitFor(() =>
      expect(router.state.location.search).toBe("?customer=OBrien"),
    );
    await waitFor(() => expect(orderRows()).toEqual([rowOf(seans.id)]));
    expect(screen.getByRole("status")).toHaveTextContent("1 order");
  });

  it("filters by payment status", async () => {
    const paid = seedOrder({ email: OLIVER, items: [OAK_TABLE] }, 2);
    seedOrder({ email: SEAN, items: [DESK_LAMPS] }, 1);
    updateMockOrder(paid.id, { status: "completed", paymentStatus: "paid" });
    await openOrders();

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Filter by Payment" }),
      "Paid",
    );

    await waitFor(() => expect(orderRows()).toEqual([rowOf(paid.id)]));
    expect(within(rowOf(paid.id)).getByText("Paid")).toBeVisible();
  });

  it("shows each order's status and payment status", async () => {
    const paying = seedOrder({ email: SEAN, items: [DESK_LAMPS] }, 3);
    const declined = seedOrder({ email: SEAN, items: [DESK_LAMPS] }, 2);
    const paid = seedOrder({ email: OLIVER, items: [OAK_TABLE] }, 1);
    updateMockOrder(declined.id, { paymentStatus: "failed" });
    updateMockOrder(paid.id, { status: "completed", paymentStatus: "paid" });
    await openOrders();

    const statuses = (orderId: string) => {
      const row = within(rowOf(orderId));
      return [
        row.getByText(/^(Pending|Completed|Abandoned)$/).textContent,
        row.getByText(/^(Taking payment|Declined|Paid)$/).textContent,
      ];
    };
    expect(statuses(paying.id)).toEqual(["Pending", "Taking payment"]);
    expect(statuses(declined.id)).toEqual(["Pending", "Declined"]);
    expect(statuses(paid.id)).toEqual(["Completed", "Paid"]);
  });

  it("filters by order status", async () => {
    seedOrder({ email: SEAN, items: [DESK_LAMPS] }, 2);
    const abandoned = seedOrder({ email: OLIVER, items: [OAK_TABLE] }, 1);
    updateMockOrder(abandoned.id, {
      status: "abandoned",
      paymentStatus: "expired",
    });
    const router = await openOrders();

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Filter by Status" }),
      "Abandoned",
    );

    await waitFor(() =>
      expect(router.state.location.search).toBe("?status=abandoned"),
    );
    await waitFor(() => expect(orderRows()).toEqual([rowOf(abandoned.id)]));
    expect(within(rowOf(abandoned.id)).getByText("Expired")).toBeVisible();
  });

  it("offers the new payment statuses to filter by", async () => {
    const declined = seedOrder({ email: SEAN, items: [DESK_LAMPS] }, 2);
    seedOrder({ email: OLIVER, items: [OAK_TABLE] }, 1);
    updateMockOrder(declined.id, { paymentStatus: "failed" });
    await openOrders();
    const filter = screen.getByRole("combobox", { name: "Filter by Payment" });

    expect(
      within(filter)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(
      expect.arrayContaining(["Taking payment", "Declined", "Refunding"]),
    );

    await userEvent.selectOptions(filter, "Declined");

    await waitFor(() => expect(orderRows()).toEqual([rowOf(declined.id)]));
  });

  it("ignores a status it doesn't know in the URL", async () => {
    const order = seedOrder({ email: SEAN, items: [DESK_LAMPS] });

    await openOrders("/orders?status=toString&paymentStatus=lost");

    expect(orderRows()).toEqual([rowOf(order.id)]);
  });

  it("pages through the orders", async () => {
    for (let minutesAgo = 21; minutesAgo >= 1; minutesAgo -= 1) {
      seedOrder({ email: SEAN, items: [DESK_LAMPS] }, minutesAgo);
    }
    await openOrders();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Showing 1–20 of 21 orders",
    );

    await userEvent.click(screen.getByRole("link", { name: /^Page 2/ }));

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Showing 21–21 of 21 orders",
      ),
    );
  });
});
