import { supabase } from '@/lib/supabase';
import type { FoodEntry, WaterEntry } from '@/types/tracking';

jest.mock('@/utils/photoEncryption', () => ({ encryptPhoto: jest.fn(), decryptPhoto: jest.fn() }));

const {
  updateFoodEntry,
  updateWaterEntry,
  deleteFoodEntry,
  deleteWaterEntry,
  fetchFoodEntries,
  fetchWaterEntries,
  fetchBowelEntries,
  fetchEntryCounts,
  fetchHealthReports,
  fetchUserProfile,
  fetchAllEntriesSince,
} = jest.requireActual<typeof import('../trackingService')>('@/lib/trackingService');

type Result = { data?: unknown; count?: number; error: { message: string } | null };

const chain = (result: Result) => {
  const builder: Record<string, jest.Mock> = {};
  for (const method of ['update', 'delete', 'insert', 'eq', 'order', 'gte', 'lte', 'range'])
    builder[method] = jest.fn().mockReturnValue(builder);
  builder.select = jest.fn().mockReturnValue(builder);
  builder.maybeSingle = jest.fn().mockResolvedValue(result);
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

beforeEach(() => (supabase.from as jest.Mock).mockClear());

describe('trackingService update/delete failure handling', () => {
  it('throws when updateFoodEntry matches no rows (RLS blocks the update)', async () => {
    mockFrom({ food_entries: { data: [], error: null }, food_ingredients: ok });
    await expect(updateFoodEntry('u1', food)).rejects.toThrow('no rows matched');
  });

  it('throws when updateWaterEntry matches no rows', async () => {
    mockFrom({ water_entries: { data: [], error: null }, water_ingredients: ok });
    await expect(updateWaterEntry('u1', water)).rejects.toThrow('no rows matched');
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

  it('deletes only the parent row and relies on ON DELETE CASCADE for ingredients', async () => {
    mockFrom({ food_entries: ok, food_ingredients: ok });
    await deleteFoodEntry('u1', 'f1');
    expect(supabase.from).toHaveBeenCalledTimes(1);
    expect(supabase.from).toHaveBeenCalledWith('food_entries');
  });

  it('throws when the entry delete fails', async () => {
    mockFrom({ food_entries: { error: { message: 'denied' } } });
    await expect(deleteFoodEntry('u1', 'f1')).rejects.toThrow('deleteFoodEntry failed: denied');
    await expect(deleteWaterEntry('u1', 'w1')).rejects.toThrow();
  });
});

describe('trackingService read failures', () => {
  const denied: Result = { data: null, error: { message: 'denied' } };

  it.each([
    ['fetchFoodEntries', () => fetchFoodEntries('u1'), 'food_entries'],
    ['fetchWaterEntries', () => fetchWaterEntries('u1'), 'water_entries'],
    ['fetchBowelEntries', () => fetchBowelEntries('u1'), 'bowel_entries'],
    ['fetchHealthReports', () => fetchHealthReports('u1'), 'health_reports'],
    ['fetchUserProfile', () => fetchUserProfile('u1'), 'user_profiles'],
  ])('%s rejects instead of resolving to an empty result', async (name, call, table) => {
    mockFrom({ [table]: denied });
    await expect(call()).rejects.toThrow(`${name} failed: denied`);
  });

  it('fetchEntryCounts rejects instead of reporting 0', async () => {
    mockFrom({
      food_entries: { data: null, count: 3, error: null },
      water_entries: denied,
      bowel_entries: { data: null, count: 1, error: null },
    });
    await expect(fetchEntryCounts('u1')).rejects.toThrow('fetchEntryCounts failed: denied');
  });

  it('fetchAllEntriesSince rejects when any table fails', async () => {
    mockFrom({
      food_entries: { data: [], error: null },
      water_entries: { data: [], error: null },
      bowel_entries: denied,
    });
    await expect(fetchAllEntriesSince('u1')).rejects.toThrow('fetchBowelEntries failed: denied');
  });

  it('fetchUserProfile resolves to null when the user has no profile row', async () => {
    mockFrom({ user_profiles: { data: null, error: null } });
    await expect(fetchUserProfile('u1')).resolves.toBeNull();
  });

  it('returns mapped rows on success', async () => {
    mockFrom({
      bowel_entries: {
        data: [
          {
            id: 'b1',
            timestamp: '2025-08-04T12:00:00.000Z',
            false_alarm: false,
            bristol_type: 4,
            volume: null,
            urgency: 'low',
            has_blood: false,
            pain_level: 0,
            notes: null,
            photo_storage_path: null,
          },
        ],
        error: null,
      },
    });
    await expect(fetchBowelEntries('u1')).resolves.toEqual([
      expect.objectContaining({ id: 'b1', bristolType: 4, volume: undefined }),
    ]);
  });
});
