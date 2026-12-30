import * as fc from 'fast-check';
import { buildExportSheets } from '@/lib/exportBuilder';
import type { ExportRange } from '@/utils/dateUtils';
import type { TrackingData } from '@/types/tracking';
import * as arb from '@/test-utils/arbitraries';

const rangeStart = new Date(2025, 0, 1, 0, 0, 0, 0);
const rangeEnd = new Date(2025, 5, 30, 23, 59, 59, 999);
const range: ExportRange = { key: 'all', start: rangeStart, end: rangeEnd };

const inside = arb.timestampBetween(rangeStart.getTime(), rangeEnd.getTime());
const outside = fc.oneof(
  arb.timestampBetween(Date.UTC(2023, 0, 1), rangeStart.getTime() - 1),
  arb.timestampBetween(rangeEnd.getTime() + 1, Date.UTC(2026, 11, 31)),
);

const exportData = (timestamp: fc.Arbitrary<string>): fc.Arbitrary<TrackingData> =>
  fc.record({
    foodEntries: arb.foodEntries(timestamp),
    waterEntries: arb.waterEntries(timestamp),
    bowelEntries: arb.bowelEntries(timestamp),
  });

const column = (rows: (string | number | boolean | null)[][], header: string): unknown[] => {
  const index = rows[0].indexOf(header);
  return rows.slice(1).map((row) => row[index]);
};

const count = (values: unknown[], value: string) => values.filter((v) => v === value).length;

