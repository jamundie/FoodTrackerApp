import { renderHook, act } from '@testing-library/react-native';
import { useDebouncedCallback } from '@/hooks/useDebouncedCallback';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('useDebouncedCallback', () => {
  it('calls the callback once with the latest args after the delay', () => {
    const callback = jest.fn();
    const { result } = renderHook(() => useDebouncedCallback(callback, 300));

    act(() => {
      result.current.run('a');
      jest.advanceTimersByTime(200);
      result.current.run('ab');
      jest.advanceTimersByTime(299);
    });
    expect(callback).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith('ab');
  });

  it('cancel drops the pending call', () => {
    const callback = jest.fn();
    const { result } = renderHook(() => useDebouncedCallback(callback, 300));

    act(() => {
      result.current.run('a');
      result.current.cancel();
      jest.advanceTimersByTime(1000);
    });

    expect(callback).not.toHaveBeenCalled();
  });

  it('drops the pending call on unmount', () => {
    const callback = jest.fn();
    const { result, unmount } = renderHook(() => useDebouncedCallback(callback, 300));

    act(() => {
      result.current.run('a');
    });
    unmount();
    act(() => {
      jest.advanceTimersByTime(1000);
    });

    expect(callback).not.toHaveBeenCalled();
  });

  it('invokes the latest callback, not the one captured when run was called', () => {
    const first = jest.fn();
    const second = jest.fn();
    const { result, rerender } = renderHook(
      ({ cb }: { cb: (v: string) => void }) => useDebouncedCallback(cb, 300),
      { initialProps: { cb: first } },
    );

    act(() => {
      result.current.run('a');
    });
    rerender({ cb: second });
    act(() => {
      jest.advanceTimersByTime(300);
    });

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith('a');
  });

  it('keeps run and cancel stable across renders', () => {
    const { result, rerender } = renderHook(() => useDebouncedCallback(jest.fn(), 300));
    const before = result.current;
    rerender({});
    expect(result.current).toBe(before);
  });
});
