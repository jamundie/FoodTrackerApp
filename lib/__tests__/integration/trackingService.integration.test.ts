/**
 * @jest-environment node
 */
import * as service from '@/lib/trackingService';
import { ServiceError } from '@/lib/exec';
import type { BowelEntry, FoodEntry, UserProfile, WaterEntry } from '@/types/tracking';
import { USERS, adminClient, removeRows, signInApp } from './fixtures';

const alice = USERS.alice.id;
const bob = USERS.bob.id;
const carol = USERS.carol.id;

const ids = (entries: { id: string }[]) => entries.map((e) => e.id);

// Postgres returns timestamptz as "...+00:00", so compare the instant rather than the string.
const expectStoredAs = <T extends { timestamp: string }>(stored: T | undefined, expected: T) => {
  expect(stored).toBeDefined();
  expect(new Date(stored!.timestamp).toISOString()).toBe(expected.timestamp);
  expect(stored).toMatchObject({ ...expected, timestamp: stored!.timestamp });
};

const foodEntry = (id: string, overrides: Partial<FoodEntry> = {}): FoodEntry => ({
  id,
  mealName: 'Test meal',
  category: 'Lunch',
  timestamp: '2025-06-01T12:00:00.000Z',
  totalCalories: 300,
  totalProtein: 10,
  totalCarbs: 40,
  totalFat: 8,
  totalFiber: 3,
  ingredients: [
    {
      id: `${id}-ing-1`,
      name: 'Rice',
      amount: 100,
      unit: 'g',
      caloriesPer100g: 130,
      nutritionData: {
        caloriesPer100g: 130,
        proteinPer100g: 2.7,
        carbsPer100g: 28,
        fatPer100g: 0.3,
        fiberPer100g: 0.4,
      },
      calculatedCalories: 130,
      calculatedProtein: 2.7,
      calculatedCarbs: 28,
      calculatedFat: 0.3,
      calculatedFiber: 0.4,
    },
  ],
  ...overrides,
});

const waterEntry = (id: string, overrides: Partial<WaterEntry> = {}): WaterEntry => ({
  id,
  entryName: 'Test water',
  timestamp: '2025-06-01T09:00:00.000Z',
  volumePresetId: 'glass',
  volumeMl: 250,
  totalVolume: 270,
  ingredients: [
    {
      id: `${id}-ing-1`,
      name: 'Squash',
      amount: 20,
      unit: 'ml',
      caloriesPer100g: 40,
      calculatedCalories: 8,
    },
  ],
  ...overrides,
});

const bowelEntry = (id: string, overrides: Partial<BowelEntry> = {}): BowelEntry => ({
  id,
  timestamp: '2025-06-01T10:00:00.000Z',
  falseAlarm: false,
  bristolType: 4,
  volume: 'average',
  urgency: 'mild',
  hasBlood: false,
  painLevel: 2,
  notes: 'Test',
  ...overrides,
});

const created: Record<'food_entries' | 'water_entries' | 'bowel_entries', string[]> = {
  food_entries: [],
  water_entries: [],
  bowel_entries: [],
};
const track = (table: keyof typeof created, id: string) => {
  created[table].push(id);
  return id;
};

beforeAll(() => signInApp(USERS.alice));

afterEach(async () => {
  for (const table of Object.keys(created) as (keyof typeof created)[]) {
    if (created[table].length) await removeRows(table, created[table].splice(0));
  }
});

