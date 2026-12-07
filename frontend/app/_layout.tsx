import { Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, useFonts } from '@expo-google-fonts/poppins';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Root() {
  const { ready } = useAuth();
  const [fonts] = useFonts({ Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold });
  useEffect(() => { if (ready && fonts) SplashScreen.hideAsync().catch(() => {}); }, [ready, fonts]);
  if (!ready || !fonts) return null;
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.mist }, animation: 'slide_from_right' }}>
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
        <Stack.Screen name="auth" options={{ animation: 'fade', contentStyle: { backgroundColor: colors.sage } }} />
        <Stack.Screen name="quiz" options={{ animation: 'fade' }} />
        <Stack.Screen name="shelf" options={{ animation: 'fade' }} />
        <Stack.Screen name="journey" options={{ animation: 'none' }} />
        <Stack.Screen name="cabinet" options={{ animation: 'none', contentStyle: { backgroundColor: colors.sage } }} />
        <Stack.Screen name="profile" options={{ animation: 'none' }} />
        <Stack.Screen name="community" options={{ animation: 'none' }} />
        <Stack.Screen name="aloe" />
        <Stack.Screen name="compare" />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="scan" options={{ animation: 'slide_from_bottom', presentation: 'fullScreenModal' }} />
        <Stack.Screen name="checkin" />
        <Stack.Screen name="entry/[id]" />
      </Stack>
    </>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <Root />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
