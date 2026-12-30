import { renderHook, act } from '@testing-library/react-native';
import { useBarcodeLookup } from '@/hooks/useBarcodeLookup';
import { searchFoodByBarcode } from '@/lib/openFoodFactsService';

jest.mock('@/lib/openFoodFactsService');
const mockLookup = searchFoodByBarcode as jest.Mock;

const product = { productName: 'Beans', nutritionData: { caloriesPer100g: 80 } };

describe('useBarcodeLookup', () => {
  beforeEach(() => mockLookup.mockReset());

  it('resolves the product and is not loading afterwards', async () => {
    mockLookup.mockResolvedValue(product);
    const { result } = renderHook(() => useBarcodeLookup());

    let found;
    await act(async () => {
      found = await result.current.lookup('5012345678900');
    });

    expect(mockLookup).toHaveBeenCalledWith('5012345678900');
    expect(found).toEqual(product);
    expect(result.current.loading).toBe(false);
  });

  it('resolves null for an unknown barcode', async () => {
    mockLookup.mockResolvedValue(null);
    const { result } = renderHook(() => useBarcodeLookup());

    let found;
    await act(async () => {
      found = await result.current.lookup('0');
    });

    expect(found).toBeNull();
  });

  it('is loading while the lookup is in flight', async () => {
    let finish: (value: unknown) => void = () => {};
    mockLookup.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { result } = renderHook(() => useBarcodeLookup());

    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = result.current.lookup('1');
    });
    expect(result.current.loading).toBe(true);

    await act(async () => {
      finish(product);
      await pending;
    });
    expect(result.current.loading).toBe(false);
  });

  it('rejects on network failure and still clears loading', async () => {
    mockLookup.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useBarcodeLookup());

    await act(async () => {
      await expect(result.current.lookup('1')).rejects.toThrow('offline');
    });

    expect(result.current.loading).toBe(false);
  });
});
