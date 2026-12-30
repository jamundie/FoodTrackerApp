import * as fc from 'fast-check';
import {
  DEFAULT_OUTCOMES,
  MIN_EXPOSED_SAMPLE_SIZE,
  aggregateDailyStats,
  buildDateRange,
  computeAverage,
  computeBristolDistribution,
  computeCorrelations,
  extractTriggerExposures,
  type TriggerExposure,
} from '@/lib/insightsEngine';
import { ALL_TAGS, tagIngredient } from '@/lib/ingredientTags';
import * as arb from '@/test-utils/arbitraries';

const HOUR = 3_600_000;
const T0 = Date.UTC(2025, 2, 1);

const exposures: fc.Arbitrary<TriggerExposure[]> = fc.array(
  fc.record({
    entryType: fc.constantFrom('food', 'water'),
    tag: fc.constantFrom(...ALL_TAGS.slice(0, 3)),
    timestamp: arb.timestampBetween(T0, T0 + 10 * 24 * HOUR),
  }),
  { maxLength: 40 },
);

const bowel = arb.bowelEntries(arb.timestampBetween(T0, T0 + 10 * 24 * HOUR));

const options = { minSampleSize: 1 };

const sameResults = (a: ReturnType<typeof computeCorrelations>, b: typeof a) => {
  const key = (r: (typeof a)[number]) => `${r.tag}|${r.outcomeId}|${r.windowHours}`;
  const sorted = (list: typeof a) => [...list].sort((x, y) => key(x).localeCompare(key(y)));
  expect(sorted(a)).toEqual(sorted(b));
};

