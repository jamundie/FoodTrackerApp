import { supabase } from '@/lib/supabase';
import type { FoodEntry, WaterEntry } from '@/types/tracking';

jest.mock('@/utils/photoEncryption', () => ({ encryptPhoto: jest.fn(), decryptPhoto: jest.fn() }));

const { updateFoodEntry, updateWaterEntry, deleteFoodEntry } =
  jest.requireActual<typeof import('../trackingService')>('@/lib/trackingService');

type Result = { data?: unknown; error: { message: string } | null };

const chain = (result: Result) => {
  const builder: Record<string, jest.Mock> = {};
  for (const method of ['update', 'delete', 'insert', 'eq'])
    builder[method] = jest.fn().mockReturnValue(builder);
  builder.select = jest.fn().mockResolvedValue(result);
  (builder as unknown as PromiseLike<Result>).then = ((resolve: (r: Result) => unknown) =>
    resolve(result)) as never;
  return builder;
};

const mockFrom = (byTable: Record<string, Result>) =>
  (supabase.from as jest.Mock).mockImplementation((table: string) => chain(byTable[table]));

const food: FoodEntry = {
  id: 'f1',
  mealName: 'Lunch',
  category: 'Lunch',
  timestamp: '2025-08-04T12:00:00.000Z',
  ingredients: [],
};
const water: WaterEntry = {
  id: 'w1',
  entryName: 'Water',
  timestamp: '2025-08-04T12:00:00.000Z',
  volumePresetId: 'glass',
  volumeMl: 250,
  ingredients: [],
};
const ok: Result = { error: null };

describe('trackingService update/delete failure handling', () => {
  it('throws when updateFoodEntry matches no rows (RLS blocks the update)', async () => {
    mockFrom({ food_entries: { data: [], error: null }, food_ingredients: ok });
    await expect(updateFoodEntry('u1', food)).rejects.toThrow('no rows were updated');
  });

  it('throws when updateWaterEntry matches no rows', async () => {
    mockFrom({ water_entries: { data: [], error: null }, water_ingredients: ok });
    await expect(updateWaterEntry('u1', water)).rejects.toThrow('no rows were updated');
  });

  it('does not touch ingredients when the parent update matched nothing', async () => {
    mockFrom({ food_entries: { data: [], error: null }, food_ingredients: ok });
    await expect(updateFoodEntry('u1', food)).rejects.toThrow();
    expect(supabase.from).not.toHaveBeenCalledWith('food_ingredients');
  });

  it('succeeds when the parent row is updated', async () => {
    mockFrom({ food_entries: { data: [{ id: 'f1' }], error: null }, food_ingredients: ok });
    await expect(updateFoodEntry('u1', food)).resolves.toBeUndefined();
  });

  it('throws when the old ingredient delete fails on update', async () => {
    mockFrom({
      food_entries: { data: [{ id: 'f1' }], error: null },
      food_ingredients: { error: { message: 'denied' } },
    });
    await expect(updateFoodEntry('u1', food)).rejects.toThrow(
      'deleteFoodIngredients failed: denied',
    );
  });

  it('throws when the ingredient delete fails on entry delete', async () => {
    mockFrom({ food_entries: ok, food_ingredients: { error: { message: 'denied' } } });
    await expect(deleteFoodEntry('u1', 'f1')).rejects.toThrow(
      'deleteFoodIngredients failed: denied',
    );
  });
});
