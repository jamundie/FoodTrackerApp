import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';

export function useHideSplashScreen(ready: boolean) {
  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
    }
  }, [ready]);
}
