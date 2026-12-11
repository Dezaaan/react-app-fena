import type { ProductCategory } from "@/features/products/types";
import type {
  CheckoutCustomer,
  Country,
  Order,
  OrderInput,
  OrderItem,
  OrderEmail,
  OrderEmailKind,
  OrderListItem,
  OrderQuote,
  OrdersPage,
  OrderStatus,
  PaymentAttempt,
  PaymentStatus,
  SentEmail,
} from "@/features/orders/types";
import type { Currency } from "@/shared/utils/formatMoney";
import { mockProducts } from "./data";

/**
 * The backend's customers and coupons (its seed data), for the orders
 * endpoints. Only what pricing needs.
 */
type MockCoupon = {
  code: string;
  expired: boolean;
  discountPercentage: number;
  category: ProductCategory | null;
};

type MockCustomer = {
  id: string;
  email: string;
  deliveryCountry: Country;
  orderCurrency: Currency;
  coupons: MockCoupon[];
};

export const mockCustomers: MockCustomer[] = [
  {
    id: "cust_001",
    email: "oliver.bennett@example.com",
    deliveryCountry: "GB",
    orderCurrency: "GBP",
    coupons: [
      {
        code: "WELCOME10",
        expired: false,
        discountPercentage: 10,
        category: null,
      },
      {
        code: "FURNITURE15",
        expired: false,
        discountPercentage: 15,
        category: "furniture",
      },
      {
        code: "SUMMER20",
        expired: true,
        discountPercentage: 20,
        category: null,
      },
    ],
  },
  {
    id: "cust_002",
    email: "aoife.murphy@example.com",
    deliveryCountry: "IE",
    orderCurrency: "EUR",
    coupons: [
      {
        code: "WELCOME10",
        expired: false,
        discountPercentage: 10,
        category: null,
      },
      {
        code: "TECH25",
        expired: false,
        discountPercentage: 25,
        category: "electronics",
      },
    ],
  },
  {
    // Delivers to Ireland (Irish VAT) but pays in pounds.
    id: "cust_004",
    email: "sean.obrien@example.com",
    deliveryCountry: "IE",
    orderCurrency: "GBP",
    coupons: [
      { code: "LOYAL5", expired: false, discountPercentage: 5, category: null },
    ],
  },
];

const VAT_RATES: Record<Country, number> = { GB: 20, IE: 23 };

/** Like the backend: `percent` of `amount`, half a minor unit rounded up. */
const percentOf = (amountMinor: number, percent: number) =>
  Math.floor((amountMinor * percent * 100 + 5_000) / 10_000);

export type MockOrderError = {
  status: number;
  code: string;
  message: string;
  details?: unknown;
};

type Result<T> = { ok: true; value: T } | { ok: false; error: MockOrderError };

const fail = (
  status: number,
  code: string,
  message: string,
  details?: unknown,
): { ok: false; error: MockOrderError } => ({
  ok: false,
  error: { status, code, message, details },
});

/** Placed orders, the coupons they used, and the idempotency keys seen. */
const orders = new Map<string, Order>();
const usedCoupons = new Set<string>();
const ordersByKey = new Map<string, string>();

/** How the mock payment provider answers a charge. */
export type MockChargeAnswer =
  | { outcome: "paid" }
  | { outcome: "declined"; reason: string }
  /** The provider can't be reached: the payment stays processing. */
  | { outcome: "no-answer" };

/**
 * How many reads of the order (GET /orders/:id) a charge stays processing
 * for: the order page asks a couple of times before it has an answer.
 */
export const MOCK_CHARGE_READS = 2;

/** A charge waiting for its answer, by order id. */
const pendingCharges = new Map<
  string,
  { attemptId: string; answer: MockChargeAnswer; readsLeft: number }
>();
/** Answers for the next charges, in order; any charge after them is paid. */
const queuedAnswers: MockChargeAnswer[] = [];

/**
 * For tests: how the next charges are answered, e.g.
 * `answerNextCharges({ outcome: "declined", reason: "Card expired" })`.
 */
export const answerNextCharges = (...answers: MockChargeAnswer[]) => {
  queuedAnswers.push(...answers);
};

/** How a confirmation email ends: sent, or dead after every try failed. */
export type MockEmailAnswer = "sent" | "dead";

/**
 * How many reads of the order a confirmation email stays pending for,
 * once the order is paid.
 */
export const MOCK_EMAIL_READS = 1;

