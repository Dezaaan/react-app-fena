import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { store } from "@/app/store/store";
import { productAdded } from "@/features/cart/cartSlice";
import { PAYMENT_POLL_INTERVAL_MS } from "@/features/orders/api/ordersQueries";
import { formatTime } from "@/features/orders/helpers/orderLabels";
import { SLOW_PAYMENT_MS } from "@/features/orders/helpers/payment";
import type { Order, OrderInput } from "@/features/orders/types";
import { mockProducts } from "@/mocks/data";
import {
  answerNextCharges,
  answerNextEmails,
  MOCK_CHARGE_READS,
  MOCK_EMAIL_READS,
  placeOrder,
  readOrder,
  retryPayment,
  updateMockOrder,
} from "@/mocks/orders";
import { server } from "@/mocks/server";
import { apiUrl } from "@/shared/api/httpClient";
import { formatMoney } from "@/shared/utils/formatMoney";
import { LOAD_TIMEOUT, renderApp } from "@/test/utils";

// Paying for an order on its page, against the mock backend: a charge is
// answered on the second read of the order, paid unless a test asks for
// another answer with answerNextCharges(). Time is faked, so a poll is a
// jump of PAYMENT_POLL_INTERVAL_MS, not a wait.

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

/** Moves the clock on, running the timers due on the way. */
const advance = (milliseconds: number) =>
  act(() => vi.advanceTimersByTimeAsync(milliseconds));

/** Places an order in the mock backend; its payment is processing. */
const seedOrder = (input = OAK_TABLE) => {
  const result = placeOrder(input, null);
  if (!result.ok) throw new Error(result.error.message);
  return result.value.order;
};

/** Gives the order's charge its answer, as the payments worker would. */
const answerCharge = (orderId: string) => {
  for (let read = 0; read < MOCK_CHARGE_READS; read += 1) readOrder(orderId);
};

/** An order whose payment was declined before its page was opened. */
const seedDeclinedOrder = () => {
  answerNextCharges({ outcome: "declined", reason: "Insufficient funds" });
  const order = seedOrder();
  answerCharge(order.id);
  return order;
};

const openOrder = async (orderId: string) => {
  renderApp(`/orders/${orderId}`);
  await screen.findByRole("heading", { name: "Order", level: 1 }, LOAD_TIMEOUT);
};

const amountOf = (order: Order) =>
  formatMoney(order.totalMinor, order.currency);

/** A step of the payment's progress, e.g. "Paying". */
const step = (label: string) =>
  within(screen.getByRole("list", { name: "Payment progress" }))
    .getByText(label)
    .closest("li")!;

const notifications = () =>
  within(screen.getByRole("region", { name: "Notifications" }));

const retryButton = () =>
  screen.queryByRole("button", { name: /^Retry payment/ });

/** The GET requests for the order, as they start. */
const orderReads = (orderId: string) => {
  const reads: string[] = [];
  server.events.on("request:start", ({ request }) => {
    if (
      request.method === "GET" &&
      request.url.endsWith(`/orders/${orderId}`)
    ) {
      reads.push(request.url);
    }
  });
  return reads;
};