describe('buildExportSheets', () => {
  it('exports every in-range entry exactly once, whatever order they arrive in', () => {
    fc.assert(
      fc.property(exportData(inside), (data) => {
        const sheets = buildExportSheets(data, null, range);
        const meals = column(sheets.food, 'Meal');
        const drinks = column(sheets.water, 'Entry');
        const bowelNotes = column(sheets.bowel, 'Notes');

        expect(meals).toHaveLength(data.foodEntries.length);
        expect(drinks).toHaveLength(data.waterEntries.length);
        expect(bowelNotes).toHaveLength(data.bowelEntries.length);
        for (const e of data.foodEntries) expect(count(meals, e.mealName)).toBe(1);
        for (const e of data.waterEntries) expect(count(drinks, e.entryName)).toBe(1);
        for (const e of data.bowelEntries) expect(count(bowelNotes, e.notes!)).toBe(1);
      }),
    );
  });

  it('exports nothing that falls outside the range', () => {
    fc.assert(
      fc.property(exportData(outside), (data) => {
        const sheets = buildExportSheets(data, null, range);

        expect(sheets.food).toHaveLength(1);
        expect(sheets.water).toHaveLength(1);
        expect(sheets.bowel).toHaveLength(1);
      }),
    );
  });

  it('exports an entry if and only if its timestamp is inside the range', () => {
    fc.assert(
      fc.property(exportData(fc.oneof(inside, outside)), (data) => {
        const sheets = buildExportSheets(data, null, range);
        const meals = column(sheets.food, 'Meal');
        const wanted = data.foodEntries.filter((e) => {
          const t = new Date(e.timestamp).getTime();
          return t >= rangeStart.getTime() && t <= rangeEnd.getTime();
        });

        expect([...meals].sort()).toEqual(wanted.map((e) => e.mealName).sort());
        expect(column(sheets.bowel, 'Notes')).toHaveLength(
          data.bowelEntries.filter((e) => {
            const t = new Date(e.timestamp).getTime();
            return t >= rangeStart.getTime() && t <= rangeEnd.getTime();
          }).length,
        );
      }),
    );
  });

  it('lists each sheet oldest first', () => {
    fc.assert(
      fc.property(exportData(inside), (data) => {
        const { food, bowel } = buildExportSheets(data, null, range);
        const key = (rows: (string | number | boolean | null)[][]) =>
          rows.slice(1).map((r) => `${r[0]} ${r[1]}`);

        for (const keys of [key(food), key(bowel)]) {
          expect(keys).toEqual([...keys].sort());
        }
      }),
    );
  });

  it('orders entries that share a timestamp by id, whatever order they arrive in', () => {
    const at = '2025-01-01T00:00:00.000Z';
    const entry = (id: string) => ({
      id,
      timestamp: at,
      falseAlarm: false,
      urgency: 'none' as const,
      hasBlood: false,
      painLevel: 0,
      notes: id,
    });
    const rows = (entries: ReturnType<typeof entry>[]) =>
      column(
        buildExportSheets({ foodEntries: [], waterEntries: [], bowelEntries: entries }, null, range)
          .bowel,
        'Notes',
      );

    expect(rows([entry('b1'), entry('b0')])).toEqual(['b0', 'b1']);
    expect(rows([entry('b0'), entry('b1')])).toEqual(['b0', 'b1']);
  });

  it('is unaffected by the order the entries are supplied in', () => {
    fc.assert(
      fc.property(
        exportData(inside).chain((data) =>
          fc.tuple(
            fc.constant(data),
            fc.shuffledSubarray(data.foodEntries, { minLength: data.foodEntries.length }),
            fc.shuffledSubarray(data.bowelEntries, { minLength: data.bowelEntries.length }),
          ),
        ),
        ([data, food, bowel]) => {
          const shuffled = { ...data, foodEntries: food, bowelEntries: bowel };

          expect(buildExportSheets(shuffled, null, range).dailySummary).toEqual(
            buildExportSheets(data, null, range).dailySummary,
          );
          expect(buildExportSheets(shuffled, null, range).bowel).toEqual(
            buildExportSheets(data, null, range).bowel,
          );
        },
      ),
    );
  });

  describe('with enough bowel events after a trigger for correlations to surface', () => {
    const DAY = 86_400_000;
    const windowStart = rangeStart.getTime() + 5 * DAY;
    const tight = arb.timestampBetween(windowStart, windowStart + 3 * DAY);

    const dense: fc.Arbitrary<TrackingData> = fc.record({
      foodEntries: arb.foodEntries(tight).map((entries) =>
        entries.map((e) => ({
          ...e,
          ingredients: [{ id: `${e.id}-i`, name: 'Milk', amount: 100, unit: 'ml' as const }],
        })),
      ),
      waterEntries: fc.constant([]),
      bowelEntries: fc
        .array(
          fc.record({
            timestamp: tight,
            hasBlood: fc.boolean(),
            painLevel: fc.integer({ min: 0, max: 10 }),
            bristolType: fc.constantFrom(3, 4, 6, 7),
          }),
          { minLength: 8, maxLength: 30 },
        )
        .map((rows) =>
          rows.map((r, i) => ({
            ...r,
            id: `b${i}`,
            notes: `bowel-${i}`,
            falseAlarm: false,
            urgency: 'none' as const,
          })),
        ),
    });

    const correlationRows = (data: TrackingData) =>
      buildExportSheets(data, null, range)
        .patterns.filter((row) => row.length === 8 && row[7] === 'food')
        .map((row) => row as (string | number | boolean | null)[]);

    it('actually produces correlation rows (guards the properties below against passing vacuously)', () => {
      const sample = fc
        .sample(dense, { numRuns: 50, seed: 1 })
        .filter((d) => d.foodEntries.length > 0);

      expect(sample.filter((d) => correlationRows(d).length > 0).length).toBeGreaterThan(10);
    });

    it('puts only finite numbers or labels in correlation cells (never Infinity or NaN)', () => {
      fc.assert(
        fc.property(dense, (data) => {
          for (const row of buildExportSheets(data, null, range).patterns) {
            for (const cell of row) {
              if (typeof cell === 'number') expect(Number.isFinite(cell)).toBe(true);
            }
          }
        }),
        { numRuns: 200 },
      );
    });

    it('labels the lift when nothing adverse happened without the trigger, instead of writing Infinity', () => {
      const exposedOnlyAdverse: fc.Arbitrary<TrackingData> = dense.map((data) => ({
        ...data,
        foodEntries: data.foodEntries
          .slice(0, 1)
          .map((e) => ({ ...e, timestamp: new Date(windowStart - 3_600_000).toISOString() })),
        bowelEntries: data.bowelEntries.map((e, i) => ({
          ...e,
          timestamp: new Date(windowStart + i * 60_000).toISOString(),
          hasBlood: i < 6,
        })),
      }));

      fc.assert(
        fc.property(exposedOnlyAdverse, (data) => {
          fc.pre(data.foodEntries.length === 1 && data.bowelEntries.length >= 8);
          const lifts = correlationRows(data).map((row) => row[6]);

          expect(lifts).toContain('n/a (no baseline)');
          for (const lift of lifts)
            expect(typeof lift === 'string' || Number.isFinite(lift)).toBe(true);
        }),
        { numRuns: 50 },
      );
    });
  });

  it('accounts for every logged day in the daily summary: calories and bowel counts add up', () => {
    fc.assert(
      fc.property(exportData(inside), (data) => {
        const { dailySummary } = buildExportSheets(data, null, range);
        const calories = column(dailySummary, 'Calories (kcal)') as number[];
        const bowelCounts = column(dailySummary, 'Bowel entries') as number[];
        const water = column(dailySummary, 'Water (ml)') as number[];

        const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
        expect(sum(calories)).toBe(sum(data.foodEntries.map((e) => e.totalCalories ?? 0)));
        expect(sum(bowelCounts)).toBe(data.bowelEntries.length);
        expect(sum(water)).toBe(
          sum(data.waterEntries.map((e) => e.totalVolume ?? e.volumeMl ?? 0)),
        );
      }),
    );
  });
});
