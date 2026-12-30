import { renderHook, act } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { useBowelEntryForm } from '@/hooks/useBowelEntryForm';
import { useTracking } from '@/hooks/TrackingContext';
import type { BowelEntry } from '@/types/tracking';

jest.mock('@/hooks/TrackingContext', () => ({ useTracking: jest.fn() }));
jest.spyOn(Alert, 'alert').mockImplementation(() => {});

const addBowelEntry = jest.fn().mockResolvedValue(undefined);
const updateBowelEntry = jest.fn().mockResolvedValue(undefined);

describe('useBowelEntryForm volume', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useTracking as jest.Mock).mockReturnValue({ addBowelEntry, updateBowelEntry });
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

describe('useBowelEntryForm editing', () => {
  const stored: BowelEntry = {
    id: 'b-1',
    timestamp: new Date(2026, 0, 2, 9, 30).toISOString(),
    falseAlarm: false,
    bristolType: 6,
    volume: 'large',
    urgency: 'urgent',
    hasBlood: true,
    painLevel: 5,
    notes: 'felt rough',
    photoUri: 'u/b-1.enc',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useTracking as jest.Mock).mockReturnValue({ addBowelEntry, updateBowelEntry });
  });

  it('pre-fills the form from the entry', () => {
    const { result } = renderHook(() => useBowelEntryForm(stored));
    expect(result.current.form).toMatchObject({
      falseAlarm: false,
      bristolType: 6,
      volume: 'large',
      urgency: 'urgent',
      hasBlood: true,
      painLevel: 5,
      notes: 'felt rough',
      selectedTime: { hours: 9, minutes: 30 },
    });
    expect(result.current.form.selectedDate.getDate()).toBe(2);
    expect(result.current.photoUri).toBe('u/b-1.enc');
  });

  it('keeps the entry date and time instead of resetting them to now', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 5, 1, 18, 0));
    const { result } = renderHook(() => useBowelEntryForm(stored));
    expect(result.current.form.selectedTime).toEqual({ hours: 9, minutes: 30 });
    jest.useRealTimers();
  });

  it('updates with the original id, not adding a new entry, and closes on success', async () => {
    const onSuccess = jest.fn();
    const { result } = renderHook(() => useBowelEntryForm(stored, onSuccess));
    act(() => result.current.setPainLevel(2));

    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(updateBowelEntry).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'b-1', painLevel: 2, bristolType: 6, photoUri: 'u/b-1.enc' }),
    );
    expect(addBowelEntry).not.toHaveBeenCalled();
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('sends a cleared photo as undefined', async () => {
    const { result } = renderHook(() => useBowelEntryForm(stored));
    act(() => result.current.handlePhotoRemove());
    await act(async () => {
      await result.current.handleSubmit();
    });
    expect(updateBowelEntry).toHaveBeenCalledWith(expect.objectContaining({ photoUri: undefined }));
  });

  it('alerts and does not close when the update fails', async () => {
    updateBowelEntry.mockRejectedValueOnce(new Error('denied'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const onSuccess = jest.fn();
    const { result } = renderHook(() => useBowelEntryForm(stored, onSuccess));

    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(Alert.alert).toHaveBeenCalledWith('Error', 'Failed to save entry. Please try again.');
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('does not reset the form after saving an edit', async () => {
    const { result } = renderHook(() => useBowelEntryForm(stored));
    await act(async () => {
      await result.current.handleSubmit();
    });
    expect(result.current.form.bristolType).toBe(6);
  });
});