/** Emails on their way, by `emailKey`. */
const pendingEmails = new Map<
  string,
  { answer: MockEmailAnswer; readsLeft: number }
>();
/** Answers for the next emails, in order; any email after them is sent. */
const queuedEmailAnswers: MockEmailAnswer[] = [];

/** For tests: how the next confirmation emails end, e.g. `"dead"`. */
export const answerNextEmails = (...answers: MockEmailAnswer[]) => {
  queuedEmailAnswers.push(...answers);
};

/** Emails on their way, by order id and kind. */
const emailKey = (orderId: string, kind: OrderEmailKind) =>
  `${orderId}:${kind}`;

/** Saves a paid or refunded order's email, as the backend does. */
const askForEmail = (order: Order, kind: OrderEmailKind = "confirmation") => {
  pendingEmails.set(emailKey(order.id, kind), {
    answer: queuedEmailAnswers.shift() ?? "sent",
    readsLeft: MOCK_EMAIL_READS,
  });

  const pending = { status: "pending", sentAt: null } as const;
  return kind === "confirmation"
    ? { ...order, confirmationEmail: pending }
    : { ...order, refundEmail: pending };
};

/** Like the backend's REFUND_WINDOW_DAYS. */
export const MOCK_REFUND_WINDOW_MS = 14 * 24 * 60 * 60_000;

/**
 * How many reads of the order a refund stays refund_pending for, like a
 * charge.
 */
export const MOCK_REFUND_READS = 2;

/** A refund waiting for the provider, by order id: its attempt's id. */
const pendingRefunds = new Map<
  string,
  { attemptId: string; readsLeft: number }
>();

let nextAttemptNumber = 0;

/** Asks for a charge of the order's total, like the payments worker. */
const startCharge = (order: Order, now: Date): Order => {
  nextAttemptNumber += 1;
  const attempt: PaymentAttempt = {
    id: `00000000-0000-4000-9000-${String(nextAttemptNumber).padStart(12, "0")}`,
    kind: "charge",
    status: "processing",
    amountMinor: order.totalMinor,
    failureReason: null,
    createdAt: now.toISOString(),
    completedAt: null,
  };

  pendingCharges.set(order.id, {
    attemptId: attempt.id,
    answer: queuedAnswers.shift() ?? { outcome: "paid" },
    readsLeft: MOCK_CHARGE_READS,
  });

  return {
    ...order,
    paymentStatus: "processing",
    payments: [...order.payments, attempt],
  };
};

/** The provider's answer saved: the attempt, and the order with it. */
const answerCharge = (
  order: Order,
  attemptId: string,
  answer: { outcome: "paid" } | { outcome: "declined"; reason: string },
): Order => {
  const completedAt = new Date().toISOString();
  const payments = order.payments.map((attempt): PaymentAttempt =>
    attempt.id !== attemptId
      ? attempt
      : answer.outcome === "paid"
        ? { ...attempt, status: "succeeded", completedAt }
        : {
            ...attempt,
            status: "failed",
            failureReason: answer.reason,
            completedAt,
          },
  );

  return answer.outcome === "paid"
    ? askForEmail({
        ...order,
        status: "completed",
        paymentStatus: "paid",
        payments,
        refundableUntil: new Date(
          Date.parse(completedAt) + MOCK_REFUND_WINDOW_MS,
        ).toISOString(),
      })
    : { ...order, paymentStatus: "failed", payments };
};

const couponKey = (customerId: string, code: string) => `${customerId}:${code}`;

/** POST /orders/customer: the customer and their coupons, sorted by code. */
export const findCustomer = (email: string): Result<CheckoutCustomer> => {
  const normalized = email.trim().toLowerCase();
  const customer = mockCustomers.find(
    (candidate) => candidate.email === normalized,
  );

  if (!customer) {
    return fail(
      404,
      "CUSTOMER_NOT_FOUND",
      "No customer has this email address",
    );
  }

  return {
    ok: true,
    value: {
      email: customer.email,
      deliveryCountry: customer.deliveryCountry,
      currency: customer.orderCurrency,
      coupons: customer.coupons
        .map(({ code, discountPercentage, category }) => ({
          code,
          discountPercentage,
          category,
        }))
        .sort((a, b) => a.code.localeCompare(b.code)),
    },
  };
};

/**
 * POST /orders/quote: the backend's checks and prices, in the same order
 * (customer, products, currency, stock, coupon).
 */
