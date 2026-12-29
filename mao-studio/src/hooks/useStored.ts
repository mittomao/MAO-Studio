import { useState, useEffect } from "react";

export function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const item = localStorage.getItem("mao." + key);
      if (item !== null) {
        const parsed = JSON.parse(item);
        if (typeof parsed === typeof initial && Array.isArray(parsed) === Array.isArray(initial))
          return parsed;
      }
    } catch {}
    return initial;
  });
  useEffect(() => {
    try {
      localStorage.setItem("mao." + key, JSON.stringify(value));
    } catch {
      /* session-only */
    }
  }, [key, value]);
  return [value, setValue] as const;
}
