import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/shared/components/Toast/ToastProvider";
import {
  useToast,
  type ToastOptions,
} from "@/shared/components/Toast/toastContext";

const Trigger = ({ options }: { options: ToastOptions }) => {
  const toast = useToast();
  return (
    <button type="button" onClick={() => toast.show(options)}>
      Show
    </button>
  );
};

const renderWith = (options: ToastOptions) =>
  render(
    <ToastProvider>
      <Trigger options={options} />
    </ToastProvider>,
  );

describe("Toasts", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows a message that is announced politely", async () => {
    renderWith({ title: "Saved", description: "All good" });

    await userEvent.click(screen.getByRole("button", { name: "Show" }));

    const toast = screen.getByRole("status");
    expect(toast).toHaveTextContent("Saved");
    expect(toast).toHaveTextContent("All good");
  });

  it("announces errors at once", async () => {
    renderWith({ title: "Failed", tone: "error" });

    await userEvent.click(screen.getByRole("button", { name: "Show" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Failed");
  });

  it("runs its action and closes", async () => {
    const onClick = vi.fn();
    renderWith({ title: "Ready", action: { label: "Download", onClick } });

    await userEvent.click(screen.getByRole("button", { name: "Show" }));
    await userEvent.click(screen.getByRole("button", { name: "Download" }));

    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.queryByText("Ready")).not.toBeInTheDocument();
  });

  it("can be dismissed, and closes by itself", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderWith({ title: "Hello", durationMs: 1_000 });

    await user.click(screen.getByRole("button", { name: "Show" }));
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByText("Hello")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show" }));
    expect(screen.getByText("Hello")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(screen.queryByText("Hello")).not.toBeInTheDocument();
  });
});