describe('food entries', () => {
  it('round-trips an entry with its ingredients and macros', async () => {
    const entry = foodEntry(track('food_entries', 'it-food-roundtrip'));
    await service.insertFoodEntry(alice, entry);

    const stored = (await service.fetchFoodEntries(alice)).find((e) => e.id === entry.id);

    expectStoredAs(stored, entry);
  });

  it('persists an edit to the entry and replaces its ingredients (regression for #24)', async () => {
    const entry = foodEntry(track('food_entries', 'it-food-update'));
    await service.insertFoodEntry(alice, entry);

    await service.updateFoodEntry(alice, {
      ...entry,
      mealName: 'Renamed',
      totalCalories: 999,
      ingredients: [{ id: 'it-food-update-ing-2', name: 'Beans', amount: 50, unit: 'g' }],
    });

    const stored = (await service.fetchFoodEntries(alice)).find((e) => e.id === entry.id);
    expect(stored?.mealName).toBe('Renamed');
    expect(stored?.totalCalories).toBe(999);
    expect(ids(stored!.ingredients)).toEqual(['it-food-update-ing-2']);
  });

  it('rejects updating an entry that does not exist', async () => {
    await expect(service.updateFoodEntry(alice, foodEntry('it-food-missing'))).rejects.toThrow(
      ServiceError,
    );
  });

  it('deletes the entry and cascades to its ingredients', async () => {
    const entry = foodEntry(track('food_entries', 'it-food-delete'));
    await service.insertFoodEntry(alice, entry);

    await service.deleteFoodEntry(alice, entry.id);

    expect(ids(await service.fetchFoodEntries(alice))).not.toContain(entry.id);
    const { data } = await adminClient()
      .from('food_ingredients')
      .select('id')
      .eq('food_entry_id', entry.id);
    expect(data).toEqual([]);
  });

  it('rejects a duplicate id', async () => {
    const entry = foodEntry(track('food_entries', 'it-food-dupe'));
    await service.insertFoodEntry(alice, entry);

    await expect(service.insertFoodEntry(alice, entry)).rejects.toThrow(ServiceError);
  });
});

describe('water entries', () => {
  it('round-trips an entry with its ingredients', async () => {
    const entry = waterEntry(track('water_entries', 'it-water-roundtrip'));
    await service.insertWaterEntry(alice, entry);

    const stored = (await service.fetchWaterEntries(alice)).find((e) => e.id === entry.id);

    expectStoredAs(stored, entry);
  });

  it('persists an edit and replaces ingredients (regression for #24)', async () => {
    const entry = waterEntry(track('water_entries', 'it-water-update'));
    await service.insertWaterEntry(alice, entry);

    await service.updateWaterEntry(alice, {
      ...entry,
      entryName: 'Renamed',
      volumePresetId: 'pint',
      volumeMl: 568,
      totalVolume: 568,
      ingredients: [],
    });

    const stored = (await service.fetchWaterEntries(alice)).find((e) => e.id === entry.id);
    expect(stored).toMatchObject({
      entryName: 'Renamed',
      volumePresetId: 'pint',
      volumeMl: 568,
      ingredients: [],
    });
  });

  it('deletes the entry and cascades to its ingredients', async () => {
    const entry = waterEntry(track('water_entries', 'it-water-delete'));
    await service.insertWaterEntry(alice, entry);

    await service.deleteWaterEntry(alice, entry.id);

    expect(ids(await service.fetchWaterEntries(alice))).not.toContain(entry.id);
    const { data } = await adminClient()
      .from('water_ingredients')
      .select('id')
      .eq('water_entry_id', entry.id);
    expect(data).toEqual([]);
  });
});

