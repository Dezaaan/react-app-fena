import { useEffect, useState } from "react";

/**
 * The time now, in milliseconds, updated every `intervalMs`. Null stops
 * the updates, e.g. once nothing shown depends on the time.
 */
export const useNow = (intervalMs: number | null) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (intervalMs === null) return;

    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
};
