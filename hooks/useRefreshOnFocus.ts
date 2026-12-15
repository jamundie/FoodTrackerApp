import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

/** Runs `refresh` when the screen gains focus (tab switch) and when the app returns to the foreground. `refresh` must be memoised. */
export const useRefreshOnFocus = (refresh: () => void) => {
  useFocusEffect(refresh);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);
};
