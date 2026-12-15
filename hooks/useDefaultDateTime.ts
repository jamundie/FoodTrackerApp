import { useCallback, useRef } from 'react';
import { getCurrentTimeSlot } from '../utils/dateUtils';
import { useRefreshOnFocus } from './useRefreshOnFocus';

type TimeOfDay = { hours: number; minutes: number };

/**
 * Keeps an untouched date/time default current: re-applies "now" (rounded down to the
 * previous time slot) whenever the screen regains focus or the app returns to the foreground.
 * Once the user picks a date or time (`markTouched`), the default is left alone until `reset`.
 */
export const useDefaultDateTime = (
  enabled: boolean,
  apply: (date: Date, time: TimeOfDay) => void,
) => {
  const touched = useRef(false);
  const applyRef = useRef(apply);
  applyRef.current = apply;

  const refresh = useCallback(() => {
    if (!enabled || touched.current) return;
    const now = new Date();
    applyRef.current(now, getCurrentTimeSlot(now));
  }, [enabled]);

  useRefreshOnFocus(refresh);

  const markTouched = useCallback(() => {
    touched.current = true;
  }, []);

  const reset = useCallback(() => {
    touched.current = false;
  }, []);

  return { markTouched, reset };
};
