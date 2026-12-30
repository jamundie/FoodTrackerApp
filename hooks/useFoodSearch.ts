import { useState, useCallback, useRef } from 'react';
import { searchFoodByName } from '@/lib/openFoodFactsService';
import type { FoodSearchResult } from '@/types/ingredient';

const MIN_QUERY_LENGTH = 2;

/**
 * Open Food Facts search by name. Only the latest query's response is applied, so a slow earlier
 * request can never overwrite newer results. Queries under two characters just clear the state.
 */
export function useFoodSearch() {
  const [results, setResults] = useState<FoodSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeQuery = useRef('');

  const search = useCallback(async (query: string) => {
    activeQuery.current = query;
    if (query.trim().length < MIN_QUERY_LENGTH) {
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const hits = await searchFoodByName(query);
      if (activeQuery.current === query) setResults(hits);
    } catch {
      if (activeQuery.current !== query) return;
      setResults([]);
      setError('Could not reach Open Food Facts. Check your connection.');
    } finally {
      if (activeQuery.current === query) setLoading(false);
    }
  }, []);

  /** Cancels the in-flight query (its response is discarded) and empties the results. */
  const clear = useCallback(() => {
    activeQuery.current = '';
    setResults([]);
    setLoading(false);
  }, []);

  return { results, loading, error, search, clear };
}
