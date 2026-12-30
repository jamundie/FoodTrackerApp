import * as fc from 'fast-check';
import {
  TIME_SLOT_MINUTES,
  createTimestamp,
  generateId,
  getCurrentTimeSlot,
  getExportRange,
  getLookbackStart,
  getPeriodDateRange,
  isSameDay,
  toDateOnly,
} from '@/utils/dateUtils';

// Local-time logic, so span DST changes in the pinned zone (Europe/London, see jest.globalSetup.js).
const anyDate = fc.date({
  min: new Date('2020-01-01T00:00:00Z'),
  max: new Date('2030-12-31T00:00:00Z'),
  noInvalidDate: true,
});

describe('getCurrentTimeSlot', () => {
  it('is idempotent: rounding an already rounded slot changes nothing', () => {
    fc.assert(
      fc.property(anyDate, (now) => {
        const once = getCurrentTimeSlot(now);
        const again = getCurrentTimeSlot(new Date(2025, 0, 1, once.hours, once.minutes));

        expect(again).toEqual(once);
      }),
    );
  });

  it('lands on a slot boundary, never after the given time, and less than one slot before it', () => {
    fc.assert(
      fc.property(anyDate, (now) => {
        const { hours, minutes } = getCurrentTimeSlot(now);
        const minutesOfDay = (h: number, m: number) => h * 60 + m;

        expect(minutes % TIME_SLOT_MINUTES).toBe(0);
        expect(hours).toBe(now.getHours());
        const gap = minutesOfDay(now.getHours(), now.getMinutes()) - minutesOfDay(hours, minutes);
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(gap).toBeLessThan(TIME_SLOT_MINUTES);
      }),
    );
  });
});

describe('createTimestamp', () => {
  const time = fc.record({
    hours: fc.integer({ min: 0, max: 23 }),
    minutes: fc.integer({ min: 0, max: 59 }),
  });

  it('round-trips through ISO: parsing the string gives the chosen local day and time', () => {
    fc.assert(
      fc.property(anyDate, time, (date, selected) => {
        const iso = createTimestamp(date, selected);
        const parsed = new Date(iso);

        expect(parsed.toISOString()).toBe(iso);
        expect(isSameDay(parsed, date)).toBe(true);
        expect(parsed.getSeconds()).toBe(0);
        expect(parsed.getMilliseconds()).toBe(0);
      }),
    );
  });

  it('keeps the chosen wall-clock time except in the hour a DST change skips', () => {
    fc.assert(
      fc.property(anyDate, time, (date, selected) => {
        const parsed = new Date(createTimestamp(date, selected));
        const skipped = parsed.getHours() !== selected.hours;

        if (!skipped) expect(parsed.getMinutes()).toBe(selected.minutes);
        else expect(selected.hours).toBe(1);
      }),
    );
  });
});

describe('generateId', () => {
  it('is unique across many rapid calls', () => {
    fc.assert(
      fc.property(fc.integer({ min: 100, max: 3000 }), (n) => {
        const ids = Array.from({ length: n }, generateId);

        expect(new Set(ids).size).toBe(n);
      }),
      { numRuns: 20 },
    );
  });

  it('only uses characters that are safe in a storage path and a URL', () => {
    for (let i = 0; i < 200; i++) expect(generateId()).toMatch(/^[a-z0-9]+-[a-z0-9]+$/);
  });
});

describe('toDateOnly and period ranges', () => {
  it('formats as YYYY-MM-DD and parses back to the same local day', () => {
    fc.assert(
      fc.property(anyDate, (date) => {
        const text = toDateOnly(date);
        const [y, m, d] = text.split('-').map(Number);

        expect(text).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(isSameDay(new Date(y, m - 1, d), date)).toBe(true);
      }),
    );
  });

  it('spans exactly `days` calendar days ending on the reference date', () => {
    fc.assert(
      fc.property(anyDate, fc.integer({ min: 1, max: 400 }), (reference, days) => {
        const { periodStart, periodEnd } = getPeriodDateRange(days, reference);
        const [sy, sm, sd] = periodStart.split('-').map(Number);
        const [ey, em, ed] = periodEnd.split('-').map(Number);
        const calendarDays = Math.round(
          (Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86_400_000,
        );

        expect(periodEnd).toBe(toDateOnly(reference));
        expect(calendarDays).toBe(days - 1);
      }),
    );
  });

  it('starts the lookback at local midnight, `days` days before the reference', () => {
    fc.assert(
      fc.property(anyDate, fc.integer({ min: 0, max: 400 }), (reference, days) => {
        const start = getLookbackStart(days, reference);
        const expected = new Date(reference);
        expected.setDate(expected.getDate() - days);

        expect([start.getHours(), start.getMinutes(), start.getSeconds()]).toEqual([0, 0, 0]);
        expect(isSameDay(start, expected)).toBe(true);
      }),
    );
  });
});

describe('getExportRange', () => {
  const timestamps = fc.array(
    anyDate.map((d) => d.toISOString()),
    { maxLength: 10 },
  );

  it('covers whole local days and always contains the reference date', () => {
    fc.assert(
      fc.property(fc.constantFrom('7d', '30d', 'all'), timestamps, anyDate, (key, stamps, ref) => {
        const { start, end } = getExportRange(key, stamps, ref);

        expect([start.getHours(), start.getMinutes()]).toEqual([0, 0]);
        expect([end.getHours(), end.getMinutes(), end.getMilliseconds()]).toEqual([23, 59, 999]);
        expect(start.getTime()).toBeLessThanOrEqual(ref.getTime());
        expect(end.getTime()).toBeGreaterThanOrEqual(ref.getTime());
      }),
    );
  });

  it("for 'all', starts at or before every timestamp that is not in the future", () => {
    fc.assert(
      fc.property(timestamps, anyDate, (stamps, ref) => {
        const { start } = getExportRange('all', stamps, ref);

        for (const ts of stamps.filter((s) => new Date(s).getTime() <= ref.getTime())) {
          expect(start.getTime()).toBeLessThanOrEqual(new Date(ts).getTime());
        }
      }),
    );
  });
});
