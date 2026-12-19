import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Local midnight of `now`'s calendar day. */
export function startOfLocalDay(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** Milliseconds from `now` until the next local midnight (plus a second of slack). */
function msUntilNextDay(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime() + 1000;
}

/**
 * Today's local date (as local midnight), for the screens that derive urgency, "days left" and
 * default expiry dates. It changes when the calendar day changes: a timer fires just after local
 * midnight, and the date is checked again whenever the app (or browser tab, on the web) comes
 * back to the foreground, since timers do not run while a phone is asleep.
 *
 * The returned Date keeps its identity within a day, so it is safe in memo and effect deps.
 * Pass `fixed` (tests, stories) to pin the date; it is returned as is.
 */
export function useToday(fixed?: Date): Date {
  const [today, setToday] = useState(() => startOfLocalDay(new Date()));

  useEffect(() => {
    if (fixed) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      const now = new Date();
      const day = startOfLocalDay(now);
      setToday((prev) => (prev.getTime() === day.getTime() ? prev : day));
      if (timer !== undefined) clearTimeout(timer);
      timer = setTimeout(refresh, msUntilNextDay(now));
    };
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      sub.remove();
    };
  }, [fixed]);

  return fixed ?? today;
}
