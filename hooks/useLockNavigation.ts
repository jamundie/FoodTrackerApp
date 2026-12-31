import { useEffect } from 'react';
import { BackHandler } from 'react-native';
import { useNavigation } from 'expo-router';
import { styles } from '@/styles/layout.styles';

let tabsLocked = false;

/**
 * Pass as the tab navigator's `screenListeners`. The tab bar overrides `pointerEvents` in its own
 * style, so a locked tab has to be refused at the press event.
 */
export const lockableTabListeners = {
  tabPress: (event: { preventDefault: () => void }) => {
    if (tabsLocked) event.preventDefault();
  },
};

/** While `locked`, tab presses and Android back do nothing. Call from a tab screen. */
export function useLockNavigation(locked: boolean) {
  const navigation = useNavigation();

  useEffect(() => {
    if (!locked) return;
    tabsLocked = true;
    navigation.setOptions({ tabBarStyle: styles.tabBarLocked });
    const back = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => {
      tabsLocked = false;
      back.remove();
      navigation.setOptions({ tabBarStyle: undefined });
    };
  }, [locked, navigation]);
}
