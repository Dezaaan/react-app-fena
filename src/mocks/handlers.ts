import { delay, http, HttpResponse } from "msw";

import type { LoginCredentials } from "@/features/auth/types";
import { apiUrl } from "@/shared/api/httpClient";
import {
  MOCK_PASSWORD,
  mockProducts,
  mockUser,
  ROLE_PERMISSIONS,
} from "./data";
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

/** GET /products: one page, or the backend's 400 for an invalid query. */
const productsResponse = (request: Request) => {
  const result = queryProducts(
    mockProducts,
    new URL(request.url).searchParams,
  );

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

];

/**
 * Failure cases, layered on top of `handlers` in a test:
 * `server.use(...scenarios["me-server-error"])`.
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

  // GET /auth/me (the profile page) fails, like any page's data could.
  "me-server-error": [
    http.get(apiUrl("/auth/me"), () =>
      apiError(500, "INTERNAL_SERVER_ERROR", "Database connection lost"),
    ),
  ],

  "me-forbidden": [
    http.get(apiUrl("/auth/me"), () =>
      apiError(403, "FORBIDDEN", "You do not have permission to do this"),
    ),
  ],
};
