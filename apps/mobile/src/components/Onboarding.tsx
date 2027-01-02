import { useCallback, useEffect, useRef, useState } from "react";
import {
  BackHandler,
  Image,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  clampOnboardingPage,
  ONBOARDING_PAGE_COUNT,
  ONBOARDING_PAGES,
  onboardingPageAt,
} from "@/lib/onboarding";
import { colors, fonts, neutral, radii, spacing, textStyles, touchTarget } from "@/theme";

// Official reverse artwork copied unchanged from docs/brand/png. The wordmark is never retyped
// and every image is drawn with `contain` at its own ratio (no stretch, recolour or shadow).
const horizontalLockup = require("@/assets/brand/teeline-horizontal-reverse.png");
const stackedLockup = require("@/assets/brand/teeline-lockup-reverse.png");
const symbol = require("@/assets/brand/teeline-symbol-reverse.png");

export type OnboardingMode = "first-run" | "replay";

/**
 * Four-page first-run guide shown on the forest brand surface above the tabs. Pages can be
 * swiped horizontally, advanced with Next/Back, jumped to with the page dots, skipped with Skip
 * (or Close when replayed from My Golf) or finished with Get started. Every control has a 44 px
 * minimum target and an explicit accessible label. Android back steps back a page; at page one it
 * closes a replay or, on first run, leaves the app. Splash is never in this history.
 */
