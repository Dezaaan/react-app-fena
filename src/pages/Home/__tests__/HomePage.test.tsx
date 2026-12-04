import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LOAD_TIMEOUT, renderApp } from "@/test/utils";

describe("Home page", () => {
  it("welcomes the user inside the main layout", async () => {
    renderApp("/");

    expect(
      await screen.findByRole(
        "heading",
        { name: "Home", level: 1 },
        LOAD_TIMEOUT,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Welcome to Fena.")).toBeInTheDocument();
    expect(screen.getByRole("navigation")).toBeInTheDocument();
  });
});
