import { BebasNeue_400Regular } from "@expo-google-fonts/bebas-neue";
import { CormorantGaramond_600SemiBold } from "@expo-google-fonts/cormorant-garamond";
import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold } from "@expo-google-fonts/geist";
import { Manrope_600SemiBold, Manrope_700Bold } from "@expo-google-fonts/manrope";
import { useFonts } from "expo-font";
import { Stack, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { BrandedSplash } from "@/components/BrandedSplash";
import { Onboarding } from "@/components/Onboarding";
import { OnboardingProvider } from "@/lib/onboarding-context";
import { readOnboardingCompleted, writeOnboardingCompleted } from "@/lib/onboarding-storage";
import { PersonalSessionProvider } from "@/lib/personal-session";
import { colors } from "@/theme";

void SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * Root layout and cold-launch gate. Bundled fonts load from the app binary and the first-run
 * onboarding flag comes from local storage; while either is loading the native Expo splash stays
 * up. Once both are ready, an in-app forest splash with the official reverse lockup holds for a
 * brief minimum and hides the native splash when it first lays out. After that the first-run
 * onboarding guide is shown before any tab mounts (so tabs cannot flash or start a request
 * underneath); a returning golfer goes straight to the tabs. Replaying onboarding from My Golf
 * draws the same guide above the mounted tabs. Neither splash nor onboarding is a route, so
 * Android back can never return to the splash. Expo Router's root already provides the safe-area
 * context that the screens read through `useSafeAreaInsets`.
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
  const fontsReady = fontsLoaded || Boolean(fontError);
  const [storedCompleted, setStoredCompleted] = useState<boolean | null>(null);
  const [splashDone, setSplashDone] = useState(false);
  const [firstRunDismissed, setFirstRunDismissed] = useState(false);
  const [replayVisible, setReplayVisible] = useState(false);
  const [pendingSignIn, setPendingSignIn] = useState(false);
  const signInOpenedRef = useRef(false);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    void readOnboardingCompleted().then((completed) => {
      if (active) setStoredCompleted(completed);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSplashFinished = useCallback(() => setSplashDone(true), []);
  const finishOnboarding = useCallback(() => {
    setFirstRunDismissed(true);
    setReplayVisible(false);
    void writeOnboardingCompleted();
  }, []);
  const showOnboarding = useCallback(() => setReplayVisible(true), []);
  const onboardingControls = useMemo(() => ({ showOnboarding }), [showOnboarding]);
  const startSignInFromOnboarding = useCallback(() => {
    setFirstRunDismissed(true);
    setReplayVisible(false);
    void writeOnboardingCompleted();
    signInOpenedRef.current = false;
    setPendingSignIn(true);
  }, []);

  useEffect(() => {
    if (!pendingSignIn || signInOpenedRef.current) return;
    // Runs after the render that mounted (or already had) the Stack, so push reaches the tabs.
    signInOpenedRef.current = true;
    setPendingSignIn(false);
    router.push("/sign-in");
  }, [pendingSignIn, router]);

  if (!fontsReady || storedCompleted === null) {
    return null;
  }

  if (!splashDone) {
    return (
      <>
        <StatusBar style="light" />
        <BrandedSplash onFinished={handleSplashFinished} />
      </>
    );
  }

  if (!storedCompleted && !firstRunDismissed) {
    return (
      <>
        <StatusBar style="light" />
        <Onboarding
          mode="first-run"
          onComplete={finishOnboarding}
          onSignIn={startSignInFromOnboarding}
        />
      </>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <PersonalSessionProvider>
        <OnboardingProvider controls={onboardingControls}>
          <View style={styles.root}>
            <View
              style={styles.root}
              accessibilityElementsHidden={replayVisible}
              importantForAccessibility={replayVisible ? "no-hide-descendants" : "auto"}
            >
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.ivory },
                }}
              >
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="sign-in" />
              </Stack>
            </View>
            {replayVisible ? (
              <View style={StyleSheet.absoluteFill}>
                <Onboarding
                  mode="replay"
                  onComplete={finishOnboarding}
                  onSignIn={startSignInFromOnboarding}
                />
              </View>
            ) : null}
          </View>
        </OnboardingProvider>
      </PersonalSessionProvider>
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.ivory,
  },
});
