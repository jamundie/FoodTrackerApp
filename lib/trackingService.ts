/**
 * Supabase persistence layer — all DB and storage operations.
 * TrackingContext calls these; components never import this directly.
 */
import { Buffer } from 'buffer';
import * as FileSystem from 'expo-file-system';
import { exec, execCount, execMaybe } from '@/lib/exec';
import { supabase } from '@/lib/supabase';
import { Ingredient } from '@/types/ingredient';
import {
  mapBowelEntryRow,
  mapFoodEntryRow,
  mapWaterEntryRow,
  type BowelEntryRow,
  type FoodEntryRow,
  type WaterEntryRow,
} from '@/lib/entryMappers';
import {
  FoodEntry,
  WaterEntry,
  BowelEntry,
  UserProfile,
  HealthReport,
  TrackingData,
} from '@/types/tracking';
import { generateId } from '@/utils/dateUtils';
import { encryptPhoto, decryptPhoto } from '@/utils/photoEncryption';

// ── helpers ──────────────────────────────────────────────────

const toISOString = (ts: string) => new Date(ts).toISOString();

export type EntryQueryOptions = {
  /** Inclusive lower bound on timestamp (ISO). */
  since?: string;
  /** Inclusive upper bound on timestamp (ISO) — the pagination cursor; callers dedupe by id. */
  until?: string;
  /** Page size; with `offset` selects a page of the newest-first ordering. */
  limit?: number;
  offset?: number;
};

export type EntryCounts = { food: number; water: number; bowel: number };

const EXPORT_PAGE_SIZE = 1000;

function applyWindow<
  Q extends {
    gte(column: string, value: string): Q;
    lte(column: string, value: string): Q;
    range(from: number, to: number): Q;
  },
>(query: Q, { since, until, limit, offset = 0 }: EntryQueryOptions): Q {
  let q = query;
  if (since) q = q.gte('timestamp', since);
  if (until) q = q.lte('timestamp', until);
  if (limit !== undefined) q = q.range(offset, offset + limit - 1);
  return q;
}

// ── user profile ─────────────────────────────────────────────

type UserProfileRow = {
  display_name: string | null;
  age: number | null;
  weight_kg: number | null;
  height_cm: number | null;
  daily_water_goal_ml: number | null;
  default_volume_preset_id: UserProfile['defaultVolumePresetId'] | null;
  daily_calorie_goal: number | null;
  daily_protein_goal: number | null;
  daily_carb_goal: number | null;
  daily_fat_goal: number | null;
};

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const data = await execMaybe(
    'fetchUserProfile',
    supabase.from('user_profiles').select('*').eq('id', userId).maybeSingle<UserProfileRow>(),
  );
  if (!data) return null;

  return {
    displayName: data.display_name ?? '',
    age: data.age ?? undefined,
    weightKg: data.weight_kg ?? undefined,
    heightCm: data.height_cm ?? undefined,
    dailyWaterGoalMl: data.daily_water_goal_ml ?? undefined,
    defaultVolumePresetId: data.default_volume_preset_id ?? 'glass',
    dailyCalorieGoal: data.daily_calorie_goal ?? undefined,
    dailyProteinGoal: data.daily_protein_goal ?? undefined,
    dailyCarbGoal: data.daily_carb_goal ?? undefined,
    dailyFatGoal: data.daily_fat_goal ?? undefined,
  };
}

export async function upsertUserProfile(userId: string, profile: UserProfile): Promise<void> {
  await exec(
    'upsertUserProfile',
    supabase.from('user_profiles').upsert({
      id: userId,
      display_name: profile.displayName,
      age: profile.age ?? null,
      weight_kg: profile.weightKg ?? null,
      height_cm: profile.heightCm ?? null,
      daily_water_goal_ml: profile.dailyWaterGoalMl ?? null,
      default_volume_preset_id: profile.defaultVolumePresetId,
      daily_calorie_goal: profile.dailyCalorieGoal ?? null,
      daily_protein_goal: profile.dailyProteinGoal ?? null,
      daily_carb_goal: profile.dailyCarbGoal ?? null,
      daily_fat_goal: profile.dailyFatGoal ?? null,
      updated_at: new Date().toISOString(),
    }),
  );
}

