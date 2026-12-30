/**
 * Supabase persistence layer — all DB and storage operations.
 * TrackingContext calls these; components never import this directly.
 */
import { Buffer } from 'buffer';
import * as FileSystem from 'expo-file-system';
import { supabase } from '@/lib/supabase';
import { Ingredient } from '@/types/ingredient';
import {
  FoodEntry,
  WaterEntry,
  BowelEntry,
  BristolType,
  BowelUrgency,
  BowelVolume,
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

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error || !data) return null;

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
  const { error } = await supabase.from('user_profiles').upsert({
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
  });
  if (error) throw new Error(`upsertUserProfile failed: ${error.message}`);
}

// ── food entries ─────────────────────────────────────────────

export const fetchFoodEntries = (
  userId: string,
  options: EntryQueryOptions = {},
): Promise<FoodEntry[]> => loadFoodEntries(userId, options).catch(() => []);

async function loadFoodEntries(userId: string, options: EntryQueryOptions): Promise<FoodEntry[]> {
  const { data: entries, error } = await applyWindow(
    supabase
      .from('food_entries')
      .select('*, food_ingredients(*)')
      .eq('user_id', userId)
      .order('timestamp', { ascending: false })
      .order('id'),
    options,
  );

  if (error) throw new Error(`fetchFoodEntries failed: ${error.message}`);
  if (!entries) return [];

  return entries.map((row) => ({
    id: row.id,
    mealName: row.meal_name,
    category: row.category,
    timestamp: row.timestamp,
    totalCalories: row.total_calories ?? undefined,
    totalProtein: row.total_protein ?? undefined,
    totalCarbs: row.total_carbs ?? undefined,
    totalFat: row.total_fat ?? undefined,
    totalFiber: row.total_fiber ?? undefined,
    // photo_storage_path stored here; resolved to signed URL by the hook that displays it
    photoUri: row.photo_storage_path ?? undefined,
    ingredients: (row.food_ingredients as any[]).map(mapIngredientRow),
  }));
}

