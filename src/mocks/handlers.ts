import { delay, http, HttpResponse } from "msw";

import type { LoginCredentials } from "@/features/auth/types";
import type { OrderInput } from "@/features/orders/types";
import { apiUrl } from "@/shared/api/httpClient";
import {
  MOCK_PASSWORD,
  mockProducts,
  mockUser,
  ROLE_PERMISSIONS,
} from "./data";
import {
  findCustomer,
  listOrders,
  placeOrder,
  quoteOrder,
  readEmail,
  requestRefund,
  readOrder,
  retryPayment,
  type MockOrderError,
} from "./orders";
import { queryProducts } from "./productsQuery";
import { mockSession } from "./session";

/** The backend's error body: { error: { code, message, details? } }. */
const apiError = (
  status: number,
  code: string,
  message: string,
  details?: unknown,
) => HttpResponse.json({ error: { code, message, details } }, { status });

const unauthorized = () =>
  apiError(401, "UNAUTHORIZED", "Authentication required");

const orderError = ({ status, code, message, details }: MockOrderError) =>
  apiError(status, code, message, details);

/** GET /products: one page, or the backend's 400 for an invalid query. */
const productsResponse = (request: Request) => {
  const result = queryProducts(mockProducts, new URL(request.url).searchParams);

  if (result.ok) {
    return HttpResponse.json(result.page);
  }

  return apiError(
    400,
    result.code,
    result.message,
    result.code === "VALIDATION_ERROR"
      ? { formErrors: result.formErrors, fieldErrors: result.fieldErrors }
      : undefined,
  );
};

/** The logged-in user, with the mock session's role. */
const currentUser = (email = mockUser.email) => {
  const role = mockSession.getRole();
  return {
    user: { ...mockUser, email, role },
    permissions: ROLE_PERMISSIONS[role],
  };
};

/** Login and refresh: the user, their permissions and a new access token. */
const authResponse = (email = mockUser.email) =>
  HttpResponse.json({
    ...currentUser(email),
    accessToken: mockSession.issueToken(),
    accessTokenExpiresIn: 900,
  });

/**
 * The "happy path" backend used in development and tests. Mirrors the real
 * API: the refresh "cookie" is `mockSession`, and every other route needs
 * `Authorization: Bearer <access token>`.
 */