describe('bowel entries', () => {
  it('round-trips an entry', async () => {
    const entry = bowelEntry(track('bowel_entries', 'it-bowel-roundtrip'));
    await service.insertBowelEntry(alice, entry);

    const stored = (await service.fetchBowelEntries(alice)).find((e) => e.id === entry.id);

    expectStoredAs(stored, entry);
  });

  it('persists an edit (regression for the missing UPDATE policy)', async () => {
    const entry = bowelEntry(track('bowel_entries', 'it-bowel-update'));
    await service.insertBowelEntry(alice, entry);

    await service.updateBowelEntry(alice, {
      ...entry,
      hasBlood: true,
      painLevel: 8,
      notes: undefined,
    });

    const stored = (await service.fetchBowelEntries(alice)).find((e) => e.id === entry.id);
    expect(stored).toMatchObject({ hasBlood: true, painLevel: 8, notes: undefined });
  });

  it('stores a false alarm without a bristol type', async () => {
    const entry = bowelEntry(track('bowel_entries', 'it-bowel-false-alarm'), {
      falseAlarm: true,
      bristolType: undefined,
      volume: undefined,
    });
    await service.insertBowelEntry(alice, entry);

    const stored = (await service.fetchBowelEntries(alice)).find((e) => e.id === entry.id);

    expect(stored?.falseAlarm).toBe(true);
    expect(stored?.bristolType).toBeUndefined();
  });

  it('rejects values the table constraints forbid', async () => {
    const bad = bowelEntry(track('bowel_entries', 'it-bowel-bad'), { bristolType: 9 as never });

    await expect(service.insertBowelEntry(alice, bad)).rejects.toThrow(ServiceError);
  });

  it('deletes an entry', async () => {
    const entry = bowelEntry(track('bowel_entries', 'it-bowel-delete'));
    await service.insertBowelEntry(alice, entry);

    await service.deleteBowelEntry(alice, entry.id);

    expect(ids(await service.fetchBowelEntries(alice))).not.toContain(entry.id);
  });
});

describe('seeded dataset and windows', () => {
  it('returns the newest entries first, ties broken by id', async () => {
    const food = await service.fetchFoodEntries(alice, {
      since: '2025-03-01T00:00:00Z',
      until: '2025-03-31T00:00:00Z',
    });

    expect(ids(food)).toEqual(['f-alice-4', 'f-alice-2', 'f-alice-3', 'f-alice-1']);
  });

  it('applies the since and until bounds inclusively', async () => {
    const food = await service.fetchFoodEntries(alice, {
      since: '2025-03-02T12:30:00Z',
      until: '2025-03-02T12:30:00Z',
    });

    expect(ids(food)).toEqual(['f-alice-2', 'f-alice-3']);
  });

  it('pages through the seeded entries without gaps or duplicates, even across a timestamp tie', async () => {
    const window = { since: '2025-03-01T00:00:00Z', until: '2025-03-31T00:00:00Z' };
    const seen: string[] = [];
    for (let offset = 0; ; offset += 1) {
      const page = await service.fetchFoodEntries(alice, { ...window, limit: 1, offset });
      if (page.length === 0) break;
      seen.push(...ids(page));
    }

    expect(seen).toEqual(['f-alice-4', 'f-alice-2', 'f-alice-3', 'f-alice-1']);
  });

  it('pages water and bowel entries with limit and offset', async () => {
    const water = await service.fetchWaterEntries(alice, {
      since: '2025-03-01T00:00:00Z',
      until: '2025-03-31T00:00:00Z',
      limit: 2,
      offset: 1,
    });
    const bowel = await service.fetchBowelEntries(alice, {
      since: '2025-03-01T00:00:00Z',
      until: '2025-03-31T00:00:00Z',
      limit: 2,
      offset: 0,
    });

    expect(ids(water)).toEqual(['w-alice-2', 'w-alice-1']);
    expect(ids(bowel)).toEqual(['b-alice-3', 'b-alice-2']);
  });

  it('counts rows per entry type with head-only queries', async () => {
    expect(await service.fetchEntryCounts(alice)).toEqual({ food: 4, water: 3, bowel: 3 });
  });
});

