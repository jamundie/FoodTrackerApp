import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useFoodSearch } from '@/hooks/useFoodSearch';
import { searchFoodByName } from '@/lib/openFoodFactsService';
import type { FoodSearchResult } from '@/types/ingredient';

jest.mock('@/lib/openFoodFactsService');
const mockSearch = searchFoodByName as jest.Mock;

const result = (productName: string): FoodSearchResult => ({
  productName,
  nutritionData: { caloriesPer100g: 100 },
});

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('useFoodSearch', () => {
  beforeEach(() => mockSearch.mockReset());

  it('returns results for a query of two or more characters', async () => {
    mockSearch.mockResolvedValue([result('Milk')]);
    const { result: hook } = renderHook(() => useFoodSearch());

    await act(() => hook.current.search('mi'));

    expect(mockSearch).toHaveBeenCalledWith('mi');
    expect(hook.current.results).toEqual([result('Milk')]);
    expect(hook.current.loading).toBe(false);
    expect(hook.current.error).toBeNull();
  });

  it('does not call the service and clears results for a query that is too short', async () => {
    mockSearch.mockResolvedValue([result('Milk')]);
    const { result: hook } = renderHook(() => useFoodSearch());
    await act(() => hook.current.search('milk'));

    await act(() => hook.current.search(' a '));

    expect(mockSearch).toHaveBeenCalledTimes(1);
    expect(hook.current.results).toEqual([]);
  });

  it('exposes an error and no results when the search fails', async () => {
    mockSearch.mockRejectedValue(new Error('offline'));
    const { result: hook } = renderHook(() => useFoodSearch());

    await act(() => hook.current.search('milk'));

    expect(hook.current.error).toMatch(/Could not reach Open Food Facts/);
    expect(hook.current.results).toEqual([]);
    expect(hook.current.loading).toBe(false);
  });

  it('clears a previous error on the next search', async () => {
    mockSearch.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([result('Milk')]);
    const { result: hook } = renderHook(() => useFoodSearch());
    await act(() => hook.current.search('milk'));

    await act(() => hook.current.search('milk'));

    expect(hook.current.error).toBeNull();
    expect(hook.current.results).toHaveLength(1);
  });

  it('discards a slow earlier response that arrives after a newer one', async () => {
    const slow = deferred<FoodSearchResult[]>();
    mockSearch.mockReturnValueOnce(slow.promise).mockResolvedValueOnce([result('Oat milk')]);
    const { result: hook } = renderHook(() => useFoodSearch());

    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = hook.current.search('mil');
    });
    await act(() => hook.current.search('oat milk'));
    await act(async () => {
      slow.resolve([result('Stale')]);
      await first;
    });

    expect(hook.current.results).toEqual([result('Oat milk')]);
  });

  it('clear() drops in-flight results and empties the list', async () => {
    const pending = deferred<FoodSearchResult[]>();
    mockSearch.mockReturnValue(pending.promise);
    const { result: hook } = renderHook(() => useFoodSearch());

    let inflight: Promise<void> = Promise.resolve();
    act(() => {
      inflight = hook.current.search('milk');
    });
    expect(hook.current.loading).toBe(true);
    act(() => hook.current.clear());
    await act(async () => {
      pending.resolve([result('Late')]);
      await inflight;
    });

    await waitFor(() => expect(hook.current.loading).toBe(false));
    expect(hook.current.results).toEqual([]);
  });
});
