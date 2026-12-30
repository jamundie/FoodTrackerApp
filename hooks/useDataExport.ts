import { useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useTracking } from './TrackingContext';
import { getExportRange } from '@/utils/dateUtils';
import type { ExportRangeKey } from '@/utils/dateUtils';
import { buildExportSheets } from '@/lib/exportBuilder';
import { LOOKBACK_BUFFER_MS } from '@/lib/insightsEngine';
import { fetchAllEntriesSince } from '@/lib/trackingService';
import { shareWorkbook } from '@/utils/exportWorkbook';

/**
 * Builds an .xlsx and opens the share sheet. TrackingContext only holds a recent
 * window, so the export range is fetched from Supabase on demand.
 */
export function useDataExport() {
  const { user } = useAuth();
  const { userProfile } = useTracking();
  const userId = user?.id ?? null;
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exportData = useCallback(
    async (key: ExportRangeKey) => {
      if (exporting) return;
      if (!userId) {
        setError('Sign in to export your data.');
        return;
      }
      setExporting(true);
      setError(null);
      try {
        let data;
        let range;
        if (key === 'all') {
          data = await fetchAllEntriesSince(userId);
          range = getExportRange(
            key,
            [...data.foodEntries, ...data.waterEntries, ...data.bowelEntries].map(
              (e) => e.timestamp,
            ),
          );
        } else {
          range = getExportRange(key, []);
          data = await fetchAllEntriesSince(
            userId,
            new Date(range.start.getTime() - LOOKBACK_BUFFER_MS).toISOString(),
          );
        }
        await shareWorkbook(buildExportSheets(data, userProfile, range), range);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Export failed.');
      } finally {
        setExporting(false);
      }
    },
    [userId, userProfile, exporting],
  );

  return { exporting, error, exportData };
}
