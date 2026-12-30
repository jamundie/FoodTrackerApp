import * as fc from 'fast-check';
import { calculateTotals, createFoodEntry, processIngredients } from '@/utils/foodHelpers';
import type { IngredientFormData } from '@/types/ingredient';
import * as arb from '@/test-utils/arbitraries';

const close = (actual: number, expected: number) =>
  Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(expected));

const NUTRIENTS = [
  'calculatedProtein',
  'calculatedCarbs',
  'calculatedFat',
  'calculatedFiber',
] as const;

describe('calculateTotals', () => {
  it('equals the sum of the ingredients, per macro', () => {
    fc.assert(
      fc.property(fc.array(arb.ingredient, { maxLength: 12 }), (ingredients) => {
        const totals = calculateTotals(ingredients);
        const sum = (pick: (i: (typeof ingredients)[number]) => number | undefined) =>
          ingredients.reduce((s, i) => s + (pick(i) ?? 0), 0);

        expect(
          close(
            totals.calories,
            sum((i) => i.calculatedCalories),
          ),
        ).toBe(true);
        expect(
          close(
            totals.protein,
            sum((i) => i.calculatedProtein),
          ),
        ).toBe(true);
        expect(
          close(
            totals.carbs,
            sum((i) => i.calculatedCarbs),
          ),
        ).toBe(true);
        expect(
          close(
            totals.fat,
            sum((i) => i.calculatedFat),
          ),
        ).toBe(true);
        expect(
          close(
            totals.fiber,
            sum((i) => i.calculatedFiber),
          ),
        ).toBe(true);
      }),
    );
  });

  it('does not depend on ingredient order', () => {
    fc.assert(
      fc.property(
        fc
          .array(arb.ingredient, { maxLength: 12 })
          .chain((list) =>
            fc.tuple(fc.constant(list), fc.shuffledSubarray(list, { minLength: list.length })),
          ),
        ([original, shuffled]) => {
          const a = calculateTotals(original);
          const b = calculateTotals(shuffled);

          for (const macro of ['calories', 'protein', 'carbs', 'fat', 'fiber'] as const) {
            expect(close(a[macro], b[macro])).toBe(true);
          }
        },
      ),
    );
  });

  it('is zero for no ingredients and never negative or NaN for non-negative inputs', () => {
    expect(calculateTotals([])).toEqual({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
    fc.assert(
      fc.property(fc.array(arb.ingredient, { maxLength: 12 }), (ingredients) => {
        for (const value of Object.values(calculateTotals(ingredients))) {
          expect(Number.isFinite(value)).toBe(true);
          expect(value).toBeGreaterThanOrEqual(0);
        }
      }),
    );
  });
});

describe('processIngredients', () => {
  const sensibleForm = fc.record({
    name: fc.string({ minLength: 1, maxLength: 10 }).filter((s) => s.trim().length > 0),
    amount: arb.decimalString(0.01, 5000),
    unit: arb.unit,
    caloriesRef: arb.decimalString(0.01, 900),
    proteinPer100g: arb.decimalString(0.01, 100),
    carbsPer100g: arb.decimalString(0.01, 100),
    fatPer100g: arb.decimalString(0.01, 100),
    fiberPer100g: arb.decimalString(0.01, 100),
  }) as fc.Arbitrary<IngredientFormData>;

  it('computes macros as per-100g value times amount over 100 (times amount for pieces)', () => {
    fc.assert(
      fc.property(sensibleForm, (form) => {
        const [result] = processIngredients([form]);
        const factor = form.unit === 'piece' ? Number(form.amount) : Number(form.amount) / 100;

        expect(close(result.calculatedCalories!, Number(form.caloriesRef) * factor)).toBe(true);
        expect(close(result.calculatedProtein!, Number(form.proteinPer100g) * factor)).toBe(true);
        expect(close(result.calculatedCarbs!, Number(form.carbsPer100g) * factor)).toBe(true);
        expect(close(result.calculatedFat!, Number(form.fatPer100g) * factor)).toBe(true);
        expect(close(result.calculatedFiber!, Number(form.fiberPer100g) * factor)).toBe(true);
      }),
    );
  });

  it('scales every macro linearly with quantity', () => {
    fc.assert(
      fc.property(sensibleForm, fc.integer({ min: 2, max: 20 }), (form, k) => {
        const [single] = processIngredients([form]);
        const [scaled] = processIngredients([{ ...form, amount: String(Number(form.amount) * k) }]);

        expect(close(scaled.calculatedCalories!, single.calculatedCalories! * k)).toBe(true);
        for (const nutrient of NUTRIENTS) {
          expect(close(scaled[nutrient]!, single[nutrient]! * k)).toBe(true);
        }
      }),
    );
  });

  it('drops rows missing a name or an amount and keeps the rest in order', () => {
    fc.assert(
      fc.property(fc.array(arb.hostileFormIngredient, { maxLength: 8 }), (forms) => {
        const kept = forms.filter((f) => f.name.trim() && f.amount.trim());

        expect(processIngredients(forms).map((i) => i.name)).toEqual(
          kept.map((f) => f.name.trim()),
        );
      }),
    );
  });

  it('never produces NaN, infinite or negative amounts and macros, whatever the user types', () => {
    fc.assert(
      fc.property(fc.array(arb.hostileFormIngredient, { maxLength: 6 }), (forms) => {
        for (const ing of processIngredients(forms)) {
          for (const value of [
            ing.amount,
            ing.caloriesPer100g,
            ing.calculatedCalories,
            ing.calculatedProtein,
            ing.calculatedCarbs,
            ing.calculatedFat,
            ing.calculatedFiber,
          ]) {
            if (value === undefined) continue;
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBeGreaterThanOrEqual(0);
          }
        }
      }),
      { numRuns: 500 },
    );
  });
});

describe('createFoodEntry', () => {
  it('stores a total only when it is positive, and it matches calculateTotals', () => {
    fc.assert(
      fc.property(fc.array(arb.ingredient, { maxLength: 10 }), (ingredients) => {
        const entry = createFoodEntry('Meal', 'Lunch', '2025-01-01T12:00:00.000Z', ingredients);
        const totals = calculateTotals(ingredients);

        expect(entry.totalCalories).toBe(totals.calories > 0 ? totals.calories : undefined);
        expect(entry.totalProtein).toBe(totals.protein > 0 ? totals.protein : undefined);
        expect(entry.totalCarbs).toBe(totals.carbs > 0 ? totals.carbs : undefined);
        expect(entry.totalFat).toBe(totals.fat > 0 ? totals.fat : undefined);
        expect(entry.totalFiber).toBe(totals.fiber > 0 ? totals.fiber : undefined);
        expect(entry.ingredients).toBe(ingredients);
      }),
    );
  });

  it('trims the meal name', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 20 }), (name) => {
        expect(createFoodEntry(name, 'Snack', '2025-01-01T12:00:00.000Z', []).mealName).toBe(
          name.trim(),
        );
      }),
    );
  });
});
