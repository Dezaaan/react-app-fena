import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ConfirmationModal } from "@/shared/components/ConfirmationModal";

describe("ConfirmationModal", () => {
  it("is an alert dialog that reads out its title and question", () => {
    render(
      <ConfirmationModal
        isOpen
        title="Delete project"
        body="Are you sure you want to delete this project?"
        onCancel={() => {}}
      />,
    );

    const dialog = screen.getByRole("alertdialog", { name: "Delete project" });
    expect(dialog).toHaveAccessibleDescription(
      "Are you sure you want to delete this project?",
    );
    // The safe choice gets focus first.
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });
});