// ── food entries ─────────────────────────────────────────────

export async function fetchFoodEntries(
  userId: string,
  options: EntryQueryOptions = {},
): Promise<FoodEntry[]> {
  const entries: FoodEntryRow[] = await exec(
    'fetchFoodEntries',
    applyWindow(
      supabase
        .from('food_entries')
        .select('*, food_ingredients(*)')
        .eq('user_id', userId)
        .order('timestamp', { ascending: false })
        .order('id'),
      options,
    ),
  );

  return entries.map(mapFoodEntryRow);
}

export const insertFoodEntry = (userId: string, entry: FoodEntry) =>
  insertEntry(FOOD, userId, entry, foodEntryFields(entry));

export const deleteFoodEntry = (userId: string, entryId: string) =>
  deleteEntry(FOOD, userId, entryId);

export const updateFoodEntry = (userId: string, entry: FoodEntry) =>
  updateEntry(FOOD, userId, entry, foodEntryFields(entry));

// ── water entries ─────────────────────────────────────────────

export async function fetchWaterEntries(
  userId: string,
  options: EntryQueryOptions = {},
): Promise<WaterEntry[]> {
  const entries: WaterEntryRow[] = await exec(
    'fetchWaterEntries',
    applyWindow(
      supabase
        .from('water_entries')
        .select('*, water_ingredients(*)')
        .eq('user_id', userId)
        .order('timestamp', { ascending: false })
        .order('id'),
      options,
    ),
  );

  return entries.map(mapWaterEntryRow);
}

export const insertWaterEntry = (userId: string, entry: WaterEntry) =>
  insertEntry(WATER, userId, entry, waterEntryFields(entry));

export const deleteWaterEntry = (userId: string, entryId: string) =>
  deleteEntry(WATER, userId, entryId);

export const updateWaterEntry = (userId: string, entry: WaterEntry) =>
  updateEntry(WATER, userId, entry, waterEntryFields(entry));

// ── bowel entries ─────────────────────────────────────────────

export async function fetchBowelEntries(
  userId: string,
  options: EntryQueryOptions = {},
): Promise<BowelEntry[]> {
  const entries: BowelEntryRow[] = await exec(
    'fetchBowelEntries',
    applyWindow(
      supabase
        .from('bowel_entries')
        .select('*')
        .eq('user_id', userId)
        .order('timestamp', { ascending: false })
        .order('id'),
      options,
    ),
  );

  return entries.map(mapBowelEntryRow);
}

const bowelEntryFields = (entry: BowelEntry) => ({
  timestamp: toISOString(entry.timestamp),
  false_alarm: entry.falseAlarm,
  bristol_type: entry.bristolType ?? null,
  volume: entry.volume ?? null,
  urgency: entry.urgency,
  has_blood: entry.hasBlood,
  pain_level: entry.painLevel,
  notes: entry.notes ?? null,
  photo_storage_path: entry.photoUri ?? null,
});

export async function insertBowelEntry(userId: string, entry: BowelEntry): Promise<void> {
  await exec(
    'insertBowelEntry',
    supabase
      .from('bowel_entries')
      .insert({ id: entry.id, user_id: userId, ...bowelEntryFields(entry) }),
  );
}

export async function updateBowelEntry(userId: string, entry: BowelEntry): Promise<void> {
  await exec(
    'updateBowelEntry',
    supabase
      .from('bowel_entries')
      .update(bowelEntryFields(entry))
      .eq('id', entry.id)
      .eq('user_id', userId)
      .select('id'),
    { expectRows: true },
  );
}

export async function deleteBowelEntry(userId: string, entryId: string): Promise<void> {
  await exec(
    'deleteBowelEntry',
    supabase.from('bowel_entries').delete().eq('id', entryId).eq('user_id', userId),
  );
}