export const quoteOrder = (input: OrderInput): Result<OrderQuote> => {
  const email = input.email.trim().toLowerCase();
  const customer = mockCustomers.find((candidate) => candidate.email === email);

  if (!customer) {
    return fail(
      404,
      "CUSTOMER_NOT_FOUND",
      "No customer has this email address",
    );
  }

  const currency = customer.orderCurrency;
  const lines = input.items.map((item) => ({
    item,
    product: mockProducts.find((product) => product.id === item.productId),
  }));

  const missing = lines.filter(({ product }) => !product);
  if (missing.length > 0) {
    return fail(422, "PRODUCT_NOT_FOUND", "Some products no longer exist", {
      productIds: missing.map(({ item }) => item.productId),
    });
  }

  const found = lines.map(({ item, product }) => ({ item, product: product! }));
  const priceOf = ({ priceList }: (typeof found)[number]["product"]) =>
    currency === "GBP" ? priceList.gbpMinor : priceList.eurMinor;

  const notSold = found.filter(({ product }) => priceOf(product) === undefined);
  if (notSold.length > 0) {
    return fail(
      422,
      "PRODUCT_NOT_SOLD_IN_CURRENCY",
      `Some products aren't sold in ${currency}, the customer's currency`,
      { productIds: notSold.map(({ product }) => product.id), currency },
    );
  }

  const short = found.filter(
    ({ item, product }) =>
      !product.allowSellingWhenOutOfStock && product.inStock < item.quantity,
  );
  if (short.length > 0) {
    return fail(
      409,
      "INSUFFICIENT_STOCK",
      "Some products don't have enough stock",
      {
        products: short.map(({ product }) => ({
          productId: product.id,
          available: Math.max(product.inStock, 0),
        })),
      },
    );
  }

  let coupon: MockCoupon | null = null;

  if (input.couponCode) {
    const code = input.couponCode.trim().toUpperCase();
    coupon =
      customer.coupons.find((candidate) => candidate.code === code) ?? null;

    if (!coupon) {
      return fail(
        422,
        "COUPON_NOT_FOUND",
        "This customer has no coupon with this code",
      );
    }
    if (coupon.expired) {
      return fail(422, "COUPON_EXPIRED", "This coupon has expired");
    }
    if (usedCoupons.has(couponKey(customer.id, coupon.code))) {
      return fail(
        409,
        "COUPON_ALREADY_USED",
        "This coupon has already been used",
      );
    }
    const { category } = coupon;
    if (
      category &&
      !found.some(({ product }) => product.category === category)
    ) {
      return fail(
        422,
        "COUPON_NOT_APPLICABLE",
        `This coupon is for ${category} only, and the order has no ${category}`,
        { category },
      );
    }
  }

  const vatRate = VAT_RATES[customer.deliveryCountry];

  const items: OrderItem[] = found.map(({ item, product }) => {
    const unitPriceMinor = priceOf(product)!;
    const subtotalMinor = unitPriceMinor * item.quantity;
    const discountMinor =
      coupon &&
      (coupon.category === null || coupon.category === product.category)
        ? percentOf(subtotalMinor, coupon.discountPercentage)
        : 0;
    const vatMinor = percentOf(subtotalMinor - discountMinor, vatRate);

    return {
      productId: product.id,
      name: product.name,
      category: product.category,
      unitPriceMinor,
      quantity: item.quantity,
      subtotalMinor,
      discountMinor,
      vatMinor,
      totalMinor: subtotalMinor - discountMinor + vatMinor,
    };
  });

  const sum = (
    key: "subtotalMinor" | "discountMinor" | "vatMinor" | "totalMinor",
  ) => items.reduce((total, item) => total + item[key], 0);

  return {
    ok: true,
    value: {
      customer: {
        email: customer.email,
        deliveryCountry: customer.deliveryCountry,
      },
      currency,
      vatRate,
      coupon: coupon && {
        code: coupon.code,
        discountPercentage: coupon.discountPercentage,
        category: coupon.category,
      },
      items,
      subtotalMinor: sum("subtotalMinor"),
      discountMinor: sum("discountMinor"),
      vatMinor: sum("vatMinor"),
      totalMinor: sum("totalMinor"),
    },
  };
};

let nextOrderNumber = 0;

