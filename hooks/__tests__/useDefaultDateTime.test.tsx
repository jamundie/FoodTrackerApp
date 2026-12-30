import { renderHook, act } from '@testing-library/react-native';
import { useDefaultDateTime } from '@/hooks/useDefaultDateTime';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';

const mockUseRefreshOnFocus = useRefreshOnFocus as jest.Mock;

const triggerFocus = () => mockUseRefreshOnFocus.mock.calls.at(-1)![0]();

describe('useDefaultDateTime', () => {
  beforeEach(() => {
    mockUseRefreshOnFocus.mockClear();
    jest.useFakeTimers().setSystemTime(new Date(2026, 0, 1, 8, 48));
  });
  afterEach(() => jest.useRealTimers());

  it('applies the nearest past slot on focus', () => {
    const apply = jest.fn();
    renderHook(() => useDefaultDateTime(true, apply));
    act(() => triggerFocus());
    expect(apply).toHaveBeenCalledWith(expect.any(Date), { hours: 8, minutes: 45 });
  });

  it('never applies a future time', () => {
    jest.setSystemTime(new Date(2026, 0, 1, 8, 59, 59));
    const apply = jest.fn();
    renderHook(() => useDefaultDateTime(true, apply));
    act(() => triggerFocus());
    expect(apply).toHaveBeenCalledWith(expect.any(Date), { hours: 8, minutes: 45 });
  });

  it('refreshes the date as well so a stale day rolls over', () => {
    const apply = jest.fn();
    renderHook(() => useDefaultDateTime(true, apply));
    jest.setSystemTime(new Date(2026, 0, 2, 0, 10));
    act(() => triggerFocus());
    const [date, time] = apply.mock.calls[0];
    expect(date.getDate()).toBe(2);
    expect(time).toEqual({ hours: 0, minutes: 0 });
  });

  it('leaves the value alone once the user has picked a date or time', () => {
    const apply = jest.fn();
    const { result } = renderHook(() => useDefaultDateTime(true, apply));
    act(() => result.current.markTouched());
    act(() => triggerFocus());
    expect(apply).not.toHaveBeenCalled();
  });

  it('resumes refreshing after reset', () => {
    const apply = jest.fn();
    const { result } = renderHook(() => useDefaultDateTime(true, apply));
    act(() => result.current.markTouched());
    act(() => result.current.reset());
    act(() => triggerFocus());
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it('does nothing when disabled (editing an existing entry)', () => {
    const apply = jest.fn();
    renderHook(() => useDefaultDateTime(false, apply));
    act(() => triggerFocus());
    expect(apply).not.toHaveBeenCalled();
  });
});
