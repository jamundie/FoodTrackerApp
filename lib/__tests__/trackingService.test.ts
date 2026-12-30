import { supabase } from '@/lib/supabase';
import type { BowelEntry, FoodEntry, WaterEntry } from '@/types/tracking';

jest.mock('@/utils/photoEncryption', () => ({ encryptPhoto: jest.fn(), decryptPhoto: jest.fn() }));

const {
  updateFoodEntry,
  updateWaterEntry,
  deleteFoodEntry,
  deleteWaterEntry,
  updateBowelEntry,
  deleteBowelEntry,
  insertBowelEntry,
  insertFoodEntry,
  insertWaterEntry,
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

describe('trackingService food/water write payloads', () => {
  const ingredient = {
    id: 'i1',
    name: 'Oats',
    amount: 40,
    unit: 'g' as const,
    caloriesPer100g: 370,
    nutritionData: { caloriesPer100g: 370, proteinPer100g: 13 },
    calculatedCalories: 148,
    calculatedProtein: 5,
  };

  const capture = () => {
    const calls: { table: string; method: string; payload: unknown }[] = [];
    (supabase.from as jest.Mock).mockImplementation((table: string) => {
      const builder: Record<string, jest.Mock> = {};
      for (const method of ['insert', 'update', 'delete'])
        builder[method] = jest.fn().mockImplementation((payload?: unknown) => {
          calls.push({ table, method, payload });
          return builder;
        });
      builder.eq = jest.fn().mockReturnValue(builder);
      builder.select = jest.fn().mockReturnValue(builder);
      (builder as unknown as PromiseLike<Result>).then = ((resolve: (r: Result) => unknown) =>
        resolve({ data: [{ id: 'x' }], error: null })) as never;
      return builder;
    });
    return calls;
  };

  it('inserts a food entry then its ingredients with macro columns and the food_entry_id link', async () => {
    const calls = capture();
    await insertFoodEntry('u1', { ...food, ingredients: [ingredient] });

    expect(calls.map((c) => `${c.method} ${c.table}`)).toEqual([
      'insert food_entries',
      'insert food_ingredients',
    ]);
    expect(calls[0].payload).toMatchObject({ id: 'f1', user_id: 'u1', meal_name: 'Lunch' });
    expect(calls[1].payload).toEqual([
      expect.objectContaining({
        id: 'i1',
        food_entry_id: 'f1',
        user_id: 'u1',
        name: 'Oats',
        calories_per_100g: 370,
        protein_per_100g: 13,
        calculated_protein: 5,
      }),
    ]);
  });

  it('inserts water ingredients with only the water columns and the water_entry_id link', async () => {
    const calls = capture();
    await insertWaterEntry('u1', { ...water, ingredients: [ingredient] });

    expect(calls.map((c) => `${c.method} ${c.table}`)).toEqual([
      'insert water_entries',
      'insert water_ingredients',
    ]);
    const [row] = calls[1].payload as Record<string, unknown>[];
    expect(row).toMatchObject({ water_entry_id: 'w1', user_id: 'u1', calories_per_100g: 370 });
    expect(row).not.toHaveProperty('food_entry_id');
    expect(row).not.toHaveProperty('protein_per_100g');
  });

  it('skips the ingredient insert when there are none', async () => {
    const calls = capture();
    await insertWaterEntry('u1', water);
    expect(calls.map((c) => c.table)).toEqual(['water_entries']);
  });

  it('replaces ingredients on update: update parent, delete old, insert new', async () => {
    const calls = capture();
    await updateFoodEntry('u1', { ...food, ingredients: [ingredient] });

    expect(calls.map((c) => `${c.method} ${c.table}`)).toEqual([
      'update food_entries',
      'delete food_ingredients',
      'insert food_ingredients',
    ]);
    expect(calls[0].payload).not.toHaveProperty('id');
    expect(calls[0].payload).not.toHaveProperty('user_id');
  });
});

describe('trackingService bowel update/delete', () => {
  const bowel: BowelEntry = {
    id: 'b1',
    timestamp: '2025-08-04T12:00:00.000Z',
    falseAlarm: false,
    bristolType: 4,
    volume: 'average',
    urgency: 'mild',
    hasBlood: false,
    painLevel: 2,
    notes: 'ok',
  };

  it('throws when updateBowelEntry matches no rows (RLS blocks the update)', async () => {
    mockFrom({ bowel_entries: { data: [], error: null } });
    await expect(updateBowelEntry('u1', bowel)).rejects.toThrow(
      'updateBowelEntry failed: no rows matched',
    );
  });

  it('throws when updateBowelEntry returns an error', async () => {
    mockFrom({ bowel_entries: { data: null, error: { message: 'denied' } } });
    await expect(updateBowelEntry('u1', bowel)).rejects.toThrow('updateBowelEntry failed: denied');
  });

  it('updates the entry columns without touching id or user_id, scoped to the owner', async () => {
    const update = jest.fn();
    const eq = jest.fn();
    const builder: Record<string, jest.Mock> = { update, eq, select: jest.fn() };
    update.mockReturnValue(builder);
    eq.mockReturnValue(builder);
    builder.select.mockResolvedValue({ data: [{ id: 'b1' }], error: null });
    (supabase.from as jest.Mock).mockReturnValue(builder);

    await updateBowelEntry('u1', bowel);

    expect(supabase.from).toHaveBeenCalledWith('bowel_entries');
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ bristol_type: 4, volume: 'average', urgency: 'mild', notes: 'ok' }),
    );
    expect(update.mock.calls[0][0]).not.toHaveProperty('id');
    expect(update.mock.calls[0][0]).not.toHaveProperty('user_id');
    expect(eq).toHaveBeenCalledWith('id', 'b1');
    expect(eq).toHaveBeenCalledWith('user_id', 'u1');
  });

  it('deleteBowelEntry throws on failure and resolves on success', async () => {
    mockFrom({ bowel_entries: { error: { message: 'denied' } } });
    await expect(deleteBowelEntry('u1', 'b1')).rejects.toThrow('deleteBowelEntry failed: denied');
    mockFrom({ bowel_entries: ok });
    await expect(deleteBowelEntry('u1', 'b1')).resolves.toBeUndefined();
  });

  it('insertBowelEntry still sends id and user_id', async () => {
    const insert = jest.fn().mockResolvedValue({ error: null });
    (supabase.from as jest.Mock).mockReturnValue({ insert });
    await insertBowelEntry('u1', bowel);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ id: 'b1', user_id: 'u1' }));
  });
});
