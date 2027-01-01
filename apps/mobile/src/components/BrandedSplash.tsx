import * as SplashScreen from "expo-splash-screen";
import { useCallback, useEffect, useRef } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { colors, fonts, spacing } from "@/theme";

// Official reverse stacked lockup, copied unchanged from docs/brand/png (vector master in
// assets/brand/svg). The wordmark is artwork, never retyped, and is rendered with `contain` at
// its own 2400x1485 ratio so it is never stretched.
const lockup = require("@/assets/brand/teeline-lockup-reverse.png");

/** Minimum time the in-app branded splash stays visible after fonts and onboarding state load. */
export const BRANDED_SPLASH_MIN_MS = 800;

/**
 * In-app branded splash gate. The native Expo splash stays up until this view has laid out, then
 * this forest screen with the official lockup, gold rule and brand line bridges the remaining
 * brief gate before first-run onboarding or the tabs appear. It is only rendered from the root
 * layout, so it is never a navigation entry and Android back cannot return to it.
 */
export function BrandedSplash({ onFinished }: { onFinished: () => void }) {
  const nativeHidden = useRef(false);
  const handleLayout = useCallback(() => {
    if (nativeHidden.current) return;
    nativeHidden.current = true;
    void SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(onFinished, BRANDED_SPLASH_MIN_MS);
    return () => clearTimeout(timer);
  }, [onFinished]);

  return (
    <View
      style={styles.root}
      onLayout={handleLayout}
      accessible
      accessibilityRole="image"
      accessibilityLabel="TeeLine Golf"
      testID="branded-splash"
    >
      <View style={styles.content}>
        <Image source={lockup} style={styles.lockup} resizeMode="contain" />
        <View style={styles.rule} />
        <Text style={styles.line}>Club golf, on tournament day.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[8],
  },
  content: {
    alignItems: "center",
  },
  lockup: {
    width: 220,
    aspectRatio: 2400 / 1485,
  },
  rule: {
    width: spacing[12],
    height: 2,
    marginTop: spacing[6],
    marginBottom: spacing[4],
    backgroundColor: colors.goldOnForest,
  },
  line: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 24,
    color: colors.ivory,
    textAlign: "center",
  },
});
