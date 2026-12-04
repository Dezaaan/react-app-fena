import { createContext, useContext } from "react";

export type ToastTone = "info" | "success" | "error";

export type ToastOptions = {
  title: string;
  description?: string;
  /** "error" is announced at once; the others when the reader is idle. */
  tone?: ToastTone;
  /** One button, e.g. Download. Clicking it also closes the toast. */
  action?: { label: string; onClick: () => void };
  /** Closes by itself after this long. Default 8 seconds. */
  durationMs?: number;
};

export type ToastApi = {
  /** Shows a toast and returns its id. */
  show: (options: ToastOptions) => string;
  dismiss: (id: string) => void;
};

export const ToastContext = createContext<ToastApi | null>(null);

/** Shows short messages in the corner of the screen. Needs ToastProvider. */
export const useToast = (): ToastApi => {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used inside ToastProvider");
  }

  return context;
};
