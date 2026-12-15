import { renderHook } from '@testing-library/react-native';
import { useBowelEntryForm } from '../useBowelEntryForm';
import { useTracking } from '../TrackingContext';

jest.mock('../TrackingContext', () => ({ useTracking: jest.fn() }));

describe('useBowelEntryForm', () => {
  beforeEach(() => {
    (useTracking as jest.Mock).mockReturnValue({ addBowelEntry: jest.fn() });
  });

  it('defaults the time to the previous 15-minute slot', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 0, 1, 8, 48));
    const { result } = renderHook(() => useBowelEntryForm());
    expect(result.current.form.selectedTime).toEqual({ hours: 8, minutes: 45 });
    jest.useRealTimers();
  });
});
