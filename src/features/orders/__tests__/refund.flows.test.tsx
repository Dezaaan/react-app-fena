import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PAYMENT_POLL_INTERVAL_MS } from "@/features/orders/api/ordersQueries";
import { formatDateTime } from "@/features/orders/helpers/orderLabels";
import type { Order, OrderInput } from "@/features/orders/types";
import {
  MOCK_CHARGE_READS,
  MOCK_EMAIL_READS,
  MOCK_REFUND_READS,
  placeOrder,
  readOrder,
  requestRefund,
  updateMockOrder,
} from "@/mocks/orders";
import { formatMoney } from "@/shared/utils/formatMoney";
import { LOAD_TIMEOUT, renderApp } from "@/test/utils";

// Asking for a refund on the order's page, against the mock backend: a
// refund is done on the second read of the order, then its email is sent.
// Time is faked, so a poll is a jump of PAYMENT_POLL_INTERVAL_MS.

const OLIVER = "oliver.bennett@example.com";
const OAK_TABLE: OrderInput = {
  email: OLIVER,
  items: [{ productId: "prod_001", quantity: 1 }],
};

let user: ReturnType<typeof userEvent.setup>;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
});

afterEach(() => {
  vi.useRealTimers();
});

const advance = (milliseconds: number) =>
  act(() => vi.advanceTimersByTimeAsync(milliseconds));

/** A paid order whose confirmation email was sent, as the backend has it. */
const seedPaidOrder = (input = OAK_TABLE): Order => {
  const result = placeOrder(input, null);
  if (!result.ok) throw new Error(result.error.message);
  const { id } = result.value.order;
  for (let read = 0; read < MOCK_CHARGE_READS + MOCK_EMAIL_READS; read += 1) {
    readOrder(id);
  }
  return readOrder(id)!;
};

const openOrder = async (orderId: string) => {
  renderApp(`/orders/${orderId}`);
  await screen.findByRole("heading", { name: "Order", level: 1 }, LOAD_TIMEOUT);
};

const amountOf = (order: Order) =>
  formatMoney(order.totalMinor, order.currency);

const refundButton = () =>
  screen.queryByRole("button", { name: "Ask for a refund" });

/** A step of the refund's progress, e.g. "Refunded". */
const refundStep = (label: string) =>
  within(screen.getByRole("list", { name: "Refund progress" }))
    .getByText(label)
    .closest("li")!;

const notifications = () =>
  within(screen.getByRole("region", { name: "Notifications" }));

/** Asks for the refund and confirms it in the popup. */
const askForRefund = async (order: Order) => {
  await user.click(refundButton()!);
  const dialog = screen.getByRole("alertdialog", {
    name: "Refund this order?",
  });
  expect(dialog).toHaveTextContent(
    `${amountOf(order)} goes back to the card you paid with.`,
  );
  await user.click(
    within(dialog).getByRole("button", { name: `Refund ${amountOf(order)}` }),
  );
};

describe("Refunding an order", () => {
  it("offers a refund of a paid order, and says until when", async () => {
    const order = seedPaidOrder();
    await openOrder(order.id);

    expect(refundButton()).toBeVisible();
    expect(
      screen.getByText(
        `You can ask for a refund until ${formatDateTime(order.refundableUntil!)}.`,
      ),
    ).toBeVisible();
    expect(screen.queryByRole("list", { name: "Refund progress" })).toBeNull();
  });

  it("does nothing when the customer keeps the order", async () => {
    const order = seedPaidOrder();
    await openOrder(order.id);

    await user.click(refundButton()!);
    await user.click(screen.getByRole("button", { name: "Keep the order" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(readOrder(order.id)!.paymentStatus).toBe("paid");
  });

  it("follows the refund until it is done and its email is sent", async () => {
    const order = seedPaidOrder();
    await openOrder(order.id);

    await askForRefund(order);

    expect(await screen.findByText("Refunding…")).toBeVisible();
    expect(refundStep("Refund asked")).toHaveTextContent("Refund asked, done");
    expect(refundButton()).toBeNull();

    await advance(PAYMENT_POLL_INTERVAL_MS * MOCK_REFUND_READS);

    expect(await notifications().findByText("Refund done")).toBeVisible();
    expect(refundStep("Refunded")).toHaveTextContent("Refunded, done");
    expect(refundStep("Refund email sent")).toHaveTextContent("in progress");

    await advance(PAYMENT_POLL_INTERVAL_MS * MOCK_EMAIL_READS);

    const sent = await notifications().findByText("Refund email sent");
    await user.click(
      within(sent.closest<HTMLElement>("[role=status]")!).getByRole("button", {
        name: "View email",
      }),
    );

    const dialog = screen.getByRole("dialog", { name: "Refund email" });
    const email = await within(dialog).findByRole("article", { name: "Email" });
    expect(email).toHaveTextContent(
      `SubjectOrder #${order.id.slice(-8).toUpperCase()} refunded`,
    );
    expect(email).toHaveTextContent(`Amount refunded: ${amountOf(order)}`);
  });

  it("opens the refund email of an order refunded earlier", async () => {
    const order = seedPaidOrder();
    requestRefund(order.id);
    for (let read = 0; read < MOCK_REFUND_READS + MOCK_EMAIL_READS; read += 1) {
      readOrder(order.id);
    }
    await openOrder(order.id);

    expect(refundStep("Refunded")).toHaveTextContent("Refunded, done");
    await user.click(
      within(refundStep("Refund email sent")).getByRole("button", {
        name: "View email",
      }),
    );

    expect(
      await within(
        screen.getByRole("dialog", { name: "Refund email" }),
      ).findByRole("article", { name: "Email" }),
    ).toHaveTextContent(`To${OLIVER}`);
    expect(notifications().queryByText("Refund done")).toBeNull();
  });

  it("offers no refund once the time to ask has passed", async () => {
    const order = seedPaidOrder();
    updateMockOrder(order.id, { refundableUntil: null });
    await openOrder(order.id);

    expect(refundButton()).toBeNull();
  });

  it("says the time has passed when it ran out while the page was open", async () => {
    const order = seedPaidOrder();
    await openOrder(order.id);
    updateMockOrder(order.id, {
      refundableUntil: new Date(Date.now() - 1_000).toISOString(),
    });

    await askForRefund(order);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The time to ask for a refund of this order has passed.",
    );
  });

  it("follows a refund asked for in another tab", async () => {
    const order = seedPaidOrder();
    await openOrder(order.id);
    requestRefund(order.id);

    await askForRefund(order);

    expect(
      await notifications().findByText(
        "A refund for this order is already under way",
      ),
    ).toBeVisible();
    expect(await screen.findByText("Refunding…")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