/**
 * POST /orders: places the quoted order, uses up its coupon and asks for
 * its payment. A known idempotency key returns its earlier order
 * (`created: false`). Stock is not taken, so the mock catalogue stays the
 * same for every test.
 */
export const placeOrder = (
  input: OrderInput,
  idempotencyKey: string | null,
): Result<{ order: Order; created: boolean }> => {
  const earlierId = idempotencyKey && ordersByKey.get(idempotencyKey);
  if (earlierId) {
    return {
      ok: true,
      value: { order: orders.get(earlierId)!, created: false },
    };
  }

  const quote = quoteOrder(input);
  if (!quote.ok) return quote;

  nextOrderNumber += 1;
  const createdAt = new Date();
  const placed: Order = {
    ...quote.value,
    id: `00000000-0000-4000-8000-${String(nextOrderNumber).padStart(12, "0")}`,
    status: "pending",
    paymentStatus: "pending",
    createdAt: createdAt.toISOString(),
    expiresAt: new Date(createdAt.getTime() + 10 * 60_000).toISOString(),
    payments: [],
    confirmationEmail: null,
    refundEmail: null,
    refundableUntil: null,
  };
  // A coupon may take off the whole price: then there is nothing to charge.
  const order: Order =
    placed.totalMinor === 0
      ? askForEmail({ ...placed, status: "completed", paymentStatus: "paid" })
      : startCharge(placed, createdAt);

  orders.set(order.id, order);
  if (idempotencyKey) ordersByKey.set(idempotencyKey, order.id);

  if (order.coupon) {
    const customer = mockCustomers.find(
      (candidate) => candidate.email === order.customer.email,
    )!;
    usedCoupons.add(couponKey(customer.id, order.coupon.code));
  }

  return { ok: true, value: { order, created: true } };
};

/** A processing charge one read closer to its answer. */
const followCharge = (order: Order): Order => {
  const charge = pendingCharges.get(order.id);

  if (
    !charge ||
    order.paymentStatus !== "processing" ||
    charge.answer.outcome === "no-answer"
  ) {
    return order;
  }

  charge.readsLeft -= 1;
  if (charge.readsLeft > 0) return order;

  pendingCharges.delete(order.id);
  return answerCharge(order, charge.attemptId, charge.answer);
};

/** One of the order's emails on its way, one read closer to its end. */
const followEmail = (order: Order, kind: OrderEmailKind): Order => {
  const key = emailKey(order.id, kind);
  const email = pendingEmails.get(key);

  if (!email) return order;

  email.readsLeft -= 1;
  if (email.readsLeft > 0) return order;

  pendingEmails.delete(key);
  const ended: OrderEmail =
    email.answer === "sent"
      ? { status: "sent", sentAt: new Date().toISOString() }
      : { status: "dead", sentAt: null };

  return kind === "confirmation"
    ? { ...order, confirmationEmail: ended }
    : { ...order, refundEmail: ended };
};

/** A refund one read closer to being done; then its email is asked for. */
const followRefund = (order: Order): Order => {
  const refund = pendingRefunds.get(order.id);

  if (!refund || order.paymentStatus !== "refund_pending") return order;

  refund.readsLeft -= 1;
  if (refund.readsLeft > 0) return order;

  pendingRefunds.delete(order.id);
  const completedAt = new Date().toISOString();

  return askForEmail(
    {
      ...order,
      paymentStatus: "refunded",
      payments: order.payments.map((attempt) =>
        attempt.id === refund.attemptId
          ? { ...attempt, status: "succeeded", completedAt }
          : attempt,
      ),
    },
    "refund",
  );
};

/**
 * GET /orders/:id. Each read brings a processing charge or a refund
 * closer to its answer, and then the order's email closer to being sent,
 * as time passing does for the real workers. Emails are followed first,
 * so each shows as pending for at least one read once asked for.
 */
export const readOrder = (orderId: string) => {
  const order = orders.get(orderId);
  if (!order) return null;

  const read = followRefund(
    followCharge(followEmail(followEmail(order, "confirmation"), "refund")),
  );
  orders.set(orderId, read);
  return read;
};

const COUNTRY_NAMES: Record<Country, string> = {
  GB: "United Kingdom",
  IE: "Ireland",
};

/** Formats minor units of the order's currency, like the backend's emails. */
const moneyOf = (order: Order) => (minor: number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: order.currency,
  }).format(minor / 100);

