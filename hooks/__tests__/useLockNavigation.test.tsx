import { renderHook } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import { useNavigation } from 'expo-router';
import { lockableTabListeners, useLockNavigation } from '@/hooks/useLockNavigation';
import { styles } from '@/styles/layout.styles';

jest.unmock('@/hooks/useLockNavigation');
jest.mock('expo-router', () => ({ useNavigation: jest.fn() }));

const setOptions = jest.fn();
const remove = jest.fn();
const addListener = jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove });

beforeEach(() => {
  jest.clearAllMocks();
  const navigation = { setOptions };
  (useNavigation as jest.Mock).mockReturnValue(navigation);
});

const renderLock = (locked: boolean) =>
  renderHook((props: { locked: boolean }) => useLockNavigation(props.locked), {
    initialProps: { locked },
  });

describe('useLockNavigation', () => {
  it('leaves navigation alone while unlocked', () => {
    renderLock(false);

    expect(setOptions).not.toHaveBeenCalled();
    expect(addListener).not.toHaveBeenCalled();
  });

  it('disables the tab bar and swallows Android back while locked', () => {
    renderLock(true);

    expect(setOptions).toHaveBeenCalledWith({ tabBarStyle: styles.tabBarLocked });
    expect(addListener.mock.calls[0][1]()).toBe(true);
  });

  it('refuses tab presses only while locked', () => {
    const preventDefault = jest.fn();
    const { rerender } = renderLock(true);
    lockableTabListeners.tabPress({ preventDefault });

    rerender({ locked: false });
    lockableTabListeners.tabPress({ preventDefault });

    expect(preventDefault).toHaveBeenCalledTimes(1);
  });

  it('restores both when unlocked again', () => {
    const { rerender } = renderLock(true);

    rerender({ locked: false });

    expect(setOptions).toHaveBeenLastCalledWith({ tabBarStyle: undefined });
    expect(remove).toHaveBeenCalled();
  });
});
