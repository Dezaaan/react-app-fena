import { describe, expect, it } from "vitest";

import { canAccess } from "@/features/auth/access";

describe("canAccess", () => {
  it("allows any logged-in user when there's no requirement", () => {
    expect(canAccess([])).toBe(true);
  });

  it("requires the named permission", () => {
    const access = { type: "permission", permission: "users.view" } as const;

    expect(canAccess(["users.view"], access)).toBe(true);
    expect(canAccess(["users.edit"], access)).toBe(false);
    expect(canAccess([], access)).toBe(false);
  });
});
