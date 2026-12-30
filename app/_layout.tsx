import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Slot } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React from 'react';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/useColorScheme';
import { AuthProvider } from '@/hooks/AuthContext';
import { useAuthRedirect } from '@/hooks/useAuthRedirect';
import { useHideSplashScreen } from '@/hooks/useHideSplashScreen';
import { TrackingProvider } from '@/hooks/TrackingContext';

SplashScreen.preventAutoHideAsync();

// Redirects unauthenticated users to sign-in and authenticated users away from auth screens
function AuthGate() {
  useAuthRedirect();
  return <Slot />;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [loaded] = useFonts({
    SpaceMono: require('@/assets/fonts/SpaceMono-Regular.ttf'),
  });

  useHideSplashScreen(loaded);

  if (!loaded) {
    return null;
  }

  return (
    <AuthProvider>
      <TrackingProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <AuthGate />
        </ThemeProvider>
      </TrackingProvider>
    </AuthProvider>
  );
}