export const handlers = [
  http.post(apiUrl("/auth/refresh"), () =>
    mockSession.isLoggedIn() ? authResponse() : unauthorized(),
  ),

  http.get(apiUrl("/auth/me"), async ({ request }) => {
    if (!mockSession.isAuthorized(request)) {
      return unauthorized();
    }

    await delay(300);
    return HttpResponse.json(currentUser());
  }),

  // Any email works; the password must be MOCK_PASSWORD ("password").
  http.post(apiUrl("/auth/login"), async ({ request }) => {
    await delay(300);
    const { email, password } = (await request.json()) as LoginCredentials;

    if (!email || !password) {
      return apiError(400, "VALIDATION_ERROR", "Invalid request data", {
        formErrors: [],
        fieldErrors: {
          ...(!email && { email: ["Invalid email address"] }),
          ...(!password && {
            password: ["Too small: expected string to have >=1 characters"],
          }),
        },
      });
    }

    if (password !== MOCK_PASSWORD) {
      return apiError(401, "UNAUTHORIZED", "Invalid email or password");
    }

    mockSession.logIn();
    return authResponse(email);
  }),

  http.post(apiUrl("/auth/logout"), () => {
    mockSession.logOut();
    return new HttpResponse(null, { status: 204 });
  }),

  // Public, like the real catalogue: no access token needed.
  http.get(apiUrl("/products"), async ({ request }) => {
    await delay(100);
    return productsResponse(request);
  }),

  // Orders are public too: customers are identified by their email.
  http.post(apiUrl("/orders/customer"), async ({ request }) => {
    await delay(100);
    const { email } = (await request.json()) as { email: string };
    const result = findCustomer(email);
    return result.ok
      ? HttpResponse.json(result.value)
      : orderError(result.error);
  }),

  http.post(apiUrl("/orders/quote"), async ({ request }) => {
    await delay(100);
    const result = quoteOrder((await request.json()) as OrderInput);
    return result.ok
      ? HttpResponse.json(result.value)
      : orderError(result.error);
  }),

  http.post(apiUrl("/orders"), async ({ request }) => {
    await delay(100);
    const result = placeOrder(
      (await request.json()) as OrderInput,
      request.headers.get("Idempotency-Key"),
    );

    if (!result.ok) return orderError(result.error);

    const { order, created } = result.value;
    return HttpResponse.json(order, {
      status: created ? 201 : 200,
      headers: created ? undefined : { "Idempotent-Replayed": "true" },
    });
  }),

  // The list of every order needs a logged-in user with orders.view.
  http.get(apiUrl("/orders"), async ({ request }) => {
    if (!mockSession.isAuthorized(request)) {
      return unauthorized();
    }
    if (!ROLE_PERMISSIONS[mockSession.getRole()].includes("orders.view")) {
      return apiError(
        403,
        "FORBIDDEN",
        "You do not have permission to do this",
      );
    }

    await delay(100);
    const result = listOrders(new URL(request.url).searchParams);
    return result.ok
      ? HttpResponse.json(result.value)
      : orderError(result.error);
  }),

  http.get(apiUrl("/orders/:orderId"), async ({ params }) => {
    await delay(100);
    const order = readOrder(String(params.orderId));
    return order
      ? HttpResponse.json(order)
      : apiError(404, "ORDER_NOT_FOUND", "Order not found");
  }),

  // 202: the charge is under way; the order's page follows it.
  http.post(apiUrl("/orders/:orderId/payments"), async ({ params }) => {
    await delay(100);
    const result = retryPayment(String(params.orderId));
    return result.ok
      ? HttpResponse.json(result.value, {
          status: 202,
          headers: { Location: `/api/v1/orders/${result.value.id}` },
        })
      : orderError(result.error);
  }),

  // 202: the refund is under way; the order's page follows it.
  http.post(apiUrl("/orders/:orderId/refunds"), async ({ params }) => {
    await delay(100);
    const result = requestRefund(String(params.orderId));
    return result.ok
      ? HttpResponse.json(result.value, {
          status: 202,
          headers: { Location: `/api/v1/orders/${result.value.id}` },
        })
      : orderError(result.error);
  }),

  http.get(
    apiUrl("/orders/:orderId/confirmation-email"),
    async ({ params }) => {
      await delay(100);
      const result = readEmail(String(params.orderId), "confirmation");
      return result.ok
        ? HttpResponse.json(result.value)
        : orderError(result.error);
    },
  ),

  http.get(apiUrl("/orders/:orderId/refund-email"), async ({ params }) => {
    await delay(100);
    const result = readEmail(String(params.orderId), "refund");
    return result.ok
      ? HttpResponse.json(result.value)
      : orderError(result.error);
  }),
];

/**
 * Failure cases, layered on top of `handlers` in a test:
 * `server.use(...scenarios["products-server-error"])`.
 */
export const scenarios = {
  // Start logged out. Ends the mock session once, then the normal handlers
  // take over, so logging in from the form works afterwards.
  "logged-out": [
    http.post(
      apiUrl("/auth/refresh"),
      () => {
        mockSession.logOut();
        return unauthorized();
      },
      { once: true },
    ),
  ],

  // The access token expires before the next request for the user: the
  // app refreshes it once and repeats the request, without the user noticing.
  "expired-token": [
    http.get(
      apiUrl("/auth/me"),
      () => {
        mockSession.expireToken();
        return unauthorized();
      },
      { once: true },
    ),
  ],

  // No response at all, like being offline or the server being down.
  offline: [http.all(apiUrl("/*"), () => HttpResponse.error())],

  // Logged in as a "viewer", the read-only role.
  // Lasts until reset, so logging in again keeps the role.
  viewer: [
    http.post(
      apiUrl("/auth/refresh"),
      () => {
        mockSession.setRole("viewer");
        return authResponse();
      },
      { once: true },
    ),
  ],

  // GET /products (the products page) fails, like any page's data could.
  "products-server-error": [
    http.get(apiUrl("/products"), () =>
      apiError(500, "INTERNAL_SERVER_ERROR", "Database connection lost"),
    ),
  ],

  // Someone else bought the last Oak Dining Tables between the review and
  // Place and Pay.
  "order-out-of-stock": [
    http.post(
      apiUrl("/orders"),
      () =>
        apiError(
          409,
          "INSUFFICIENT_STOCK",
          "Some products don't have enough stock",
          {
            products: [{ productId: "prod_001", available: 1 }],
          },
        ),
      { once: true },
    ),
  ],
};
