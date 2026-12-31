import { brandTokens, radii, spacing, touchTargetPx, typeRoles } from "@teeline/tokens";
import { StyleSheet } from "react-native";

/**
 * Mobile theme values. Every brand colour, spacing and radius comes from `@teeline/tokens`, the
 * same source the web app uses (brand guidelines v1.0, November 2026). Gold (`colors.gold`) is a
 * mark and rule colour on ivory: never use it for body-sized text. Use `colors.goldInk` for text
 * on ivory and `colors.goldOnForest` for text and icons on forest.
 */
export const colors = {
  forest: brandTokens.forest.hex,
  gold: brandTokens.gold.hex,
  goldOnForest: brandTokens.goldOnForest.hex,
  goldInk: brandTokens.goldInk.hex,
  ivory: brandTokens.ivory.hex,
  mutedGreen: brandTokens.mutedGreen.hex,
  charcoal: brandTokens.charcoal.hex,
  ink: brandTokens.ink.hex,
  inkMuted: brandTokens.inkMuted.hex,
  goldSoft: brandTokens.goldSoft.hex,
} as const;

/**
 * Neutral surfaces and lines mirrored from `src/app/globals.css` (light theme). They are not brand
 * colours and are kept here only because `@teeline/tokens` does not export surface neutrals.
 */
export const neutral = {
  surfaceRaised: "#FFFFFF",
  line: "#E2E4DC",
  onForestMuted: "#CAD7CF",
} as const;

export { radii, spacing };

/** Minimum tap target from the tokens (WCAG 2.2 AA and the golfer app shell). */
export const touchTarget = touchTargetPx;

/** Official family names per type role, read from `@teeline/tokens`. */
export const typeRoleFamilies = {
  display: typeRoles.display.family,
  event: typeRoles.event.family,
  body: typeRoles.body.family,
  title: typeRoles.title.family,
} as const;

/**
 * Font keys loaded through `useFonts` in `src/app/_layout.tsx` from bundled
 * `@expo-google-fonts/*` packages. They match the official roles in `@teeline/tokens`:
 *   display -> Bebas Neue, uppercase heroes and section heads
 *   event   -> Cormorant Garamond SemiBold, event names in sentence case (never uppercase)
 *   body    -> Geist, all UI and body copy (tabular numerals for scores and times)
 *   title   -> Manrope, UI titles and labels
 * No font is fetched at runtime.
 */
export const fonts = {
  display: "BebasNeue_400Regular",
  event: "CormorantGaramond_600SemiBold",
  body: "Geist_400Regular",
  bodyMedium: "Geist_500Medium",
  bodyStrong: "Geist_600SemiBold",
  title: "Manrope_600SemiBold",
  titleBold: "Manrope_700Bold",
} as const;

export const textStyles = StyleSheet.create({
  eyebrow: {
    fontFamily: fonts.display,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.8,
    color: colors.goldInk,
    textTransform: "uppercase",
  },
  screenTitle: {
    fontFamily: fonts.titleBold,
    fontSize: 26,
    lineHeight: 32,
    color: colors.ink,
  },
  eventTitle: {
    fontFamily: fonts.event,
    fontSize: 30,
    lineHeight: 36,
    color: colors.ink,
  },
  cardTitle: {
    fontFamily: fonts.titleBold,
    fontSize: 20,
    lineHeight: 26,
    color: colors.ink,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 24,
    color: colors.ink,
  },
  bodyMuted: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.inkMuted,
  },
  /** Pair with a Geist style for scores, times and other figures that must align in columns. */
  tabular: {
    fontVariant: ["tabular-nums"],
  },
});
