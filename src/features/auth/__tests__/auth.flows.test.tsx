import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { MOCK_PASSWORD } from "@/mocks/data";
import { scenarios } from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { mockSession } from "@/mocks/session";
import { apiUrl } from "@/shared/api/httpClient";
import { LOAD_TIMEOUT, renderApp } from "@/test/utils";

// End-to-end auth flows on the real route tree; only the network is mocked.

const findPageHeading = (name: string) =>
  screen.findByRole("heading", { name, level: 1 }, LOAD_TIMEOUT);

const logIn = async (password = MOCK_PASSWORD) => {
  await userEvent.type(
    await screen.findByLabelText("Email", {}, LOAD_TIMEOUT),
    "user@example.com",
  );
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Log in" }));
};

describe("login", () => {
  it("returns to the page the user originally asked for", async () => {
    mockSession.logOut();

    const router = renderApp("/about");
    await findPageHeading("Login");
    await logIn();

    expect(await findPageHeading("About")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/about");
  });

  it("shows an error for a wrong password and stays on the form", async () => {
    mockSession.logOut();

    const router = renderApp("/login");
    await logIn("wrong");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password.",
    );
    expect(router.state.location.pathname).toBe("/login");
  });

  it("asks for both fields before calling the server", async () => {
    mockSession.logOut();
    let loginRequested = false;
    server.events.on("request:start", ({ request }) => {
      if (request.url === apiUrl("/auth/login")) loginRequested = true;
    });

    renderApp("/login");
    await screen.findByLabelText("Email", {}, LOAD_TIMEOUT);
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Enter your email and password.",
    );
    expect(loginRequested).toBe(false);
    server.events.removeAllListeners();
  });

  it("ignores redirects to other sites", async () => {
    mockSession.logOut();

    const router = renderApp("/login?redirectTo=https://evil.example");
    await logIn();

    expect(await findPageHeading("Home")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
  });

  it("skips the form when already logged in", async () => {

    const router = renderApp("/login?redirectTo=%2Fabout");

    expect(await findPageHeading("About")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/about");
  });
});

describe("logout", () => {
  it("ends the session and shows the login page", async () => {
    const router = renderApp("/about");
    await findPageHeading("About");

    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(await findPageHeading("Login")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
    expect(mockSession.isLoggedIn()).toBe(false);
  });

  it("doesn't ask the server again whether we're logged in", async () => {
    renderApp("/about");
    await findPageHeading("About");
    let refreshed = false;
    server.events.on("request:start", ({ request }) => {
      if (request.url === apiUrl("/auth/refresh")) refreshed = true;
    });

    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    await userEvent.click(screen.getByRole("button", { name: "Log out" }));
    await findPageHeading("Login");

    expect(refreshed).toBe(false);
    server.events.removeAllListeners();
  });
});

// Links and routes a user lacks permission for are tested with their own
// routes in buildRoutes.test.tsx and navigationItems.test.ts: no route in
// the app needs a permission yet.
describe("roles", () => {
  it("shows a viewer their role", async () => {
    server.use(...scenarios.viewer);

    renderApp("/profile");

    expect(await findPageHeading("Profile")).toBeInTheDocument();
    expect(await screen.findByText("Viewer")).toBeInTheDocument();
  });

  it("shows a message, without logging out, when the API refuses", async () => {
    // E.g. the user's role changed while they were logged in.
    server.use(...scenarios["me-forbidden"]);

    const router = renderApp("/profile");

    expect(
      await screen.findByRole("alert", {}, LOAD_TIMEOUT),
    ).toHaveTextContent("You don't have permission to access this page.");
    expect(router.state.location.pathname).toBe("/profile");
    expect(mockSession.isLoggedIn()).toBe(true);
  });
});

describe("expired access token", () => {
  it("refreshes it and repeats the request without the user noticing", async () => {
    server.use(...scenarios["expired-token"]);

    renderApp("/profile");

    expect(await findPageHeading("Profile")).toBeInTheDocument();
    expect(await screen.findByText("user@example.com")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    // The retry itself, and a rate-limited refresh, are tested in
    // session.test.ts.
  });

  it("goes to the login page when the session has ended", async () => {
    server.use(
      http.get(
        apiUrl("/auth/me"),
        () => {
          // The token expired, and so did the session behind it.
          mockSession.logOut();
          return HttpResponse.json(
            { error: { code: "UNAUTHORIZED", message: "Token expired" } },
            { status: 401 },
          );
        },
        { once: true },
      ),
    );

    const router = renderApp("/profile");

    expect(await findPageHeading("Login")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?redirectTo=%2Fprofile");
  });
});
