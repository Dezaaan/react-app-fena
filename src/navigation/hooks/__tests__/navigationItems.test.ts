import { describe, expect, it } from "vitest";

import type { RouteConfig } from "@/app/router/types";
import { navigationItems } from "@/navigation/hooks/navigationItems";

const nav = (
  label: string,
  order: number,
  placement: "nav" | "menu" = "nav",
) => ({
  label,
  order,
  placement,
  visible: true,
});

const routes: RouteConfig[] = [
  {
    path: "/",
    layout: "application",
    meta: { title: "Home", navigation: nav("Home", 1) },
  },
  {
    path: "/settings",
    layout: "application",
    meta: { title: "Settings", navigation: nav("Settings", 3, "menu") },
    children: [
      {
        path: "profile",
        meta: { title: "Profile", navigation: nav("Profile", 2, "menu") },
      },
      {
        path: "users",
        meta: {
          title: "Users",
          navigation: nav("Users", 4, "menu"),
        },
      },
    ],
  },
  {
    path: "/admin",
    layout: "application",
    meta: { title: "Admin" },
    children: [
      { path: "logs", meta: { title: "Logs", navigation: nav("Logs", 5) } },
    ],
  },
  { path: "*", layout: "standalone", meta: { title: "Page Not Found" } },
];

const items = (placement: "nav" | "menu") =>
  navigationItems(routes, placement).map(
    ({ path, meta }) => `${meta.navigation?.label} ${path}`,
  );

describe("navigationItems", () => {
  it("includes child routes with their full path, sorted by order", () => {
    expect(items("menu")).toEqual([
      "Profile /settings/profile",
      "Settings /settings",
      "Users /settings/users",
    ]);
  });

  it("includes children of a route without navigation of its own", () => {
    expect(items("nav")).toEqual(["Home /", "Logs /admin/logs"]);
  });
});
