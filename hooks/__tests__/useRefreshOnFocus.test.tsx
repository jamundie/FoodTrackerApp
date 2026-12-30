import { renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';

jest.unmock('../useRefreshOnFocus');

const mockUseFocusEffect = jest.fn();
jest.mock('expo-router', () => ({ useFocusEffect: (cb: () => void) => mockUseFocusEffect(cb) }));

import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';

describe('useRefreshOnFocus', () => {
  beforeEach(() => jest.clearAllMocks());

  it('registers the refresh callback as a focus effect', () => {
    const refresh = jest.fn();
    renderHook(() => useRefreshOnFocus(refresh));
    expect(mockUseFocusEffect).toHaveBeenCalledWith(refresh);
  });

  it('refreshes when the app returns to the foreground but not when backgrounded', () => {
    const refresh = jest.fn();
    renderHook(() => useRefreshOnFocus(refresh));
    const listener = (AppState.addEventListener as jest.Mock).mock.calls[0][1];

    listener('background');
    expect(refresh).not.toHaveBeenCalled();
    listener('active');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('removes the AppState subscription on unmount', () => {
    const remove = jest.fn();
    (AppState.addEventListener as jest.Mock).mockReturnValueOnce({ remove });
    const { unmount } = renderHook(() => useRefreshOnFocus(jest.fn()));
    unmount();
    expect(remove).toHaveBeenCalled();
  });
});
