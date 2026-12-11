import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { NavigationItem } from "@/navigation/components/NavigationItem/NavigationItem";

const renderAt = (path: string, activeClassName?: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <NavigationItem to="/">Home</NavigationItem>
      <NavigationItem to="/projects" activeClassName={activeClassName}>
        Projects
      </NavigationItem>
    </MemoryRouter>,
  );

describe("NavigationItem", () => {
  it("highlights only the link of the current page", () => {
    renderAt("/projects");

    expect(screen.getByRole("link", { name: "Projects" })).toHaveClass(
      "active",
    );
    // "/" would match every page without `end`.
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveClass(
      "active",
    );
  });

  it("uses activeClassName instead of the default when given", () => {
    renderAt("/projects", "menuActive");

    const link = screen.getByRole("link", { name: "Projects" });
    expect(link).toHaveClass("menuActive");
    expect(link).not.toHaveClass("active");
  });
});
