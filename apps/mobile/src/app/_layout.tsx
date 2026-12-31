import { BebasNeue_400Regular } from "@expo-google-fonts/bebas-neue";
import { CormorantGaramond_600SemiBold } from "@expo-google-fonts/cormorant-garamond";
import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold } from "@expo-google-fonts/geist";
import { Manrope_600SemiBold, Manrope_700Bold } from "@expo-google-fonts/manrope";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { colors } from "@/theme";

void SplashScreen.preventAutoHideAsync();

/**
 * Root layout. Bundled fonts load from the app binary (no network); the splash screen stays up
 * until they are ready so the first screen never flashes a fallback typeface. Expo Router's root
 * already provides the safe-area context that the screens read through `useSafeAreaInsets`.
 */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    BebasNeue_400Regular,
    CormorantGaramond_600SemiBold,
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.ivory },
        }}
      >
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}
