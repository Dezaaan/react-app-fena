import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderWithRouter } from "@/test/utils";
import { NavigationMenu } from "@/navigation/components/NavigationMenu/NavigationMenu";

const renderMenu = () =>
  renderWithRouter(
    <>
      <p>Outside</p>
      <NavigationMenu />
    </>,
  );

const trigger = () => screen.getByRole("button", { name: "Open menu" });

describe("NavigationMenu", () => {
  it("opens with the menu routes in order", async () => {
    renderMenu();
    expect(trigger()).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(trigger());

    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual(["Settings"]);
  });

  it("closes after a menu item is clicked", async () => {
    renderMenu();
    await userEvent.click(trigger());

    await userEvent.click(screen.getByRole("link", { name: "Settings" }));

    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("closes when clicking outside", async () => {
    renderMenu();
    await userEvent.click(trigger());

    await userEvent.click(screen.getByText("Outside"));

    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("closes on Escape and puts focus back on the menu button", async () => {
    renderMenu();
    await userEvent.click(trigger());
    await userEvent.tab();
    expect(screen.getByRole("link", { name: "Settings" })).toHaveFocus();

    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();
  });
});