describe('computeCorrelations', () => {
  it('keeps rates in [0, 1] and lift non-negative and never NaN', () => {
    fc.assert(
      fc.property(bowel, exposures, (entries, exposed) => {
        for (const r of computeCorrelations(entries, exposed, options)) {
          expect(r.observedRate).toBeGreaterThanOrEqual(0);
          expect(r.observedRate).toBeLessThanOrEqual(1);
          expect(r.baselineRate).toBeGreaterThanOrEqual(0);
          expect(r.baselineRate).toBeLessThanOrEqual(1);
          expect(Number.isNaN(r.lift)).toBe(false);
          expect(r.lift).toBeGreaterThanOrEqual(0);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('partitions every bowel event into exposed or unexposed', () => {
    fc.assert(
      fc.property(bowel, exposures, (entries, exposed) => {
        for (const r of computeCorrelations(entries, exposed, options)) {
          expect(r.exposedCount + r.unexposedCount).toBe(entries.length);
        }
      }),
    );
  });

  it('defines lift consistently with the two rates', () => {
    fc.assert(
      fc.property(bowel, exposures, (entries, exposed) => {
        for (const r of computeCorrelations(entries, exposed, options)) {
          if (r.baselineRate > 0) expect(r.lift).toBeCloseTo(r.observedRate / r.baselineRate, 10);
          else if (r.observedRate > 0) expect(r.lift).toBe(Number.POSITIVE_INFINITY);
          else expect(r.lift).toBe(0);
        }
      }),
    );
  });

  it('is stable when the inputs are permuted', () => {
    fc.assert(
      fc.property(
        bowel.chain((entries) =>
          fc.tuple(
            fc.constant(entries),
            fc.shuffledSubarray(entries, { minLength: entries.length }),
          ),
        ),
        exposures.chain((list) =>
          fc.tuple(fc.constant(list), fc.shuffledSubarray(list, { minLength: list.length })),
        ),
        ([entries, shuffledEntries], [exposed, shuffledExposures]) => {
          sameResults(
            computeCorrelations(entries, exposed, options),
            computeCorrelations(shuffledEntries, shuffledExposures, options),
          );
        },
      ),
      { numRuns: 150 },
    );
  });

  it('surfaces nothing below the minimum exposed sample size', () => {
    fc.assert(
      fc.property(bowel, exposures, (entries, exposed) => {
        for (const r of computeCorrelations(entries, exposed)) {
          expect(r.exposedCount).toBeGreaterThanOrEqual(MIN_EXPOSED_SAMPLE_SIZE);
        }
      }),
    );
  });

  it('only reports tags that were actually exposed', () => {
    fc.assert(
      fc.property(bowel, exposures, (entries, exposed) => {
        const present = new Set(exposed.map((e) => e.tag));

        for (const r of computeCorrelations(entries, exposed, options)) {
          expect(present.has(r.tag)).toBe(true);
        }
      }),
    );
  });

  it('reports nothing for an empty bowel history', () => {
    fc.assert(
      fc.property(exposures, (exposed) => {
        expect(computeCorrelations([], exposed)).toEqual([]);
        expect(computeCorrelations([], exposed, options)).toEqual([]);
      }),
    );
  });

  it('counts an exposure only strictly before the event and within the window', () => {
    const tagged = (offsetHours: number): TriggerExposure => ({
      entryType: 'food',
      tag: 'dairy',
      timestamp: new Date(T0 - offsetHours * HOUR).toISOString(),
    });
    const event = arb.bowelEntries(fc.constant(new Date(T0).toISOString()));

    fc.assert(
      fc.property(
        event.filter((e) => e.length > 0),
        fc.integer({ min: -3, max: 60 }),
        (entries, offset) => {
          const windows = [6, 12, 24, 48];
          const results = computeCorrelations(entries, [tagged(offset)], {
            minSampleSize: 1,
            windows,
            outcomes: [DEFAULT_OUTCOMES[2]],
          });

          for (const windowHours of windows) {
            const result = results.find((r) => r.windowHours === windowHours);
            const exposed = offset > 0 && offset <= windowHours;

            if (exposed) expect(result?.exposedCount).toBe(entries.length);
            else expect(result).toBeUndefined();
          }
        },
      ),
    );
  });

  it('prefers the food source when a tag was exposed through both food and water, whatever the order', () => {
    const at = '2025-03-01T00:00:00.000Z';
    const both: TriggerExposure[] = [
      { entryType: 'water', tag: 'dairy', timestamp: at },
      { entryType: 'food', tag: 'dairy', timestamp: at },
    ];
    const entry = arb.bowelEntries(fc.constant('2025-03-01T06:00:00.000Z'));

    fc.assert(
      fc.property(
        entry.filter((e) => e.length > 0),
        fc.boolean(),
        (entries, reversed) => {
          const results = computeCorrelations(entries, reversed ? [...both].reverse() : both, {
            minSampleSize: 1,
          });

          expect(results.length).toBeGreaterThan(0);
          for (const r of results) expect(r.entryType).toBe('food');
        },
      ),
    );
  });
});

describe('extractTriggerExposures', () => {
  it('emits one exposure per distinct tag of each entry, carrying that entry timestamp', () => {
    fc.assert(
      fc.property(arb.foodEntries(), arb.waterEntries(), (food, water) => {
        const expected = (
          type: 'food' | 'water',
          entries: { timestamp: string; ingredients: { name: string }[] }[],
        ) =>
          entries.flatMap((entry) => {
            const tags = new Set(entry.ingredients.flatMap((ing) => tagIngredient(ing.name)));
            return [...tags].map((tag) => `${type}|${tag}|${entry.timestamp}`);
          });

        const actual = extractTriggerExposures(food, water).map(
          (e) => `${e.entryType}|${e.tag}|${e.timestamp}`,
        );

        expect([...actual].sort()).toEqual(
          [...expected('food', food), ...expected('water', water)].sort(),
        );
      }),
    );
  });

  it('collapses several ingredients with the same tag in one entry to a single exposure', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 6 }), (copies) => {
        const food = [
          {
            timestamp: '2025-03-01T12:00:00.000Z',
            ingredients: Array.from({ length: copies }, (_, i) => ({
              id: `i${i}`,
              name: 'Whole milk',
              amount: 100,
              unit: 'ml' as const,
            })),
          },
        ];

        expect(extractTriggerExposures(food, [])).toEqual([
          { entryType: 'food', tag: 'dairy', timestamp: '2025-03-01T12:00:00.000Z' },
        ]);
      }),
    );
  });
});

describe('daily aggregates', () => {
  const days = fc.integer({ min: 1, max: 60 });
  const reference = fc.date({
    min: new Date('2024-01-01'),
    max: new Date('2026-12-31'),
    noInvalidDate: true,
  });

  it('builds `days` consecutive local midnights ending on the reference day, oldest first', () => {
    fc.assert(
      fc.property(days, reference, (n, ref) => {
        const range = buildDateRange(n, ref);

        expect(range).toHaveLength(n);
        for (const d of range) expect([d.getHours(), d.getMinutes()]).toEqual([0, 0]);
        for (let i = 1; i < n; i++) {
          const expected = new Date(range[i - 1]);
          expected.setDate(expected.getDate() + 1);
          expect(range[i].getTime()).toBe(expected.getTime());
        }
        expect(range[n - 1].toDateString()).toBe(ref.toDateString());
      }),
    );
  });

  it('handles empty and single-day ranges', () => {
    fc.assert(
      fc.property(reference, (ref) => {
        const single = buildDateRange(1, ref);
        const stats = aggregateDailyStats(single, {
          foodEntries: [],
          waterEntries: [],
          bowelEntries: [],
        });

        expect(single).toHaveLength(1);
        expect(stats.dailyCalories).toEqual([0]);
        expect(stats.avgCalories).toBe(0);
        expect(stats.avgBristol).toBeNull();
        expect(stats.macroAvgs).toEqual({ protein: 0, carbs: 0, fat: 0 });
        expect(buildDateRange(0, ref)).toEqual([]);
      }),
    );
  });

  it('counts every in-range bowel entry in the Bristol distribution exactly once', () => {
    fc.assert(
      fc.property(bowel, (entries) => {
        const distribution = computeBristolDistribution(entries);
        const total = Object.values(distribution).reduce((a, b) => a + b, 0);

        expect(total).toBe(entries.filter((e) => e.bristolType != null).length);
      }),
    );
  });

  it('keeps an average within the range of its inputs and zero when no day has data', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 5000 }), { maxLength: 30 }), (values) => {
        const average = computeAverage(values);
        const positive = values.filter((v) => v > 0);

        if (positive.length === 0) expect(average).toBe(0);
        else {
          expect(average).toBeGreaterThanOrEqual(Math.round(Math.min(...positive)));
          expect(average).toBeLessThanOrEqual(Math.round(Math.max(...positive)));
        }
      }),
    );
  });
});