/** The backend's confirmation email for a paid order, line for line. */
const confirmationText = (order: Order) => {
  const money = moneyOf(order);
  const { coupon } = order;

  return [
    "Hello,",
    "",
    `Thank you for your order. We have received your payment of ${money(order.totalMinor)}.`,
    "",
    `Order #${order.id.slice(-8).toUpperCase()}`,
    `Delivery country: ${COUNTRY_NAMES[order.customer.deliveryCountry]}`,
    "",
    "Items (prices exclude VAT)",
    ...order.items.map(
      (item) =>
        `- ${item.name}: ${item.quantity} × ${money(item.unitPriceMinor)} = ${money(item.subtotalMinor)}`,
    ),
    "",
    `Subtotal: ${money(order.subtotalMinor)}`,
    ...(coupon && order.discountMinor > 0
      ? [
          `Discount (${coupon.code}, ${coupon.discountPercentage}% off): -${money(order.discountMinor)}`,
        ]
      : []),
    `VAT (${order.vatRate}%): ${money(order.vatMinor)}`,
    `Total paid: ${money(order.totalMinor)}`,
    "",
    "Thank you for shopping with us.",
  ].join("\n");
};

/** The backend's refund email, line for line. */
const refundText = (order: Order) => {
  const amount = moneyOf(order)(order.totalMinor);
  const number = `#${order.id.slice(-8).toUpperCase()}`;

  return [
    "Hello,",
    "",
    `We have refunded ${amount} for your order ${number}. Depending on your bank, it may take 5 to 10 working days to reach your account.`,
    "",
    `Order ${number}`,
    `Amount refunded: ${amount}`,
    "",
    "Thank you for shopping with us.",
  ].join("\n");
};

/**
 * GET /orders/:id/confirmation-email and /refund-email: the email as the
 * simulated server received it. 404 EMAIL_NOT_SENT until it has gone out.
 */
export const readEmail = (
  orderId: string,
  kind: OrderEmailKind,
): Result<SentEmail> => {
  const order = orders.get(orderId);

  if (!order) return fail(404, "ORDER_NOT_FOUND", "Order not found");

  const email =
    kind === "confirmation" ? order.confirmationEmail : order.refundEmail;
  if (email?.status !== "sent" || !email.sentAt) {
    return fail(
      404,
      "EMAIL_NOT_SENT",
      `This order's ${kind} email hasn't been sent yet`,
    );
  }

  const number = `#${order.id.slice(-8).toUpperCase()}`;

  return {
    ok: true,
    value: {
      id: `email-${kind}-${order.id}`,
      from: "orders@example.com",
      to: order.customer.email,
      subject:
        kind === "confirmation"
          ? `Order ${number} confirmed`
          : `Order ${number} refunded`,
      sentAt: email.sentAt,
      text:
        kind === "confirmation" ? confirmationText(order) : refundText(order),
    },
  };
};

/**
 * POST /orders/:id/refunds: asks for the whole order's money back, within
 * the refund window. 409 when it can't be refunded.
 */
export const requestRefund = (orderId: string): Result<Order> => {
  const order = orders.get(orderId);

  if (!order) return fail(404, "ORDER_NOT_FOUND", "Order not found");
  if (order.paymentStatus === "refund_pending") {
    return fail(
      409,
      "REFUND_IN_PROGRESS",
      "A refund for this order is already in progress",
    );
  }
  if (order.paymentStatus === "refunded") {
    return fail(
      409,
      "ORDER_ALREADY_REFUNDED",
      "This order has already been refunded",
    );
  }
  if (order.paymentStatus !== "paid") {
    return fail(409, "ORDER_NOT_PAID", "This order hasn't been paid");
  }
  if (order.totalMinor === 0) {
    return fail(409, "NOTHING_TO_REFUND", "Nothing was charged for this order");
  }
  if (!order.refundableUntil || new Date(order.refundableUntil) <= new Date()) {
    return fail(
      409,
      "REFUND_WINDOW_CLOSED",
      "The time to ask for a refund has passed",
      { refundableUntil: order.refundableUntil },
    );
  }

  nextAttemptNumber += 1;
  const attempt: PaymentAttempt = {
    id: `00000000-0000-4000-9000-${String(nextAttemptNumber).padStart(12, "0")}`,
    kind: "refund",
    status: "processing",
    amountMinor: order.totalMinor,
    failureReason: null,
    createdAt: new Date().toISOString(),
    completedAt: null,
  };
  pendingRefunds.set(order.id, {
    attemptId: attempt.id,
    readsLeft: MOCK_REFUND_READS,
  });

  const refunding: Order = {
    ...order,
    paymentStatus: "refund_pending",
    payments: [...order.payments, attempt],
    refundableUntil: null,
  };
  orders.set(orderId, refunding);
  return { ok: true, value: refunding };
};

