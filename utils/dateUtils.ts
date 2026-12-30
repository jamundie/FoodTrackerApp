/**
 * Utility functions for date and time formatting and ID generation
 */

// Combines timestamp + random hex to avoid collisions under rapid submission
export const generateId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

export const formatDisplayDate = (date: Date): string => {
  const today = new Date();
  const isToday = date.toDateString() === today.toDateString();

  if (isToday) {
    return 'Today';
  }

  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
};

export const formatDisplayTime = (hours: number, minutes: number): string => {
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  const paddedMinutes = minutes.toString().padStart(2, '0');
  return `${displayHours}:${paddedMinutes} ${period}`;
};

export const TIME_SLOT_MINUTES = 15;

/** Latest picker slot that is not after `now` (e.g. 08:48 -> 08:45). Never returns a future time. */
export const getCurrentTimeSlot = (now: Date = new Date()): { hours: number; minutes: number } => ({
  hours: now.getHours(),
  minutes: Math.floor(now.getMinutes() / TIME_SLOT_MINUTES) * TIME_SLOT_MINUTES,
});

export const createTimestamp = (
  selectedDate: Date,
  selectedTime: { hours: number; minutes: number },
): string => {
  const combinedDateTime = new Date(selectedDate);
  combinedDateTime.setHours(selectedTime.hours, selectedTime.minutes, 0, 0);
  return combinedDateTime.toISOString();
};

/** Returns true when two Date objects fall on the same calendar day. */
export const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** Local calendar date as YYYY-MM-DD — the format the health-report Edge Function expects. */
export const toDateOnly = (date: Date): string => {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/** `days`-long period ending today, as YYYY-MM-DD strings for generateHealthReport(periodStart, periodEnd). */
export const getPeriodDateRange = (
  days: number,
  referenceDate: Date = new Date(),
): { periodStart: string; periodEnd: string } => {
  const end = new Date(referenceDate);
  const start = new Date(end);
  start.setDate(end.getDate() - (days - 1));
  return { periodStart: toDateOnly(start), periodEnd: toDateOnly(end) };
};

/** Local midnight `days` days before the reference date — the lower bound of the initial data load. */
export const getLookbackStart = (days: number, referenceDate: Date = new Date()): Date => {
  const start = new Date(referenceDate);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - days);
  return start;
};

export type ExportRangeKey = '7d' | '30d' | 'all';

export type ExportRange = {
  key: ExportRangeKey;
  start: Date; // local midnight of the first day
  end: Date; // local 23:59:59.999 of the last day
};

/** Resolves an export period to local day bounds; 'all' starts at the earliest timestamp (or today when none). */
export const getExportRange = (
  key: ExportRangeKey,
  timestamps: string[],
  referenceDate: Date = new Date(),
): ExportRange => {
  const end = new Date(referenceDate);
  end.setHours(23, 59, 59, 999);

  const start = new Date(referenceDate);
  start.setHours(0, 0, 0, 0);

  if (key === 'all') {
    const earliest = timestamps.reduce<number>((min, ts) => {
      const t = new Date(ts).getTime();
      return Number.isNaN(t) ? min : Math.min(min, t);
    }, start.getTime());
    start.setTime(earliest);
    start.setHours(0, 0, 0, 0);
  } else {
    start.setDate(start.getDate() - ((key === '7d' ? 7 : 30) - 1));
  }

  return { key, start, end };
};
