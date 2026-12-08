import { AppError } from "@/shared/errors/AppError";
import { apiErrorCode } from "@/shared/errors/apiErrorCode";
import { DEFAULT_USER_MESSAGES } from "@/shared/errors/errorCodes";
import { normalizeError } from "@/shared/errors/normalizeError";

/**
 * Why an order can't be priced or placed, and what it is about: the
 * customer's email, the coupon, the cart's products, or anything else.
 */
export type OrderProblem = {
  field: "email" | "coupon" | "cart" | "general";
  message: string;
};

/** The `details` the backend sent with its error, e.g. which products. */
const backendDetails = (error: unknown): Record<string, unknown> => {
  if (!(error instanceof AppError)) return {};

  const { details } = error;
  const inner =
    typeof details === "object" && details !== null && "details" in details
      ? details.details
      : undefined;

  return typeof inner === "object" && inner !== null
    ? (inner as Record<string, unknown>)
    : {};
};

const ids = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((id): id is string => typeof id === "string")
    : [];

/** "Desk Lamp", "Desk Lamp and Wall Clock", "Desk Lamp, Sofa and Wall Clock". */
const listNames = (names: string[]) =>
  names.length <= 1
    ? (names[0] ?? "Some products")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/**
 * What to tell the user about a failed quote or order. `nameOf` turns the
 * product ids the backend names into the names the user sees in the cart.
 */
export const orderProblem = (
  error: unknown,
  nameOf: (productId: string) => string,
): OrderProblem => {
  const details = backendDetails(error);
  const names = (key: string) => ids(details[key]).map(nameOf);
  const isOrAre = (count: number) => (count === 1 ? "isn't" : "aren't");

  switch (apiErrorCode(error)) {
    case "CUSTOMER_NOT_FOUND":
      return {
        field: "email",
        message:
          "No customer has this email address. Check it for typos; orders can only be placed by existing customers.",
      };

    case "COUPON_NOT_FOUND":
      return {
        field: "coupon",
        message: "This customer has no coupon with this code.",
      };

    case "COUPON_EXPIRED":
      return { field: "coupon", message: "This coupon has expired." };

    case "COUPON_ALREADY_USED":
      return {
        field: "coupon",
        message: "This coupon has already been used on another order.",
      };

    case "COUPON_NOT_APPLICABLE": {
      const category = details.category;
      return {
        field: "coupon",
        message:
          typeof category === "string"
            ? `This coupon is only for ${category}, and the cart has none.`
            : "This coupon doesn't apply to any product in the cart.",
      };
    }

    case "PRODUCT_NOT_SOLD_IN_CURRENCY": {
      const notSold = names("productIds");
      const currency =
        typeof details.currency === "string" ? details.currency : "it";
      return {
        field: "cart",
        message: `${listNames(notSold)} ${isOrAre(notSold.length)} sold in ${currency}, the customer's currency. Remove ${notSold.length === 1 ? "it" : "them"} from the cart to continue.`,
      };
    }

    case "INSUFFICIENT_STOCK": {
      const short = Array.isArray(details.products)
        ? (details.products as { productId?: unknown; available?: unknown }[])
        : [];
      const described = short.map(({ productId, available }) => {
        const name = typeof productId === "string" ? nameOf(productId) : "";
        return typeof available === "number"
          ? `${name} (${available} left)`
          : name;
      });
      return {
        field: "cart",
        message: `Not enough stock: ${listNames(described)}. Lower the quantity in the cart to continue.`,
      };
    }

    case "PRODUCT_NOT_FOUND": {
      const gone = names("productIds");
      return {
        field: "cart",
        message: `${listNames(gone)} ${gone.length === 1 ? "is" : "are"} no longer sold. Remove ${gone.length === 1 ? "it" : "them"} from the cart to continue.`,
      };
    }

    default: {
      const appError = normalizeError(error);
      return {
        field: "general",
        message: appError.userMessage ?? DEFAULT_USER_MESSAGES[appError.code],
      };
    }
  }
};
