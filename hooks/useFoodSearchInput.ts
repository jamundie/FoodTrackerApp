import { useCallback, useRef, useState } from 'react';
import { useDebouncedCallback } from '@/hooks/useDebouncedCallback';
import { useFoodSearch } from '@/hooks/useFoodSearch';

const SEARCH_DEBOUNCE_MS = 350;

export function useFoodSearchInput() {
  const { results, loading, error, search, clear } = useFoodSearch();
  const [open, setOpen] = useState(false);
  // A blur caused by pressing a suggestion must not close the list before the press registers.
  const pressingResult = useRef(false);
  const debounced = useDebouncedCallback(search, SEARCH_DEBOUNCE_MS);

  const close = useCallback(() => {
    debounced.cancel();
    pressingResult.current = false;
    setOpen(false);
    clear();
  }, [debounced, clear]);

  const onType = useCallback(
    (text: string) => {
      pressingResult.current = false;
      setOpen(true);
      debounced.run(text);
    },
    [debounced],
  );

  const onBlur = useCallback(() => {
    if (pressingResult.current) return;
    close();
  }, [close]);

  const onResultPressIn = useCallback(() => {
    pressingResult.current = true;
  }, []);

  return {
    results,
    loading,
    error,
    showDropdown: open && results.length > 0,
    onType,
    onBlur,
    onResultPressIn,
    close,
  };
}