// ── counts and bulk reads ─────────────────────────────────────

/** Total rows per entry type, via head-only count queries (no row payload). */
export async function fetchEntryCounts(userId: string): Promise<EntryCounts> {
  const count = (table: 'food_entries' | 'water_entries' | 'bowel_entries') =>
    execCount(
      'fetchEntryCounts',
      supabase.from(table).select('id', { count: 'exact', head: true }).eq('user_id', userId),
    );
  const [food, water, bowel] = await Promise.all([
    count('food_entries'),
    count('water_entries'),
    count('bowel_entries'),
  ]);
  return { food, water, bowel };
}

async function loadAllPages<T>(loadPage: (offset: number) => Promise<T[]>): Promise<T[]> {
  const all: T[] = [];
  for (let offset = 0; ; offset += EXPORT_PAGE_SIZE) {
    const page = await loadPage(offset);
    all.push(...page);
    if (page.length < EXPORT_PAGE_SIZE) return all;
  }
}

/** Every entry at or after `since` (everything when omitted), paged past the API row cap. Throws on failure so exports are never silently truncated. */
export async function fetchAllEntriesSince(userId: string, since?: string): Promise<TrackingData> {
  const page = (offset: number): EntryQueryOptions => ({ since, limit: EXPORT_PAGE_SIZE, offset });
  const [foodEntries, waterEntries, bowelEntries] = await Promise.all([
    loadAllPages((offset) => fetchFoodEntries(userId, page(offset))),
    loadAllPages((offset) => fetchWaterEntries(userId, page(offset))),
    loadAllPages((offset) => fetchBowelEntries(userId, page(offset))),
  ]);
  return { foodEntries, waterEntries, bowelEntries };
}

// ── health reports ────────────────────────────────────────────

/** Invokes the generate-health-report Edge Function and returns the newly created report. */
export async function generateHealthReport(
  periodStart: string,
  periodEnd: string,
): Promise<HealthReport> {
  const data = await exec(
    'generateHealthReport',
    supabase.functions.invoke('generate-health-report', { body: { periodStart, periodEnd } }),
  );
  return mapHealthReportRow(data.report);
}

export type DetectedIngredient = {
  name: string;
  estimatedWeightG: number;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g: number;
};

/** Invokes the analyse-meal-photo Edge Function (Gemini key stays server-side). */
export async function analyseMealPhotoRemote(
  imageBase64: string,
  mimeType: string,
): Promise<DetectedIngredient[]> {
  const data = await exec(
    'Meal photo analysis',
    supabase.functions.invoke('analyse-meal-photo', { body: { imageBase64, mimeType } }),
  );
  return data.ingredients ?? [];
}

export async function fetchHealthReports(userId: string): Promise<HealthReport[]> {
  const data = await exec(
    'fetchHealthReports',
    supabase
      .from('health_reports')
      .select('*')
      .eq('user_id', userId)
      .order('period_start', { ascending: false }),
  );

  return data.map(mapHealthReportRow);
}

// ── photo storage ─────────────────────────────────────────────

/**
 * Encrypt and upload a local photo URI to the private user-photos bucket.
 * The file is AES-256-GCM encrypted on-device before leaving the app.
 * Returns the storage path (not a URL), or null on failure.
 */
