import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

import { cn } from "@/shared/utils/cn";
import { ToastContext, type ToastApi, type ToastOptions } from "./toastContext";
import styles from "./Toast.module.scss";

type Toast = ToastOptions & { id: string };

const DEFAULT_DURATION_MS = 8_000;

/** At most this many at once; a new one replaces the oldest. */
const MAX_TOASTS = 3;

let nextId = 0;

/**
 * Renders toasts in the bottom corner and gives the app `useToast()`.
 * Each toast is a live region, so screen readers announce it.
 */
export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: string) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(
    (options: ToastOptions) => {
      nextId += 1;
      const id = `toast-${nextId}`;

      setToasts((current) =>
        [...current, { ...options, id }].slice(-MAX_TOASTS),
      );
      timers.current.set(
        id,
        setTimeout(() => {
          dismiss(id);
        }, options.durationMs ?? DEFAULT_DURATION_MS),
      );

      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const pending = timers.current;

    return () => {
      for (const timer of pending.values()) {
        clearTimeout(timer);
      }
    };
  }, []);

  const api = useMemo<ToastApi>(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}

      <section aria-label="Notifications" className={styles.region}>
        {toasts.map(({ id, title, description, tone = "info", action }) => (
          <div
            key={id}
            role={tone === "error" ? "alert" : "status"}
            className={cn(styles.toast, styles[tone])}
          >
            <div className={styles.text}>
              <p className={styles.title}>{title}</p>
              {description && (
                <p className={styles.description}>{description}</p>
              )}
            </div>

            {action && (
              <button
                type="button"
                className={styles.action}
                onClick={() => {
                  action.onClick();
                  dismiss(id);
                }}
              >
                {action.label}
              </button>
            )}

            <button
              type="button"
              className={styles.close}
              aria-label="Dismiss"
              onClick={() => dismiss(id)}
            >
              ×
            </button>
          </div>
        ))}
      </section>
    </ToastContext.Provider>
  );
};
