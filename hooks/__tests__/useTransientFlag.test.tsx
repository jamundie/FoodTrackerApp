import { renderHook, act } from '@testing-library/react-native';
import { useTransientFlag } from '@/hooks/useTransientFlag';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('useTransientFlag', () => {
  it('starts inactive, turns on when triggered and off after the duration', () => {
    const { result } = renderHook(() => useTransientFlag(2000));
    expect(result.current[0]).toBe(false);

    act(() => result.current[1]());
    expect(result.current[0]).toBe(true);

    act(() => {
      jest.advanceTimersByTime(1999);
    });
    expect(result.current[0]).toBe(true);

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current[0]).toBe(false);
  });

  it('restarts the countdown when triggered again', () => {
    const { result } = renderHook(() => useTransientFlag(2000));

    act(() => result.current[1]());
    act(() => {
      jest.advanceTimersByTime(1500);
    });
    act(() => result.current[1]());
    act(() => {
      jest.advanceTimersByTime(1500);
    });
    expect(result.current[0]).toBe(true);

    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(result.current[0]).toBe(false);
  });

  it('clears its timer on unmount', () => {
    const { result, unmount } = renderHook(() => useTransientFlag(2000));
    act(() => result.current[1]());

    unmount();

    expect(jest.getTimerCount()).toBe(0);
  });
});
