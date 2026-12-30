import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  ReactNode,
} from 'react';
import { TrackingData, FoodEntry, WaterEntry, BowelEntry, UserProfile } from '@/types/tracking';
import { useAuth } from './AuthContext';
import {
  fetchFoodEntries,
  fetchWaterEntries,
  fetchBowelEntries,
  fetchEntryCounts,
  fetchUserProfile,
  insertFoodEntry,
  insertWaterEntry,
  insertBowelEntry,
  upsertUserProfile,
  uploadPhoto,
  deletePhoto,
  deleteFoodEntry as svcDeleteFoodEntry,
  deleteWaterEntry as svcDeleteWaterEntry,
  updateFoodEntry as svcUpdateFoodEntry,
  updateWaterEntry as svcUpdateWaterEntry,
} from '@/lib/trackingService';
import type { EntryCounts } from '@/lib/trackingService';
import { getLookbackStart } from '@/utils/dateUtils';

/** Entries from this many days back are loaded up front; older ones are paged in on demand. */
export const INITIAL_LOAD_DAYS = 30;
export const PAGE_SIZE = 20;

export type EntryType = 'food' | 'water' | 'bowel';

const DATA_KEY = {
  food: 'foodEntries',
  water: 'waterEntries',
  bowel: 'bowelEntries',
} as const;

const FETCHERS = {
  food: fetchFoodEntries,
  water: fetchWaterEntries,
  bowel: fetchBowelEntries,
} as const;

const EMPTY_COUNTS: EntryCounts = { food: 0, water: 0, bowel: 0 };
const NOT_LOADING: Record<EntryType, boolean> = { food: false, water: false, bowel: false };

const DEFAULT_USER_PROFILE: UserProfile = {
  displayName: '',
  defaultVolumePresetId: 'glass',
};

const isLocalPhotoUri = (uri: string) => uri.startsWith('file://') || uri.startsWith('content://');

// Entries with a device-local photo get it encrypted and uploaded; the URI is replaced by the storage path (undefined if the upload fails).
async function withUploadedPhoto<T extends { id: string; photoUri?: string }>(
  userId: string,
  entry: T,
): Promise<T> {
  if (!entry.photoUri || !isLocalPhotoUri(entry.photoUri)) return entry;
  const storagePath = await uploadPhoto(userId, entry.id, entry.photoUri);
  return { ...entry, photoUri: storagePath ?? undefined };
}

const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Unknown error');

const EMPTY_DATA: TrackingData = { foodEntries: [], waterEntries: [], bowelEntries: [] };

type TrackingContextValue = {
  data: TrackingData;
  userProfile: UserProfile;
  loading: boolean;
  /** Set when the initial load or a "Load more" page fails; cleared on the next success. */
  loadError: string | null;
  retryLoad: () => void;
  /** Total entries stored per type, including ones not yet loaded into `data`. */
  counts: EntryCounts;
  hasMore: Record<EntryType, boolean>;
  loadingMore: Record<EntryType, boolean>;
  loadMore: (type: EntryType) => Promise<void>;
  addFoodEntry: (foodEntry: FoodEntry) => Promise<void>;
  addWaterEntry: (waterEntry: WaterEntry) => Promise<void>;
  addBowelEntry: (bowelEntry: BowelEntry) => Promise<void>;
  updateUserProfile: (profile: UserProfile) => Promise<void>;
  deleteFoodEntry: (id: string) => Promise<void>;
  deleteWaterEntry: (id: string) => Promise<void>;
  updateFoodEntry: (entry: FoodEntry) => Promise<void>;
  updateWaterEntry: (entry: WaterEntry) => Promise<void>;
};

const TrackingContext = createContext<TrackingContextValue | undefined>(undefined);