export async function uploadPhoto(
  userId: string,
  entryId: string,
  localUri: string,
): Promise<string | null> {
  // Storage path has no extension — the encrypted blob is not a valid image file
  const path = `${userId}/${entryId}.enc`;

  // Read the raw image bytes as base64, then convert to ArrayBuffer
  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const binary = atob(base64);
  const plainBuffer = new ArrayBuffer(binary.length);
  const view = new Uint8Array(plainBuffer);
  for (let i = 0; i < binary.length; i++) {
    view[i] = binary.charCodeAt(i);
  }

  // Encrypt on-device — Supabase receives only opaque ciphertext
  const encryptedBuffer = await encryptPhoto(plainBuffer);

  // encryptPhoto returns quick-crypto's Buffer (typed as ArrayBufferLike internally).
  // Convert to a standard ArrayBuffer via base64 round-trip so Supabase accepts it.
  const encryptedBase64 = encryptedBuffer.toString('base64');
  const encBinary = atob(encryptedBase64);
  const uploadBuffer = new ArrayBuffer(encBinary.length);
  const uploadView = new Uint8Array(uploadBuffer);
  for (let i = 0; i < encBinary.length; i++) {
    uploadView[i] = encBinary.charCodeAt(i);
  }

  try {
    await exec(
      'uploadPhoto',
      supabase.storage.from('user-photos').upload(path, uploadBuffer, {
        contentType: 'application/octet-stream',
        upsert: true,
      }),
    );
  } catch (err) {
    console.warn(err);
    return null;
  }
  return path;
}

/** Removes an encrypted photo from storage. Best-effort: failures are logged, never thrown. */
export async function deletePhoto(storagePath: string): Promise<void> {
  try {
    await exec('deletePhoto', supabase.storage.from('user-photos').remove([storagePath]));
  } catch (err) {
    console.warn(err);
  }
}

/**
 * Download an encrypted photo, decrypt it on-device, and return a
 * local file:// URI suitable for use in an <Image> source prop.
 * Returns null if the download or decryption fails.
 */
