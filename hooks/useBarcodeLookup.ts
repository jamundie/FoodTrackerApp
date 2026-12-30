import { useState, useCallback } from 'react';
import { searchFoodByBarcode } from '@/lib/openFoodFactsService';
import type { FoodSearchResult } from '@/types/ingredient';

/** Open Food Facts barcode lookup. Resolves to null when the product is unknown; rejects on network failure. */
export function useBarcodeLookup() {
  const [loading, setLoading] = useState(false);

  const lookup = useCallback(async (barcode: string): Promise<FoodSearchResult | null> => {
    setLoading(true);
    try {
      return await searchFoodByBarcode(barcode);
    } finally {
      setLoading(false);
    }
  }, []);

  return { lookup, loading };
}