describe("Paying for an order", () => {
  it("places and pays for the order from the checkout", async () => {
    store.dispatch(
      productAdded(mockProducts.find(({ id }) => id === "prod_001")!),
    );
    renderApp("/cart");
    await user.click(
      await screen.findByRole("button", { name: "Checkout" }, LOAD_TIMEOUT),
    );
    const dialog = screen.getByRole("dialog", { name: "Check out" });
    await user.type(within(dialog).getByLabelText("Customer email"), OLIVER);
    await user.click(within(dialog).getByRole("button", { name: "Verify" }));

    await user.click(
      await screen.findByRole(
        "button",
        { name: /^Place and Pay · £/ },
        LOAD_TIMEOUT,
      ),
    );

    await screen.findByRole("heading", { name: "Order", level: 1 });
    expect(
      notifications().getByText("Order placed, taking payment"),
    ).toBeVisible();
    expect(step("Placed")).toHaveTextContent(/^✓Placed, done/);
    expect(step("Paying")).toHaveAttribute("aria-current", "step");
    expect(step("Paying")).toHaveTextContent("Taking payment…");
    expect(step("Paid")).toHaveTextContent("Paid, not yet");
    expect(step("Email sent")).toHaveTextContent("Email sent, not yet");

    await advance(PAYMENT_POLL_INTERVAL_MS * MOCK_CHARGE_READS);

    expect(await notifications().findByText("Payment received")).toBeVisible();
    expect(step("Paying")).toHaveTextContent("Paying, done");
    expect(step("Paid")).toHaveTextContent(/^✓Paid, done/);
    expect(screen.queryByRole("timer")).toBeNull();
  });

  it("says why the payment was declined", async () => {
    answerNextCharges({ outcome: "declined", reason: "Insufficient funds" });
    const order = seedOrder();
    await openOrder(order.id);
    expect(step("Paying")).toHaveTextContent("Taking payment…");
    expect(retryButton()).toBeNull();

    await advance(PAYMENT_POLL_INTERVAL_MS);

    expect(
      await notifications().findByText("Payment declined: Insufficient funds"),
    ).toBeVisible();
    expect(step("Paying")).toHaveTextContent("Paying, failed");
    expect(step("Paying")).toHaveTextContent("Declined: Insufficient funds");
    expect(retryButton()).toHaveTextContent(
      `Retry payment · ${amountOf(order)}`,
    );
  });

  it("stops asking for the order once it is paid and its email sent", async () => {
    const order = seedOrder();
    const reads = orderReads(order.id);
    await openOrder(order.id);

    await advance(PAYMENT_POLL_INTERVAL_MS);
    await notifications().findByText("Payment received");
    await advance(PAYMENT_POLL_INTERVAL_MS * MOCK_EMAIL_READS);
    await waitFor(() => {
      expect(step("Email sent")).toHaveTextContent("Email sent, done");
    });
    const readsUntilSent = reads.length;

    await advance(PAYMENT_POLL_INTERVAL_MS * 5);

    expect(readsUntilSent).toBe(MOCK_CHARGE_READS + MOCK_EMAIL_READS);
    expect(reads).toHaveLength(readsUntilSent);
  });

  it("follows the confirmation email once the order is paid", async () => {
    const order = seedOrder();
    await openOrder(order.id);
    expect(step("Email sent")).toHaveTextContent("Email sent, not yet");

    await advance(PAYMENT_POLL_INTERVAL_MS);
    await notifications().findByText("Payment received");
    expect(step("Email sent")).toHaveAttribute("aria-current", "step");
    expect(step("Email sent")).toHaveTextContent("Sending…");

    await advance(PAYMENT_POLL_INTERVAL_MS * MOCK_EMAIL_READS);

    await waitFor(() => {
      expect(step("Email sent")).toHaveTextContent(/^✓Email sent, done/);
    });
    const { confirmationEmail } = readOrder(order.id)!;
    expect(step("Email sent")).toHaveTextContent(
      formatTime(confirmationEmail!.sentAt!),
    );
    expect(step("Email sent")).not.toHaveAttribute("aria-current");
  });

  it("says when the confirmation email is delayed, and stops asking", async () => {
    answerNextEmails("dead");
    const order = seedOrder();
    const reads = orderReads(order.id);
    await openOrder(order.id);

    await advance(PAYMENT_POLL_INTERVAL_MS * (1 + MOCK_EMAIL_READS));

    await waitFor(() => {
      expect(step("Email sent")).toHaveTextContent(
        "Delayed, we'll send it later",
      );
    });
    expect(
      notifications().getByText("Confirmation email delayed"),
    ).toBeVisible();
    expect(
      within(step("Email sent")).queryByRole("button", { name: "View email" }),
    ).toBeNull();
    const readsUntilDelayed = reads.length;
    await advance(PAYMENT_POLL_INTERVAL_MS * 5);

    expect(reads).toHaveLength(readsUntilDelayed);
    expect(step("Paid")).toHaveTextContent("Paid, done");
  });

  it("shows an email sent before the page was opened, without asking again", async () => {
    const order = seedOrder();
    answerCharge(order.id);
    const sentAt = new Date().toISOString();
    updateMockOrder(order.id, {
      confirmationEmail: { status: "sent", sentAt },
    });
    const reads = orderReads(order.id);

    await openOrder(order.id);
    await advance(PAYMENT_POLL_INTERVAL_MS * 3);

    expect(step("Email sent")).toHaveTextContent(formatTime(sentAt));
    expect(reads).toHaveLength(1);
  });

  it("says when the confirmation email is sent, and opens it from the toast", async () => {
    const order = seedOrder();
    await openOrder(order.id);

    await advance(PAYMENT_POLL_INTERVAL_MS * (1 + MOCK_EMAIL_READS));

    const sent = await notifications().findByText("Confirmation email sent");
    const toast = sent.closest<HTMLElement>("[role=status]")!;
    expect(toast).toHaveTextContent(`Sent to ${OLIVER}.`);

    await user.click(within(toast).getByRole("button", { name: "View email" }));

    const dialog = screen.getByRole("dialog", { name: "Confirmation email" });
    const email = await within(dialog).findByRole("article", {
      name: "Email",
    });
    expect(email).toHaveTextContent("Fromorders@example.com");
    expect(email).toHaveTextContent(`To${OLIVER}`);
    expect(email).toHaveTextContent(
      `SubjectOrder #${order.id.slice(-8).toUpperCase()} confirmed`,
    );
    expect(email).toHaveTextContent(
      `Total paid: ${formatMoney(order.totalMinor, order.currency)}`,
    );
    expect(
      within(email).getByText(/^Hello,/, { normalizer: (text) => text }),
    ).toHaveTextContent(/Oak Dining Table: 1 × /);

    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens an email sent earlier from the Email sent step, with no toast", async () => {
    const order = seedOrder();
    answerCharge(order.id);
    updateMockOrder(order.id, {
      confirmationEmail: { status: "sent", sentAt: new Date().toISOString() },
    });
    await openOrder(order.id);

    await user.click(
      within(step("Email sent")).getByRole("button", { name: "View email" }),
    );

    const dialog = screen.getByRole("dialog", { name: "Confirmation email" });
    expect(
      await within(dialog).findByRole("article", { name: "Email" }),
    ).toHaveTextContent(`To${OLIVER}`);
    expect(notifications().queryByText("Confirmation email sent")).toBeNull();
  });

  it("says why the email can't be opened", async () => {
    const order = seedOrder();
    answerCharge(order.id);
    updateMockOrder(order.id, {
      confirmationEmail: { status: "sent", sentAt: new Date().toISOString() },
    });
    server.use(
      http.get(apiUrl("/orders/:orderId/confirmation-email"), () =>
        HttpResponse.json(
          { error: { code: "INTERNAL_ERROR", message: "Something broke" } },
          { status: 500 },
        ),
      ),
    );
    await openOrder(order.id);

    await user.click(
      within(step("Email sent")).getByRole("button", { name: "View email" }),
    );

    const dialog = screen.getByRole("dialog", { name: "Confirmation email" });
    expect(await within(dialog).findByRole("alert")).toBeVisible();
  });

  it("tells nothing new about an order answered before it was opened", async () => {
    const order = seedOrder();
    answerCharge(order.id);

    await openOrder(order.id);
    await advance(PAYMENT_POLL_INTERVAL_MS * 2);

    expect(step("Paid")).toHaveTextContent("Paid, done");
    expect(notifications().queryByText("Payment received")).toBeNull();
  });

  describe("after a decline", () => {
    it("pays when the customer tries again", async () => {
      const order = seedDeclinedOrder();
      await openOrder(order.id);
      expect(step("Paying")).toHaveTextContent("Declined: Insufficient funds");

      await user.click(retryButton()!);

      await waitFor(() =>
        expect(step("Paying")).toHaveTextContent("Taking payment…"),
      );
      expect(retryButton()).toBeNull();

      await advance(PAYMENT_POLL_INTERVAL_MS * MOCK_CHARGE_READS);

      expect(
        await notifications().findByText("Payment received"),
      ).toBeVisible();
      expect(step("Paid")).toHaveTextContent("Paid, done");
    });

    it("shows the order paid when it already was", async () => {
      const order = seedDeclinedOrder();
      await openOrder(order.id);
      // Paid meanwhile, e.g. from another tab.
      updateMockOrder(order.id, { status: "completed", paymentStatus: "paid" });

      await user.click(retryButton()!);

      expect(
        await notifications().findByText("This order has already been paid"),
      ).toBeVisible();
      await waitFor(() => expect(step("Paid")).toHaveTextContent("Paid, done"));
      expect(retryButton()).toBeNull();
    });

    it("follows the payment another tab started", async () => {
      const order = seedDeclinedOrder();
      await openOrder(order.id);
      retryPayment(order.id);

      await user.click(retryButton()!);

      expect(
        await notifications().findByText(
          "A payment for this order is already under way",
        ),
      ).toBeVisible();
      await waitFor(() =>
        expect(step("Paying")).toHaveTextContent("Taking payment…"),
      );

      await advance(PAYMENT_POLL_INTERVAL_MS * MOCK_CHARGE_READS);

      expect(
        await notifications().findByText("Payment received"),
      ).toBeVisible();
    });

    it("shows the order expired when the backend says so", async () => {
      const order = seedDeclinedOrder();
      await openOrder(order.id);
      updateMockOrder(order.id, {
        status: "abandoned",
        paymentStatus: "expired",
      });

      await user.click(retryButton()!);

      expect(await screen.findByText(/so it has expired/)).toBeVisible();
      expect(step("Paying")).toHaveTextContent("Not paid in time");
      expect(retryButton()).toBeNull();
    });

    it("says to place the order again when it expired by the backend's clock", async () => {
      const order = seedDeclinedOrder();
      server.use(
        http.post(
          apiUrl("/orders/:orderId/payments"),
          () =>
            HttpResponse.json(
              {
                error: {
                  code: "ORDER_EXPIRED",
                  message: "This order has expired; place it again",
                },
              },
              { status: 409 },
            ),
          { once: true },
        ),
      );
      await openOrder(order.id);

      await user.click(retryButton()!);

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "This order has expired, place it again.",
      );
      expect(
        screen.getByRole("link", { name: "Back to the products" }),
      ).toBeVisible();
    });
  });

  describe("the time to pay", () => {
    it("counts down", async () => {
      const order = seedDeclinedOrder();
      await openOrder(order.id);

      expect(screen.getByRole("timer")).toHaveTextContent(
        /^Pay within (10:00|9:5\d)$/,
      );

      await advance(60_000);

      expect(screen.getByRole("timer")).toHaveTextContent(
        /^Pay within (9:00|8:5\d)$/,
      );
    });

    it("shows the order expired once it runs out, without Retry", async () => {
      const order = seedDeclinedOrder();
      const expiresAt = new Date(Date.now() + 5_000).toISOString();
      updateMockOrder(order.id, { expiresAt });
      await openOrder(order.id);
      expect(retryButton()).toBeVisible();

      await advance(5_000);

      expect(retryButton()).toBeNull();
      expect(screen.queryByRole("timer")).toBeNull();
      expect(step("Paying")).toHaveTextContent("Not paid in time");
      expect(screen.getByText(/so it has expired/)).toHaveTextContent(
        `This order wasn't paid by ${formatTime(expiresAt)}, so it has expired.`,
      );
      expect(
        screen.getByRole("link", { name: "Order the products again" }),
      ).toBeVisible();
    });

    it("still waits for a charge under way when it runs out", async () => {
      answerNextCharges({ outcome: "no-answer" });
      const order = seedOrder();
      updateMockOrder(order.id, {
        expiresAt: new Date(Date.now() - 1_000).toISOString(),
      });

      await openOrder(order.id);

      expect(step("Paying")).toHaveTextContent("Taking payment…");
      expect(screen.queryByText(/so it has expired/)).toBeNull();
    });
  });

  it("says when the payment takes longer than usual", async () => {
    answerNextCharges({ outcome: "no-answer" });
    const order = seedOrder();
    await openOrder(order.id);
    expect(screen.queryByText(/Taking longer than usual/)).toBeNull();

    await advance(SLOW_PAYMENT_MS);

    expect(screen.getByText(/Taking longer than usual/)).toBeVisible();
    expect(step("Paying")).toHaveAttribute("aria-current", "step");
  });
});