export async function getDecryptedPhotoUri(storagePath: string): Promise<string | null> {
  // Get a short-lived signed URL to fetch the ciphertext
  let signedUrl: string;
  try {
    ({ signedUrl } = await exec(
      'getDecryptedPhotoUri',
      supabase.storage.from('user-photos').createSignedUrl(storagePath, 60),
    ));
  } catch (err) {
    console.warn(err);
    return null;
  }

  // Download ciphertext
  const response = await fetch(signedUrl);
  if (!response.ok) return null;
  const encryptedBuffer = await response.arrayBuffer();

  // Decrypt on-device — decryptPhoto returns quick-crypto's Buffer type
  let plainBuffer: Buffer;
  try {
    plainBuffer = await decryptPhoto(encryptedBuffer);
  } catch {
    console.warn('Photo decryption failed — key mismatch or corrupt data');
    return null;
  }

  // Write decrypted bytes to a temp file so <Image> can read it
  const tempUri = `${FileSystem.cacheDirectory}photo_${generateId()}.jpg`;
  const base64 = plainBuffer.toString('base64');
  await FileSystem.writeAsStringAsync(tempUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return tempUri;
}

// ── private row mappers ───────────────────────────────────────

type HealthReportRow = {
  id: string;
  period_start: string;
  period_end: string;
  generated_at: string;
  summary_stats: HealthReport['summaryStats'];
  correlations: HealthReport['correlations'];
  ai_report_text: string;
  model: string;
};

function mapHealthReportRow(row: HealthReportRow): HealthReport {
  return {
    id: row.id,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    generatedAt: row.generated_at,
    summaryStats: row.summary_stats,
    correlations: row.correlations,
    aiReportText: row.ai_report_text,
    model: row.model,
  };
}

// ── food/water entry + ingredient write paths ─────────────────

type EntryKind = {
  entryTable: 'food_entries' | 'water_entries';
  ingredientTable: 'food_ingredients' | 'water_ingredients';
  entryIdColumn: 'food_entry_id' | 'water_entry_id';
  label: 'Food' | 'Water';
  toIngredientRow: (ing: Ingredient) => Record<string, unknown>;
};

const FOOD: EntryKind = {
  entryTable: 'food_entries',
  ingredientTable: 'food_ingredients',
  entryIdColumn: 'food_entry_id',
  label: 'Food',
  toIngredientRow: (ing) => {
    const nd = ing.nutritionData;
    return {
      calories_per_100g: ing.caloriesPer100g ?? nd?.caloriesPer100g ?? null,
      protein_per_100g: nd?.proteinPer100g ?? null,
      carbs_per_100g: nd?.carbsPer100g ?? null,
      fat_per_100g: nd?.fatPer100g ?? null,
      fiber_per_100g: nd?.fiberPer100g ?? null,
      sugar_per_100g: nd?.sugarPer100g ?? null,
      salt_per_100g: nd?.saltPer100g ?? null,
      calculated_calories: ing.calculatedCalories ?? null,
      calculated_protein: ing.calculatedProtein ?? null,
      calculated_carbs: ing.calculatedCarbs ?? null,
      calculated_fat: ing.calculatedFat ?? null,
      calculated_fiber: ing.calculatedFiber ?? null,
    };
  },
};

const WATER: EntryKind = {
  entryTable: 'water_entries',
  ingredientTable: 'water_ingredients',
  entryIdColumn: 'water_entry_id',
  label: 'Water',
  toIngredientRow: (ing) => ({
    calories_per_100g: ing.caloriesPer100g ?? null,
    calculated_calories: ing.calculatedCalories ?? null,
  }),
};

const foodEntryFields = (entry: FoodEntry) => ({
  meal_name: entry.mealName,
  category: entry.category,
  timestamp: toISOString(entry.timestamp),
  total_calories: entry.totalCalories ?? null,
  total_protein: entry.totalProtein ?? null,
  total_carbs: entry.totalCarbs ?? null,
  total_fat: entry.totalFat ?? null,
  total_fiber: entry.totalFiber ?? null,
  photo_storage_path: entry.photoUri ?? null,
});

const waterEntryFields = (entry: WaterEntry) => ({
  entry_name: entry.entryName,
  timestamp: toISOString(entry.timestamp),
  volume_preset_id: entry.volumePresetId,
  volume_ml: entry.volumeMl,
  total_volume: entry.totalVolume ?? null,
});

type EntryWithIngredients = { id: string; ingredients: Ingredient[] };

const ingredientRows = (
  kind: EntryKind,
  userId: string,
  entry: EntryWithIngredients,
): Record<string, unknown>[] =>
  entry.ingredients.map((ing) => ({
    id: ing.id,
    [kind.entryIdColumn]: entry.id,
    user_id: userId,
    name: ing.name,
    amount: ing.amount,
    unit: ing.unit,
    ...kind.toIngredientRow(ing),
  }));

async function insertIngredients(
  kind: EntryKind,
  operation: string,
  userId: string,
  entry: EntryWithIngredients,
) {
  if (entry.ingredients.length === 0) return;
  await exec(
    operation,
    supabase.from(kind.ingredientTable).insert(ingredientRows(kind, userId, entry)),
  );
}

async function insertEntry(
  kind: EntryKind,
  userId: string,
  entry: EntryWithIngredients,
  fields: Record<string, unknown>,
): Promise<void> {
  await exec(
    `insert${kind.label}Entry`,
    supabase.from(kind.entryTable).insert({ id: entry.id, user_id: userId, ...fields }),
  );
  await insertIngredients(kind, `insert${kind.label}Ingredients`, userId, entry);
}

async function updateEntry(
  kind: EntryKind,
  userId: string,
  entry: EntryWithIngredients,
  fields: Record<string, unknown>,
): Promise<void> {
  await exec(
    `update${kind.label}Entry`,
    supabase
      .from(kind.entryTable)
      .update(fields)
      .eq('id', entry.id)
      .eq('user_id', userId)
      .select('id'),
    { expectRows: true },
  );

  // Replace ingredients: delete old, insert new
  await exec(
    `delete${kind.label}Ingredients`,
    supabase.from(kind.ingredientTable).delete().eq(kind.entryIdColumn, entry.id),
  );
  await insertIngredients(kind, `update${kind.label}Ingredients`, userId, entry);
}

// Ingredient rows are removed by the table's ON DELETE CASCADE.
async function deleteEntry(kind: EntryKind, userId: string, entryId: string): Promise<void> {
  await exec(
    `delete${kind.label}Entry`,
    supabase.from(kind.entryTable).delete().eq('id', entryId).eq('user_id', userId),
  );
}
