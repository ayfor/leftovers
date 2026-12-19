import {
  Fraunces_400Regular_Italic,
  Fraunces_500Medium,
  Fraunces_600SemiBold,
  useFonts,
} from '@expo-google-fonts/fraunces';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type Theme as NavTheme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, QueryProvider, useAuth } from '@/data';
import { NotificationSync } from '@/features/notifications';
import { useTheme } from '@/hooks/use-theme';

SplashScreen.preventAutoHideAsync();

// The tabs sit under every stack screen, so a deep link or reload of /ingredient/new, /settings or
// a detail screen still has the tabs to go back to (and a back button), instead of a lone page.
export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_400Regular_Italic,
    Fraunces_500Medium,
    Fraunces_600SemiBold,
  });
  return (
    <SafeAreaProvider>
      <QueryProvider>
        <AuthProvider>
          <RootNavigator fontsReady={fontsLoaded || !!fontError} />
        </AuthProvider>
      </QueryProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { session, loading } = useAuth();
  const t = useTheme();
  const ready = fontsReady && !loading;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  const navTheme = useMemo<NavTheme>(() => {
    const base = t.scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: t.colors.accent,
        background: t.colors.paper,
        card: t.colors.paper,
        text: t.colors.ink,
        border: t.colors.rule,
        notification: t.colors.accent,
      },
    };
  }, [t]);

  if (!ready) return null;

  const signedIn = !!session;
  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={t.scheme === 'dark' ? 'light' : 'dark'} />
      {signedIn ? <NotificationSync /> : null}
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerTintColor: t.colors.ink,
          headerTitleStyle: { fontFamily: t.fonts.display },
          // Several screens blank their header title (their own highlighted title stands in), and
          // the tabs group has none, so the default back label read "(tabs)" or nothing.
          headerBackTitle: 'Back',
          contentStyle: { backgroundColor: t.colors.paper },
        }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="ingredient/new" options={{ title: 'Add ingredient', presentation: 'modal' }} />
          <Stack.Screen name="ingredient/[id]/index" options={{ title: 'Ingredient' }} />
          <Stack.Screen name="ingredient/[id]/edit" options={{ title: 'Edit ingredient', presentation: 'modal' }} />
          <Stack.Screen name="recipe/[id]" options={{ title: 'Recipe' }} />
          <Stack.Screen name="grocery/[id]" options={{ title: 'Grocery list' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