export function Onboarding({
  mode,
  onComplete,
  onSignIn,
}: {
  mode: OnboardingMode;
  onComplete: () => void;
  /** Optional secondary action on the final page that opens the local sample sign-in screen. */
  onSignIn?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [pagerHeight, setPagerHeight] = useState(0);
  const isLastPage = pageIndex === ONBOARDING_PAGE_COUNT - 1;
  const nextPage = onboardingPageAt(pageIndex + 1);

  const handlePagerLayout = useCallback((event: LayoutChangeEvent) => {
    setPagerHeight(event.nativeEvent.layout.height);
  }, []);

  const goToPage = useCallback(
    (nextIndex: number) => {
      const clamped = clampOnboardingPage(nextIndex);
      setPageIndex(clamped);
      scrollRef.current?.scrollTo({ x: clamped * width, animated: true });
    },
    [width],
  );

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (pageIndex > 0) {
        goToPage(pageIndex - 1);
        return true;
      }
      if (mode === "replay") {
        onComplete();
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [goToPage, mode, onComplete, pageIndex]);

  const handleMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offset = event.nativeEvent.contentOffset.x;
      setPageIndex(clampOnboardingPage(Math.round(offset / Math.max(width, 1))));
    },
    [width],
  );

  return (
    <View style={styles.root} testID="onboarding">
      <View style={[styles.topBar, { paddingTop: insets.top + spacing[2] }]}>
        <Image
          source={horizontalLockup}
          style={styles.topLockup}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel="TeeLine Golf"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mode === "replay" ? "Close guide" : "Skip onboarding"}
          onPress={onComplete}
          style={({ pressed }) => [styles.skipButton, pressed && styles.pressed]}
        >
          <Text style={styles.skipText}>{mode === "replay" ? "Close" : "Skip"}</Text>
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleMomentumEnd}
        onLayout={handlePagerLayout}
        style={styles.pager}
      >
        {ONBOARDING_PAGES.map((page) => (
          <View
            key={page.id}
            style={[styles.page, { width, height: pagerHeight > 0 ? pagerHeight : undefined }]}
          >
            <ScrollView
              contentContainerStyle={styles.pageContent}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              <View style={styles.hero}>
                <Image
                  source={page.artwork === "lockup" ? stackedLockup : symbol}
                  style={page.artwork === "lockup" ? styles.heroLockup : styles.heroSymbol}
                  resizeMode="contain"
                  accessible={false}
                />
              </View>
              <Text style={styles.eyebrow}>{page.eyebrow}</Text>
              <Text accessibilityRole="header" style={styles.title}>
                {page.title}
              </Text>
              <View style={styles.rule} />
              <Text style={styles.body}>{page.body}</Text>
            </ScrollView>
          </View>
        ))}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing[4] }]}>
        <View style={styles.dots}>
          {ONBOARDING_PAGES.map((page, index) => (
            <Pressable
              key={page.id}
              accessibilityRole="button"
              accessibilityLabel={`Go to page ${index + 1} of ${ONBOARDING_PAGE_COUNT}: ${page.eyebrow}`}
              accessibilityState={{ selected: index === pageIndex }}
              onPress={() => goToPage(index)}
              style={styles.dotTarget}
            >
              <View style={[styles.dot, index === pageIndex && styles.dotActive]} />
            </Pressable>
          ))}
        </View>
        {isLastPage && onSignIn ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign in to TeeLine with a local sample account"
            onPress={onSignIn}
            style={({ pressed }) => [styles.signInButton, pressed && styles.pressed]}
          >
            <Text style={styles.signInText}>Sign in</Text>
          </Pressable>
        ) : null}
        <View style={styles.actions}>
          {pageIndex > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous page"
              onPress={() => goToPage(pageIndex - 1)}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryText}>Back</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isLastPage
                ? "Get started"
                : `Next: ${nextPage.eyebrow}, page ${pageIndex + 2} of ${ONBOARDING_PAGE_COUNT}`
            }
            onPress={isLastPage ? onComplete : () => goToPage(pageIndex + 1)}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryText}>{isLastPage ? "Get started" : "Next"}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.forest,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[6],
    paddingBottom: spacing[2],
  },
  topLockup: {
    width: 132,
    aspectRatio: 2400 / 264,
  },
  skipButton: {
    minHeight: touchTarget,
    minWidth: touchTarget,
    justifyContent: "center",
    alignItems: "flex-end",
    paddingHorizontal: spacing[1],
  },
  skipText: {
    fontFamily: fonts.titleBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.goldOnForest,
  },
  pressed: {
    opacity: 0.85,
  },
  pager: {
    flex: 1,
  },
  page: {
    overflow: "hidden",
  },
  pageContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing[6],
    paddingVertical: spacing[4],
    gap: spacing[4],
  },
  hero: {
    minHeight: 132,
    alignItems: "center",
    justifyContent: "center",
  },
  heroLockup: {
    width: 210,
    aspectRatio: 2400 / 1485,
  },
  heroSymbol: {
    width: 128,
    aspectRatio: 1600 / 519,
  },
  eyebrow: {
    fontFamily: fonts.bodyStrong,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: colors.goldOnForest,
    textAlign: "center",
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 36,
    lineHeight: 40,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.ivory,
    textAlign: "center",
  },
  rule: {
    width: spacing[12],
    height: 2,
    backgroundColor: colors.goldOnForest,
  },
  body: {
    ...textStyles.body,
    maxWidth: 320,
    color: neutral.onForestMuted,
    textAlign: "center",
  },
  footer: {
    paddingHorizontal: spacing[6],
    paddingTop: spacing[2],
    gap: spacing[3],
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  dotTarget: {
    width: touchTarget,
    height: touchTarget,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: neutral.onForestMuted,
    opacity: 0.45,
  },
  dotActive: {
    width: 20,
    opacity: 1,
    backgroundColor: colors.goldOnForest,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
  },
  signInButton: {
    alignSelf: "center",
    minHeight: touchTarget,
    minWidth: 120,
    paddingHorizontal: spacing[6],
    justifyContent: "center",
    alignItems: "center",
  },
  signInText: {
    fontFamily: fonts.titleBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.goldOnForest,
    textDecorationLine: "underline",
  },
  secondaryButton: {
    minHeight: 48,
    minWidth: 88,
    paddingHorizontal: spacing[4],
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: neutral.onForestMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: {
    fontFamily: fonts.titleBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.ivory,
  },
  primaryButton: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: spacing[6],
    borderRadius: radii.pill,
    backgroundColor: colors.ivory,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: {
    fontFamily: fonts.titleBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.forest,
  },
});