/**
 * POST /orders/:id/payments: charges a declined order again, while it
 * still waits for payment. 409 when there is nothing to pay.
 */
export const retryPayment = (orderId: string): Result<Order> => {
  const order = orders.get(orderId);

  if (!order) return fail(404, "ORDER_NOT_FOUND", "Order not found");
  if (order.status === "completed") {
    return fail(409, "ORDER_ALREADY_PAID", "This order has already been paid");
  }
  if (order.status === "abandoned" || new Date(order.expiresAt) <= new Date()) {
    return fail(409, "ORDER_EXPIRED", "This order has expired; place it again");
  }
  if (order.paymentStatus === "processing") {
    return fail(
      409,
      "PAYMENT_IN_PROGRESS",
      "A payment for this order is already in progress",
    );
  }

  const retried = startCharge(order, new Date());
  orders.set(orderId, retried);
  return { ok: true, value: retried };
};

/**
 * Forgets every order, used coupon, charge and email; called after each
 * test.
 */
export const resetMockOrders = () => {
  orders.clear();
  usedCoupons.clear();
  ordersByKey.clear();
  pendingCharges.clear();
  queuedAnswers.length = 0;
  pendingEmails.clear();
  queuedEmailAnswers.length = 0;
  pendingRefunds.clear();
  nextOrderNumber = 0;
  nextAttemptNumber = 0;
};

const ORDER_STATUSES: readonly string[] = [
  "pending",
  "completed",
  "abandoned",
] satisfies OrderStatus[];

const PAYMENT_STATUSES: readonly string[] = [
  "pending",
  "processing",
  "paid",
  "failed",
  "expired",
  "refund_pending",
  "refunded",
] satisfies PaymentStatus[];

const toListItem = (order: Order): OrderListItem => ({
  id: order.id,
  customer: { email: order.customer.email },
  currency: order.currency,
  couponCode: order.coupon?.code ?? null,
  itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
  discountMinor: order.discountMinor,
  totalMinor: order.totalMinor,
  status: order.status,
  paymentStatus: order.paymentStatus,
  expiresAt: order.expiresAt,
  createdAt: order.createdAt,
});

/**
 * GET /orders: newest first (ids grow with each order, so they break
 * ties), filtered by part of the email, by status and by payment status.
 */
export const listOrders = (params: URLSearchParams): Result<OrdersPage> => {
  const page = Number(params.get("page") ?? 1);
  const pageSize = Number(params.get("pageSize") ?? 20);
  const customer = params.get("customer")?.trim().toLowerCase();
  const status = params.get("status");
  const paymentStatus = params.get("paymentStatus");

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100 ||
    (status !== null && !ORDER_STATUSES.includes(status)) ||
    (paymentStatus !== null && !PAYMENT_STATUSES.includes(paymentStatus))
  ) {
    return fail(400, "VALIDATION_ERROR", "Invalid request data");
  }

  const matching = [...orders.values()]
    .filter(
      (order) =>
        (!customer || order.customer.email.includes(customer)) &&
        (!status || order.status === status) &&
        (!paymentStatus || order.paymentStatus === paymentStatus),
    )
    .sort(
      (a, b) =>
        b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
    );

  return {
    ok: true,
    value: {
      items: matching
        .slice((page - 1) * pageSize, page * pageSize)
        .map(toListItem),
      pagination: {
        page,
        pageSize,
        totalItems: matching.length,
        totalPages: Math.ceil(matching.length / pageSize),
      },
    },
  };
};

/**
 * For tests: changes a placed order, e.g. its statuses, when it was placed
 * or when it expires.
 */
export const updateMockOrder = (
  orderId: string,
  changes: Partial<
    Pick<
      Order,
      | "status"
      | "paymentStatus"
      | "createdAt"
      | "expiresAt"
      | "payments"
      | "confirmationEmail"
      | "refundEmail"
      | "refundableUntil"
    >
  >,
) => {
  const order = orders.get(orderId);
  if (!order) throw new Error(`No mock order ${orderId}`);
  orders.set(orderId, { ...order, ...changes });
};