export const TrackingProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [data, setData] = useState<TrackingData>(EMPTY_DATA);
  const [userProfile, setUserProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [totals, setTotals] = useState<EntryCounts>(EMPTY_COUNTS);
  const [loadingMore, setLoadingMore] = useState(NOT_LOADING);
  const dataRef = useRef(data);
  dataRef.current = data;
  // Oldest timestamp fetched from the server per type; the next page starts here.
  const cursors = useRef<Record<EntryType, string | null>>({
    food: null,
    water: null,
    bowel: null,
  });
  const loadingMoreRef = useRef(NOT_LOADING);

  const userId = user?.id ?? null;

  // Load all data when user signs in; clear when they sign out.
  // Depend on userId (string | null) rather than the user object to avoid
  // re-running when the auth provider returns a new object reference.
  useEffect(() => {
    if (!userId) {
      setData(EMPTY_DATA);
      setUserProfile(DEFAULT_USER_PROFILE);
      setTotals(EMPTY_COUNTS);
      setLoadError(null);
      cursors.current = { food: null, water: null, bowel: null };
      return;
    }

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setLoadError(null);
      const since = getLookbackStart(INITIAL_LOAD_DAYS).toISOString();
      try {
        const [foodEntries, waterEntries, bowelEntries, profile, entryCounts] = await Promise.all([
          fetchFoodEntries(userId, { since }),
          fetchWaterEntries(userId, { since }),
          fetchBowelEntries(userId, { since }),
          fetchUserProfile(userId),
          fetchEntryCounts(userId),
        ]);
        if (cancelled) return;
        cursors.current = { food: since, water: since, bowel: since };
        setData({ foodEntries, waterEntries, bowelEntries });
        setTotals(entryCounts);
        if (profile) setUserProfile(profile);
      } catch (err) {
        if (cancelled) return;
        console.error('[TrackingContext] load:', err);
        setLoadError(errorMessage(err));
      }
      setLoading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey]);

  const retryLoad = useCallback(() => setReloadKey((key) => key + 1), []);

  const loadMore = useCallback(
    async (type: EntryType) => {
      const cursor = cursors.current[type];
      if (!userId || !cursor || loadingMoreRef.current[type]) return;

      const setBusy = (busy: boolean) => {
        loadingMoreRef.current = { ...loadingMoreRef.current, [type]: busy };
        setLoadingMore(loadingMoreRef.current);
      };

      setBusy(true);
      try {
        const key = DATA_KEY[type];
        const loaded = dataRef.current[key] as { id: string; timestamp: string }[];
        const cursorTime = new Date(cursor).getTime();
        // `until` is inclusive, so entries already loaded at the cursor timestamp come back too.
        const atCursor = loaded.filter(
          (e) => new Date(e.timestamp).getTime() === cursorTime,
        ).length;
        const page = (await FETCHERS[type](userId, {
          until: cursor,
          limit: PAGE_SIZE + atCursor,
        })) as typeof loaded;
        setLoadError(null);
        if (page.length === 0) return;

        cursors.current = { ...cursors.current, [type]: page[page.length - 1].timestamp };
        setData((prev) => {
          const existing = prev[key] as typeof loaded;
          const seen = new Set(existing.map((e) => e.id));
          const fresh = page.filter((e) => !seen.has(e.id));
          return { ...prev, [key]: [...existing, ...fresh] };
        });
      } catch (err) {
        console.error('[TrackingContext] loadMore:', err);
        setLoadError(errorMessage(err));
      } finally {
        setBusy(false);
      }
    },
    [userId],
  );

  const counts: EntryCounts = {
    food: Math.max(totals.food, data.foodEntries.length),
    water: Math.max(totals.water, data.waterEntries.length),
    bowel: Math.max(totals.bowel, data.bowelEntries.length),
  };
  const hasMore: Record<EntryType, boolean> = {
    food: totals.food > data.foodEntries.length,
    water: totals.water > data.waterEntries.length,
    bowel: totals.bowel > data.bowelEntries.length,
  };

  const addFoodEntry = useCallback(
    async (entry: FoodEntry) => {
      if (!userId) return;

      const persistedEntry = await withUploadedPhoto(userId, entry);

      // Persist first — then update local state so load() cannot race and overwrite
      await insertFoodEntry(userId, persistedEntry);
      setData((prev) => ({
        ...prev,
        foodEntries: [persistedEntry, ...prev.foodEntries],
      }));
      setTotals((prev) => ({ ...prev, food: prev.food + 1 }));
    },
    [userId],
  );

  const addWaterEntry = useCallback(
    async (entry: WaterEntry) => {
      if (!userId) return;

      setData((prev) => ({
        ...prev,
        waterEntries: [entry, ...prev.waterEntries],
      }));
      setTotals((prev) => ({ ...prev, water: prev.water + 1 }));

      try {
        await insertWaterEntry(userId, entry);
      } catch (err) {
        console.error('[TrackingContext] addWaterEntry:', err);
        setData((prev) => ({
          ...prev,
          waterEntries: prev.waterEntries.filter((e) => e.id !== entry.id),
        }));
        setTotals((prev) => ({ ...prev, water: Math.max(prev.water - 1, 0) }));
      }
    },
    [userId],
  );

  const addBowelEntry = useCallback(
    async (entry: BowelEntry) => {
      if (!userId) return;

      // Persist first — local state update after so a concurrent load() cannot race and overwrite
      try {
        const persistedEntry = await withUploadedPhoto(userId, entry);
        await insertBowelEntry(userId, persistedEntry);
        setData((prev) => ({
          ...prev,
          bowelEntries: [persistedEntry, ...prev.bowelEntries],
        }));
        setTotals((prev) => ({ ...prev, bowel: prev.bowel + 1 }));
      } catch (err) {
        console.error('[TrackingContext] addBowelEntry:', err);
        throw err;
      }
    },
    [userId],
  );

  const updateUserProfile = useCallback(
    async (profile: UserProfile) => {
      if (!userId) return;
      setUserProfile(profile);
      try {
        await upsertUserProfile(userId, profile);
      } catch (err) {
        console.error('[TrackingContext] updateUserProfile:', err);
      }
    },
    [userId],
  );

  const deleteFoodEntry = useCallback(
    async (id: string) => {
      if (!userId) return;
      await svcDeleteFoodEntry(userId, id);
      setData((prev) => ({
        ...prev,
        foodEntries: prev.foodEntries.filter((e) => e.id !== id),
      }));
      setTotals((prev) => ({ ...prev, food: Math.max(prev.food - 1, 0) }));
    },
    [userId],
  );

  const deleteWaterEntry = useCallback(
    async (id: string) => {
      if (!userId) return;
      await svcDeleteWaterEntry(userId, id);
      setData((prev) => ({
        ...prev,
        waterEntries: prev.waterEntries.filter((e) => e.id !== id),
      }));
      setTotals((prev) => ({ ...prev, water: Math.max(prev.water - 1, 0) }));
    },
    [userId],
  );

  const updateFoodEntry = useCallback(
    async (entry: FoodEntry) => {
      if (!userId) return;
      const previousPhoto = dataRef.current.foodEntries.find((e) => e.id === entry.id)?.photoUri;
      const persistedEntry = await withUploadedPhoto(userId, entry);
      if (entry.photoUri && !persistedEntry.photoUri) throw new Error('Photo upload failed');

      await svcUpdateFoodEntry(userId, persistedEntry);
      if (
        previousPhoto &&
        !isLocalPhotoUri(previousPhoto) &&
        previousPhoto !== persistedEntry.photoUri
      ) {
        await deletePhoto(previousPhoto);
      }
      setData((prev) => ({
        ...prev,
        foodEntries: prev.foodEntries.map((e) => (e.id === entry.id ? persistedEntry : e)),
      }));
    },
    [userId],
  );

  const updateWaterEntry = useCallback(
    async (entry: WaterEntry) => {
      if (!userId) return;
      await svcUpdateWaterEntry(userId, entry);
      setData((prev) => ({
        ...prev,
        waterEntries: prev.waterEntries.map((e) => (e.id === entry.id ? entry : e)),
      }));
    },
    [userId],
  );

  return (
    <TrackingContext.Provider
      value={{
        data,
        userProfile,
        loading,
        loadError,
        retryLoad,
        counts,
        hasMore,
        loadingMore,
        loadMore,
        addFoodEntry,
        addWaterEntry,
        addBowelEntry,
        updateUserProfile,
        deleteFoodEntry,
        deleteWaterEntry,
        updateFoodEntry,
        updateWaterEntry,
      }}
    >
      {children}
    </TrackingContext.Provider>
  );
};

export const useTracking = () => {
  const context = useContext(TrackingContext);
  if (!context) {
    throw new Error('useTracking must be used within a TrackingProvider');
  }
  return context;
};
