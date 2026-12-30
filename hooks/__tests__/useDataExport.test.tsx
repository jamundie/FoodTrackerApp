import React from 'react';
import { renderHook, act } from '@testing-library/react-native';
import { useDataExport } from '@/hooks/useDataExport';
import { useTracking } from '@/hooks/TrackingContext';
import { shareWorkbook } from '@/utils/exportWorkbook';
import { fetchAllEntriesSince } from '@/lib/trackingService';

jest.mock('@/hooks/TrackingContext');
jest.mock('@/utils/exportWorkbook');

const mockUseTracking = useTracking as jest.Mock;
const mockFetchAll = fetchAllEntriesSince as jest.Mock;
const mockShare = shareWorkbook as jest.Mock;

const ts = (daysAgo: number) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString();
};

describe('useDataExport', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockShare.mockResolvedValue(undefined);
    mockUseTracking.mockReturnValue({ userProfile: null });
    mockFetchAll.mockResolvedValue({
      foodEntries: [
        {
          id: 'f1',
          mealName: 'Toast',
          category: 'Breakfast',
          timestamp: ts(1),
          ingredients: [],
          totalCalories: 200,
        },
      ],
      waterEntries: [],
      bowelEntries: [],
    });
  });

  it('fetches only the chosen range (plus lookback buffer) from the server', async () => {
    const { result } = renderHook(() => useDataExport());
    await act(async () => {
      await result.current.exportData('7d');
    });

    const [userId, since] = mockFetchAll.mock.calls[0];
    expect(userId).toBe('test-user-id');
    const daysBack = (Date.now() - new Date(since).getTime()) / 86_400_000;
    expect(daysBack).toBeGreaterThan(8);
    expect(daysBack).toBeLessThan(10);
  });

  it('fetches every entry for an all-time export', async () => {
    const { result } = renderHook(() => useDataExport());
    await act(async () => {
      await result.current.exportData('all');
    });

    expect(mockFetchAll).toHaveBeenCalledWith('test-user-id');
    expect(mockShare).toHaveBeenCalledTimes(1);
  });

  it('surfaces a fetch failure instead of exporting partial data', async () => {
    mockFetchAll.mockRejectedValueOnce(new Error('fetchFoodEntries failed: timeout'));
    const { result } = renderHook(() => useDataExport());
    await act(async () => {
      await result.current.exportData('30d');
    });

    expect(mockShare).not.toHaveBeenCalled();
    expect(result.current.error).toBe('fetchFoodEntries failed: timeout');
  });

  it('builds the workbook for the chosen range and shares it', async () => {
    const { result } = renderHook(() => useDataExport());
    await act(async () => {
      await result.current.exportData('7d');
    });

    expect(mockShare).toHaveBeenCalledTimes(1);
    const [sheets, range] = mockShare.mock.calls[0];
    expect(range.key).toBe('7d');
    expect(sheets.food).toHaveLength(2); // header + Toast
    expect(result.current.exporting).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('exposes the error message and resets exporting when sharing fails', async () => {
    mockShare.mockRejectedValueOnce(new Error('Sharing is not available on this device.'));
    const { result } = renderHook(() => useDataExport());
    await act(async () => {
      await result.current.exportData('30d');
    });

    expect(result.current.error).toBe('Sharing is not available on this device.');
    expect(result.current.exporting).toBe(false);
  });

  it('clears a previous error on the next attempt', async () => {
    mockShare.mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useDataExport());
    await act(async () => {
      await result.current.exportData('all');
    });
    expect(result.current.error).toBe('boom');

    await act(async () => {
      await result.current.exportData('all');
    });
    expect(result.current.error).toBeNull();
  });
});
