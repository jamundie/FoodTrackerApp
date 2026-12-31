/**
 * @jest-environment node
 */
import * as fc from 'fast-check';
import { FOOD_CATEGORIES, VOLUME_PRESETS } from '@/types/tracking';

type Row = {
  id: string;
  timestamp: string;
  category: (typeof FOOD_CATEGORIES)[number];
  volume_preset_id: string;
  volume_ml: number;
  false_alarm: boolean;
  bristol_type: number | null;
  volume: string | null;
  has_blood: boolean;
  total_calories: number;
  food_entry_id: string;
  calculated_calories: number;
};
type Dataset = {
  foodEntries: Row[];
  foodIngredients: Row[];
  waterEntries: Row[];
  bowelEntries: Row[];
};

const { buildDataset, DAYS } = require('../../scripts/lib/dataset') as {
  buildDataset: (options: { userId: string; now: Date; seed?: number }) => Dataset;
  DAYS: number;
};

const userId = '11111111-1111-4111-8111-111111111111';
const anyNow = fc.date({
  min: new Date('2020-01-01'),
  max: new Date('2035-01-01'),
  noInvalidDate: true,
});
const anyDataset = fc
  .tuple(anyNow, fc.integer())
  .map(([now, seed]) => ({ now, data: buildDataset({ userId, now, seed }) }));

const entries = (data: Dataset) => [
  ...data.foodEntries,
  ...data.waterEntries,
  ...data.bowelEntries,
];

describe('dev seed dataset', () => {
  it('stays within the last 90 days and never in the future', () => {
    fc.assert(
      fc.property(anyDataset, ({ now, data }) => {
        const times = entries(data).map((e) => Date.parse(e.timestamp));
        const oldest = now.getTime() - (DAYS + 1) * 86_400_000;
        expect(Math.max(...times)).toBeLessThanOrEqual(now.getTime());
        expect(Math.min(...times)).toBeGreaterThan(oldest);
        expect(Math.min(...times)).toBeLessThan(oldest + 3 * 86_400_000);
      }),
      { numRuns: 25 },
    );
  });

  it('only produces rows the app and the schema accept', () => {
    fc.assert(
      fc.property(anyDataset, ({ data }) => {
        const ids = [...entries(data), ...data.foodIngredients].map((e) => e.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(data.foodEntries.filter((e) => !FOOD_CATEGORIES.includes(e.category))).toEqual([]);
        expect(
          data.waterEntries.filter(
            (e) => !VOLUME_PRESETS.some((p) => p.id === e.volume_preset_id && p.ml === e.volume_ml),
          ),
        ).toEqual([]);
        expect(
          data.bowelEntries.filter((e) =>
            e.false_alarm
              ? e.bristol_type !== null || e.volume !== null || e.has_blood
              : ![1, 2, 3, 4, 5, 6, 7].includes(e.bristol_type ?? 0),
          ),
        ).toEqual([]);
      }),
      { numRuns: 25 },
    );
  });

  it('totals each meal from its own ingredients', () => {
    fc.assert(
      fc.property(anyDataset, ({ data }) => {
        const wrong = data.foodEntries.filter((meal) => {
          const sum = data.foodIngredients
            .filter((i) => i.food_entry_id === meal.id)
            .reduce((total, i) => total + i.calculated_calories, 0);
          return Math.abs(sum - meal.total_calories) > 0.01;
        });
        expect(wrong).toEqual([]);
      }),
      { numRuns: 5 },
    );
  });

  it('gives the same rows for the same moment and seed', () => {
    const now = new Date('2026-06-15T12:00:00Z');

    expect(buildDataset({ userId, now })).toEqual(buildDataset({ userId, now }));
  });
});
