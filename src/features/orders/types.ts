import type { ProductCategory } from "@/features/products/types";
import type { Paginated } from "@/shared/api/pagination";
import type { Currency } from "@/shared/utils/formatMoney";

export type Country = "GB" | "IE";

/**
 * The order itself: pending (waiting for payment, until `expiresAt`), then
 * completed (paid) or abandoned (not paid in time). A refund doesn't
 * change it.
 */
export type OrderStatus = "pending" | "completed" | "abandoned";

/**
 * Its money:
 * - pending: no payment asked for yet;
 * - processing: a charge is under way;
 * - paid;
 * - failed: the charge was declined; the customer may pay again;
 * - expired: not paid in time;
 * - refund_pending, refunded: a paid order given back.
 */
export type PaymentStatus =
  | "pending"
  | "processing"
  | "paid"
  | "failed"
  | "expired"
  | "refund_pending"
  | "refunded";

/**
 * One try to charge the order or refund it.
 * - requested: waiting for the payments worker;
 * - processing: the worker is asking the payment provider;
 * - succeeded, failed: the provider's answer;
 * - dead: the provider couldn't be reached on any retry; it is sent again
 *   once it is back.
 */
export type PaymentAttempt = {
  id: string;
  kind: "charge" | "refund";
  status: "requested" | "processing" | "succeeded" | "failed" | "dead";
  amountMinor: number;
  /** Why the provider declined, e.g. "Insufficient funds"; null unless failed. */
  failureReason: string | null;
  createdAt: string;
  /** When the provider answered. */
  completedAt: string | null;
};

/**
 * An email about the order, the confirmation of its payment or of its
 * refund:
 * - pending, sending: on its way;
 * - sent;
 * - dead: every try failed; the backend sends it again later.
 */
export type OrderEmail = {
  status: "pending" | "sending" | "sent" | "dead";
  sentAt: string | null;
};

/** Which of the order's emails: the payment's or the refund's. */
export type OrderEmailKind = "confirmation" | "refund";

/**
 * GET /orders/:id/confirmation-email and /refund-email: the email as the
 * customer received it, read back from the simulated email server.
 */
export type SentEmail = {
  id: string;
  from: string;
  to: string;
  subject: string;
  sentAt: string;
  /** Plain text, lines separated by "\n". */
  text: string;
};

/** Amounts in minor units (pence, cents) of the order's currency. */
type Amounts = {
  subtotalMinor: number;
  /** Taken off by the coupon, before VAT. */
  discountMinor: number;
  vatMinor: number;
  /** subtotal − discount + VAT: what the customer pays. */
  totalMinor: number;
};

export type OrderItem = Amounts & {
  productId: string;
  name: string;
  category: ProductCategory | null;
  unitPriceMinor: number;
  quantity: number;
};

export type AppliedCoupon = {
  code: string;
  /** 10 means 10%. */
  discountPercentage: number;
  /** Null: every product in the order. */
  category: ProductCategory | null;
};

/** POST /orders/customer: who is ordering, and the coupons to choose from. */
export type CheckoutCustomer = {
  email: string;
  deliveryCountry: Country;
  /** What the customer pays in; may differ from the delivery country's. */
  currency: Currency;
  /**
   * All of the customer's coupons, expired or used ones included: pricing
   * the order with one says whether it can be used.
   */
  coupons: AppliedCoupon[];
};

/** POST /orders/quote: an order priced for review, not placed yet. */
export type OrderQuote = Amounts & {
  customer: { email: string; deliveryCountry: Country };
  /** The customer's currency; may differ from the delivery country's. */
  currency: Currency;
  /** The delivery country's standard rate; 20 means 20%. */
  vatRate: number;
  coupon: AppliedCoupon | null;
  items: OrderItem[];
};

/** A placed order, as POST /orders and GET /orders/:id return it. */
export type Order = OrderQuote & {
  id: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  /** ISO date-time when an unpaid order expires. */
  expiresAt: string;
  createdAt: string;
  /** Every try to charge or refund it, oldest first. */
  payments: PaymentAttempt[];
  /** Null until the order is paid. */
  confirmationEmail: OrderEmail | null;
  /** Null until the order is refunded. */
  refundEmail: OrderEmail | null;
  /**
   * ISO date-time until which the customer can ask for a refund; null when
   * they can't (not paid, free, already refunded or too late).
   */
  refundableUntil: string | null;
};

/** What both the quote and placing the order send. */
export type OrderInput = {
  email: string;
  items: { productId: string; quantity: number }[];
  couponCode?: string;
};

/** GET /orders: an order as the list shows it, without its items. */
export type OrderListItem = {
  id: string;
  customer: { email: string };
  currency: Currency;
  couponCode: string | null;
  /** Units of every product together. */
  itemCount: number;
  discountMinor: number;
  totalMinor: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  expiresAt: string;
  createdAt: string;
};

/** What the orders list asks for. Always newest first. */
export type OrdersQuery = {
  /** 1-based. */
  page?: number;
  pageSize?: number;
  /** Part of the customer's email, any case. */
  customer?: string;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
};

/** Pagination by page number, with a total. */
export type PagePagination = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};

export type OrdersPage = Paginated<OrderListItem, PagePagination>;