describe('fetchAllEntriesSince', () => {
  it('returns everything for a user when no cutoff is given', async () => {
    const all = await service.fetchAllEntriesSince(alice);

    expect(ids(all.foodEntries)).toHaveLength(4);
    expect(ids(all.waterEntries)).toHaveLength(3);
    expect(ids(all.bowelEntries)).toHaveLength(3);
  });

  it('only returns entries at or after the cutoff', async () => {
    const all = await service.fetchAllEntriesSince(alice, '2025-03-02T12:30:00Z');

    expect(ids(all.foodEntries)).toEqual(['f-alice-4', 'f-alice-2', 'f-alice-3']);
    expect(ids(all.bowelEntries)).toEqual(['b-alice-3']);
  });

  it('pages past the 1000-row export page size without truncating or duplicating', async () => {
    await signInApp(USERS.carol);
    try {
      const all = await service.fetchAllEntriesSince(carol);

      expect(all.bowelEntries).toHaveLength(1050);
      expect(new Set(ids(all.bowelEntries)).size).toBe(1050);
    } finally {
      await signInApp(USERS.alice);
    }
  });
});

describe('user profile', () => {
  it('reads the seeded profile', async () => {
    expect(await service.fetchUserProfile(alice)).toMatchObject({
      displayName: 'Alice',
      age: 34,
      weightKg: 62.5,
      dailyCalorieGoal: 2100,
    });
  });

  it('upserts changes and clears optional fields back to null', async () => {
    const original = (await service.fetchUserProfile(alice))!;
    const edited: UserProfile = { ...original, displayName: 'Alice B', age: undefined };
    try {
      await service.upsertUserProfile(alice, edited);

      const stored = await service.fetchUserProfile(alice);
      expect(stored?.displayName).toBe('Alice B');
      expect(stored?.age).toBeUndefined();
    } finally {
      await service.upsertUserProfile(alice, original);
    }
  });
});

describe('health reports', () => {
  it('lists only the signed-in user reports', async () => {
    const reports = await service.fetchHealthReports(alice);

    expect(reports.map((r) => r.aiReportText)).toEqual(['Alice report']);
  });
});

describe('photo storage', () => {
  const path = `${alice}/it-photo.enc`;

  afterEach(() => service.deletePhoto(path));

  it('uploads under the user folder, then downloads the same bytes', async () => {
    const FileSystem = jest.requireMock('expo-file-system');
    const original = Buffer.from('not really a jpeg');
    FileSystem.readAsStringAsync.mockResolvedValue(original.toString('base64'));

    expect(await service.uploadPhoto(alice, 'it-photo', 'file:///local.jpg')).toBe(path);

    const uri = await service.getDecryptedPhotoUri(path);
    expect(uri).toMatch(/^file:\/\/\/cache\/photo_.*\.jpg$/);
    expect(FileSystem.writeAsStringAsync).toHaveBeenLastCalledWith(
      uri,
      original.toString('base64'),
      {
        encoding: 'base64',
      },
    );
  });

  it('refuses to upload into another user folder', async () => {
    const FileSystem = jest.requireMock('expo-file-system');
    FileSystem.readAsStringAsync.mockResolvedValue(Buffer.from('x').toString('base64'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(await service.uploadPhoto(bob, 'it-photo-bob', 'file:///local.jpg')).toBeNull();
    warn.mockRestore();

    const { data } = await adminClient().storage.from('user-photos').list(bob);
    expect(data?.map((f) => f.name)).not.toContain('it-photo-bob.enc');
  });
});

describe('photo re-upload', () => {
  const path = `${alice}/it-photo-reupload.enc`;

  afterEach(() => service.deletePhoto(path));

  it('replaces the stored photo when an entry is edited with a new one', async () => {
    const FileSystem = jest.requireMock('expo-file-system');
    FileSystem.readAsStringAsync.mockResolvedValueOnce(Buffer.from('first').toString('base64'));
    await service.uploadPhoto(alice, 'it-photo-reupload', 'file:///a.jpg');
    FileSystem.readAsStringAsync.mockResolvedValueOnce(Buffer.from('second').toString('base64'));

    expect(await service.uploadPhoto(alice, 'it-photo-reupload', 'file:///b.jpg')).toBe(path);

    const { data } = await adminClient().storage.from('user-photos').download(path);
    expect(await data!.text()).toBe('second');
  });
});