export async function insertFoodEntry(userId: string, entry: FoodEntry): Promise<void> {
  const { error } = await supabase.from('food_entries').insert({
    id: entry.id,
    user_id: userId,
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
  if (error) throw new Error(`insertFoodEntry failed: ${error.message}`);

  if (entry.ingredients.length > 0) {
    const { error: ingError } = await supabase
      .from('food_ingredients')
      .insert(entry.ingredients.map((ing) => mapFoodIngredientToRow(ing, userId, entry.id)));
    if (ingError) throw new Error(`insertFoodIngredients failed: ${ingError.message}`);
  }
}

export async function deleteFoodEntry(userId: string, entryId: string): Promise<void> {
  // Delete child rows first (safety net in case CASCADE is not set)
  const { error: ingError } = await supabase
    .from('food_ingredients')
    .delete()
    .eq('food_entry_id', entryId);
  if (ingError) throw new Error(`deleteFoodIngredients failed: ${ingError.message}`);
  const { error } = await supabase
    .from('food_entries')
    .delete()
    .eq('id', entryId)
    .eq('user_id', userId);
  if (error) throw new Error(`deleteFoodEntry failed: ${error.message}`);
}

export async function updateFoodEntry(userId: string, entry: FoodEntry): Promise<void> {
  const { data, error } = await supabase
    .from('food_entries')
    .update({
      meal_name: entry.mealName,
      category: entry.category,
      timestamp: toISOString(entry.timestamp),
      total_calories: entry.totalCalories ?? null,
      total_protein: entry.totalProtein ?? null,
      total_carbs: entry.totalCarbs ?? null,
      total_fat: entry.totalFat ?? null,
      total_fiber: entry.totalFiber ?? null,
      photo_storage_path: entry.photoUri ?? null,
    })
    .eq('id', entry.id)
    .eq('user_id', userId)
    .select('id');
  if (error) throw new Error(`updateFoodEntry failed: ${error.message}`);
  if (!data || data.length === 0) throw new Error('updateFoodEntry failed: no rows were updated');

  // Replace ingredients: delete old, insert new
  const { error: delError } = await supabase
    .from('food_ingredients')
    .delete()
    .eq('food_entry_id', entry.id);
  if (delError) throw new Error(`deleteFoodIngredients failed: ${delError.message}`);
  if (entry.ingredients.length > 0) {
    const { error: ingError } = await supabase
      .from('food_ingredients')
      .insert(entry.ingredients.map((ing) => mapFoodIngredientToRow(ing, userId, entry.id)));
    if (ingError) throw new Error(`updateFoodIngredients failed: ${ingError.message}`);
  }
}

// ── water entries ─────────────────────────────────────────────

export const fetchWaterEntries = (
  userId: string,
  options: EntryQueryOptions = {},
): Promise<WaterEntry[]> => loadWaterEntries(userId, options).catch(() => []);

async function loadWaterEntries(userId: string, options: EntryQueryOptions): Promise<WaterEntry[]> {
  const { data: entries, error } = await applyWindow(
    supabase
      .from('water_entries')
      .select('*, water_ingredients(*)')
      .eq('user_id', userId)
      .order('timestamp', { ascending: false })
      .order('id'),
    options,
  );

  if (error) throw new Error(`fetchWaterEntries failed: ${error.message}`);
  if (!entries) return [];

  return entries.map((row) => ({
    id: row.id,
    entryName: row.entry_name,
    timestamp: row.timestamp,
    volumePresetId: row.volume_preset_id,
    volumeMl: row.volume_ml,
    totalVolume: row.total_volume ?? undefined,
    ingredients: (row.water_ingredients as any[]).map(mapIngredientRow),
  }));
}

export async function insertWaterEntry(userId: string, entry: WaterEntry): Promise<void> {
  const { error } = await supabase.from('water_entries').insert({
    id: entry.id,
    user_id: userId,
    entry_name: entry.entryName,
    timestamp: toISOString(entry.timestamp),
    volume_preset_id: entry.volumePresetId,
    volume_ml: entry.volumeMl,
    total_volume: entry.totalVolume ?? null,
  });
  if (error) throw new Error(`insertWaterEntry failed: ${error.message}`);

  if (entry.ingredients.length > 0) {
    const { error: ingError } = await supabase
      .from('water_ingredients')
      .insert(entry.ingredients.map((ing) => mapWaterIngredientToRow(ing, userId, entry.id)));
    if (ingError) throw new Error(`insertWaterIngredients failed: ${ingError.message}`);
  }
}

export async function deleteWaterEntry(userId: string, entryId: string): Promise<void> {
  const { error: ingError } = await supabase
    .from('water_ingredients')
    .delete()
    .eq('water_entry_id', entryId);
  if (ingError) throw new Error(`deleteWaterIngredients failed: ${ingError.message}`);
  const { error } = await supabase
    .from('water_entries')
    .delete()
    .eq('id', entryId)
    .eq('user_id', userId);
  if (error) throw new Error(`deleteWaterEntry failed: ${error.message}`);
}

export async function updateWaterEntry(userId: string, entry: WaterEntry): Promise<void> {
  const { data, error } = await supabase
    .from('water_entries')
    .update({
      entry_name: entry.entryName,
      timestamp: toISOString(entry.timestamp),
      volume_preset_id: entry.volumePresetId,
      volume_ml: entry.volumeMl,
      total_volume: entry.totalVolume ?? null,
    })
    .eq('id', entry.id)
    .eq('user_id', userId)
    .select('id');
  if (error) throw new Error(`updateWaterEntry failed: ${error.message}`);
  if (!data || data.length === 0) throw new Error('updateWaterEntry failed: no rows were updated');

  const { error: delError } = await supabase
    .from('water_ingredients')
    .delete()
    .eq('water_entry_id', entry.id);
  if (delError) throw new Error(`deleteWaterIngredients failed: ${delError.message}`);
  if (entry.ingredients.length > 0) {
    const { error: ingError } = await supabase
      .from('water_ingredients')
      .insert(entry.ingredients.map((ing) => mapWaterIngredientToRow(ing, userId, entry.id)));
    if (ingError) throw new Error(`updateWaterIngredients failed: ${ingError.message}`);
  }
}

// ── bowel entries ─────────────────────────────────────────────

export const fetchBowelEntries = (
  userId: string,
  options: EntryQueryOptions = {},
): Promise<BowelEntry[]> => loadBowelEntries(userId, options).catch(() => []);

async function loadBowelEntries(userId: string, options: EntryQueryOptions): Promise<BowelEntry[]> {
  const { data: entries, error } = await applyWindow(
    supabase
      .from('bowel_entries')
      .select('*')
      .eq('user_id', userId)
      .order('timestamp', { ascending: false })
      .order('id'),
    options,
  );

  if (error) throw new Error(`fetchBowelEntries failed: ${error.message}`);
  if (!entries) return [];

  return entries.map((row) => ({
    id: row.id,
    timestamp: row.timestamp,
    falseAlarm: row.false_alarm,
    bristolType: row.bristol_type != null ? (row.bristol_type as BristolType) : undefined,
    volume: row.volume != null ? (row.volume as BowelVolume) : undefined,
    urgency: row.urgency as BowelUrgency,
    hasBlood: row.has_blood,
    painLevel: row.pain_level,
    notes: row.notes ?? undefined,
    photoUri: row.photo_storage_path ?? undefined,
  }));
}

export async function insertBowelEntry(userId: string, entry: BowelEntry): Promise<void> {
  const { error } = await supabase.from('bowel_entries').insert({
    id: entry.id,
    user_id: userId,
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
  if (error) throw new Error(`insertBowelEntry failed: ${error.message}`);
}

// ── counts and bulk reads ─────────────────────────────────────

/** Total rows per entry type, via head-only count queries (no row payload). Failed counts resolve to 0. */
export async function fetchEntryCounts(userId: string): Promise<EntryCounts> {
  const count = async (table: 'food_entries' | 'water_entries' | 'bowel_entries') => {
    const { count: total, error } = await supabase
      .from(table)
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId);
    return error ? 0 : (total ?? 0);
  };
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
    loadAllPages((offset) => loadFoodEntries(userId, page(offset))),
    loadAllPages((offset) => loadWaterEntries(userId, page(offset))),
    loadAllPages((offset) => loadBowelEntries(userId, page(offset))),
  ]);
  return { foodEntries, waterEntries, bowelEntries };
}

// ── health reports ────────────────────────────────────────────

/** Invokes the generate-health-report Edge Function and returns the newly created report. */
export async function generateHealthReport(
  periodStart: string,
  periodEnd: string,
): Promise<HealthReport> {
  const { data, error } = await supabase.functions.invoke('generate-health-report', {
    body: { periodStart, periodEnd },
  });
  if (error)
    throw new Error(`generateHealthReport failed: ${await extractFunctionErrorMessage(error)}`);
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
  const { data, error } = await supabase.functions.invoke('analyse-meal-photo', {
    body: { imageBase64, mimeType },
  });
  if (error) throw new Error(await extractFunctionErrorMessage(error));
  return data.ingredients ?? [];
}

// FunctionsHttpError.message is always the generic "non-2xx" text; the real reason is in the response body (error.context).
async function extractFunctionErrorMessage(error: {
  message: string;
  context?: unknown;
}): Promise<string> {
  const res = error.context as Response | undefined;
  if (!res || typeof res.status !== 'number') return error.message;
  try {
    const body = await res.json();
    // Our handler returns { error }; @supabase/server auth failures return { message }
    if (typeof body?.error === 'string') return body.error;
    if (typeof body?.message === 'string') return body.message;
  } catch {
    // Body wasn't JSON (e.g. gateway 404/401 text) — fall through to status
  }
  return `${error.message} (HTTP ${res.status})`;
}

export async function fetchHealthReports(userId: string): Promise<HealthReport[]> {
  const { data, error } = await supabase
    .from('health_reports')
    .select('*')
    .eq('user_id', userId)
    .order('period_start', { ascending: false });

  if (error || !data) return [];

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

  const { error } = await supabase.storage.from('user-photos').upload(path, uploadBuffer, {
    contentType: 'application/octet-stream',
    upsert: true,
  });

  if (error) {
    console.warn('Photo upload failed:', error.message);
    return null;
  }
  return path;
}

/** Removes an encrypted photo from storage. Best-effort: failures are logged, never thrown. */
export async function deletePhoto(storagePath: string): Promise<void> {
  const { error } = await supabase.storage.from('user-photos').remove([storagePath]);
  if (error) console.warn('Photo delete failed:', error.message);
}

/**
 * Download an encrypted photo, decrypt it on-device, and return a
 * local file:// URI suitable for use in an <Image> source prop.
 * Returns null if the download or decryption fails.
 */
export async function getDecryptedPhotoUri(storagePath: string): Promise<string | null> {
  // Get a short-lived signed URL to fetch the ciphertext
  const { data, error: urlError } = await supabase.storage
    .from('user-photos')
    .createSignedUrl(storagePath, 60);

  if (urlError || !data) return null;

  // Download ciphertext
  const response = await fetch(data.signedUrl);
  if (!response.ok) return null;
  const encryptedBuffer = await response.arrayBuffer();

  // Decrypt on-device — decryptPhoto returns quick-crypto's Buffer type
  let plainBuffer: any;
  try {
    plainBuffer = await decryptPhoto(encryptedBuffer);
  } catch {
    console.warn('Photo decryption failed — key mismatch or corrupt data');
    return null;
  }

  // Write decrypted bytes to a temp file so <Image> can read it
  const tempUri = `${FileSystem.cacheDirectory}photo_${generateId()}.jpg`;
  const base64 = Buffer.from(plainBuffer as Buffer).toString('base64');
  await FileSystem.writeAsStringAsync(tempUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return tempUri;
}

// ── private row mappers ───────────────────────────────────────

function mapHealthReportRow(row: any): HealthReport {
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

function mapIngredientRow(row: any): Ingredient {
  const nd = {
    caloriesPer100g: row.calories_per_100g ?? undefined,
    proteinPer100g: row.protein_per_100g ?? undefined,
    carbsPer100g: row.carbs_per_100g ?? undefined,
    fatPer100g: row.fat_per_100g ?? undefined,
    fiberPer100g: row.fiber_per_100g ?? undefined,
    sugarPer100g: row.sugar_per_100g ?? undefined,
    saltPer100g: row.salt_per_100g ?? undefined,
  };
  const hasNutrition = nd.caloriesPer100g !== undefined;
  return {
    id: row.id,
    name: row.name,
    amount: Number(row.amount),
    unit: row.unit,
    nutritionData: hasNutrition ? nd : undefined,
    caloriesPer100g: nd.caloriesPer100g,
    calculatedCalories: row.calculated_calories ?? undefined,
    calculatedProtein: row.calculated_protein ?? undefined,
    calculatedCarbs: row.calculated_carbs ?? undefined,
    calculatedFat: row.calculated_fat ?? undefined,
    calculatedFiber: row.calculated_fiber ?? undefined,
  };
}

function mapFoodIngredientToRow(ing: Ingredient, userId: string, entryId: string) {
  const nd = ing.nutritionData;
  return {
    id: ing.id,
    food_entry_id: entryId,
    user_id: userId,
    name: ing.name,
    amount: ing.amount,
    unit: ing.unit,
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
    nutrition_source: null, // populated by future Gemini hook
  };
}

function mapWaterIngredientToRow(ing: Ingredient, userId: string, entryId: string) {
  return {
    id: ing.id,
    water_entry_id: entryId,
    user_id: userId,
    name: ing.name,
    amount: ing.amount,
    unit: ing.unit,
    calories_per_100g: ing.caloriesPer100g ?? null,
    calculated_calories: ing.calculatedCalories ?? null,
  };
}
