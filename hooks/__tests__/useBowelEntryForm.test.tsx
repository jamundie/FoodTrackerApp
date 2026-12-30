import React from 'react';
import { renderHook, act } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { useBowelEntryForm } from '@/hooks/useBowelEntryForm';
import { useTracking } from '@/hooks/TrackingContext';

jest.mock('@/hooks/TrackingContext', () => ({ useTracking: jest.fn() }));
jest.spyOn(Alert, 'alert').mockImplementation(() => {});

const addBowelEntry = jest.fn().mockResolvedValue(undefined);

describe('useBowelEntryForm volume', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useTracking as jest.Mock).mockReturnValue({ addBowelEntry });
  });

  it('defaults to no volume', () => {
    const { result } = renderHook(() => useBowelEntryForm());
    expect(result.current.form.volume).toBeUndefined();
  });

  it('selects a volume and clears it when the same option is pressed again', () => {
    const { result } = renderHook(() => useBowelEntryForm());
    act(() => result.current.toggleVolume('little'));
    expect(result.current.form.volume).toBe('little');
    act(() => result.current.toggleVolume('large'));
    expect(result.current.form.volume).toBe('large');
    act(() => result.current.toggleVolume('large'));
    expect(result.current.form.volume).toBeUndefined();
  });

  it('submits the selected volume', async () => {
    const { result } = renderHook(() => useBowelEntryForm());
    act(() => result.current.toggleVolume('average'));
    await act(async () => {
      await result.current.handleSubmit();
    });
    expect(addBowelEntry).toHaveBeenCalledWith(expect.objectContaining({ volume: 'average' }));
    expect(result.current.form.volume).toBeUndefined();
  });

  it('clears volume when switching to sensation only, and never submits one', async () => {
    const { result } = renderHook(() => useBowelEntryForm());
    act(() => result.current.toggleVolume('average'));
    act(() => result.current.toggleFalseAlarm());
    expect(result.current.form.volume).toBeUndefined();
    await act(async () => {
      await result.current.handleSubmit();
    });
    expect(addBowelEntry).toHaveBeenCalledWith(
      expect.objectContaining({ falseAlarm: true, volume: undefined }),
    );
  });

  it('defaults the time to the previous 15-minute slot', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 0, 1, 8, 48));
    const { result } = renderHook(() => useBowelEntryForm());
    expect(result.current.form.selectedTime).toEqual({ hours: 8, minutes: 45 });
    jest.useRealTimers();
  });
});
