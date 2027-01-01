/**
 * TeeLine Golf brand design tokens.
 *
 * Single source for web and React Native. The values follow the official Brand Guidelines v1.0
 * (November 2026) and mirror the declarations in `src/app/globals.css`; `index.test.ts` guards that
 * parity so the package cannot drift from the app.
 */

export type TokenTheme = "light" | "dark";

export interface BrandToken {
  /** Human-readable name from the brand guidelines. */
  readonly name: string;
  /** Official hex value, uppercase. */
  readonly hex: string;
  /** Custom property used by the web app. */
  readonly cssVar: string;
  /** Theme in which the app carries this value. */
  readonly theme: TokenTheme;
  /** Where the token is used. */
  readonly usage: string;
  /** Whether the colour may be used for body-sized text on its intended surface. */
  readonly bodyText: boolean;
}

/**
 * Official brand palette. Gold is deliberately marked `bodyText: false`: at 2.6:1 on ivory it is
 * only for marks and rules, never body text. Use gold-ink for text-size gold on ivory and
 * gold-on-forest for gold text or icons on forest or charcoal.
 */
export const brandTokens = {
  forest: {
    name: "Forest",
    hex: "#073D2E",
    cssVar: "--forest",
    theme: "light",
    usage: "Primary background, navigation and headers.",
    bodyText: true,
  },
  gold: {
    name: "Gold",
    hex: "#B89550",
    cssVar: "--gold",
    theme: "light",
    usage: "Marks and rules on ivory. Contrast 2.6:1 on ivory: never body text.",
    bodyText: false,
  },
  goldOnForest: {
    name: "Gold on forest",
    hex: "#D7B568",
    cssVar: "--gold-on-forest",
    theme: "light",
    usage: "Gold text and icons on forest or charcoal.",
    bodyText: true,
  },
  goldInk: {
    name: "Gold ink",
    hex: "#755719",
    cssVar: "--gold-ink",
    theme: "light",
    usage: "Text-size gold on ivory.",
    bodyText: true,
  },
  ivory: {
    name: "Ivory",
    hex: "#F7F5EE",
    cssVar: "--surface",
    theme: "light",
    usage: "Light surface and light text on forest.",
    bodyText: true,
  },
  mutedGreen: {
    name: "Muted green",
    hex: "#8DB39B",
    cssVar: "--on-forest-quiet",
    theme: "light",
    usage: "Quietest text and detail on forest.",
    bodyText: true,
  },
  charcoal: {
    name: "Charcoal",
    hex: "#171C19",
    cssVar: "--surface",
    theme: "dark",
    usage: "Dark theme background; the value of --surface in the dark theme.",
    bodyText: true,
  },
  ink: {
    name: "Ink",
    hex: "#202522",
    cssVar: "--ink",
    theme: "light",
    usage: "Primary text on light surfaces.",
    bodyText: true,
  },
  inkMuted: {
    name: "Ink muted",
    hex: "#626B64",
    cssVar: "--ink-muted",
    theme: "light",
    usage: "Secondary text on light surfaces.",
    bodyText: true,
  },
  goldSoft: {
    name: "Gold soft",
    hex: "#F2E9D4",
    cssVar: "--gold-soft",
    theme: "light",
    usage: "Tinted highlight surface for gold accents.",
    bodyText: false,
  },
} as const satisfies Record<string, BrandToken>;

export type BrandTokenName = keyof typeof brandTokens;

export type TypeCase = "uppercase" | "sentence";

export interface TypeRole {
  /** Official family name. */
  readonly family: string;
  /** Fallback stack without the leading official family. */
  readonly fallback: string;
  /** Letter case the role is written in. */
  readonly textCase: TypeCase;
  /** CSS text-transform value for the role. */
  readonly transform: "uppercase" | "none";
  /** Custom property emitted by `tokensCss()`. */
  readonly cssVar: string;
  /** Where the role is used. */
  readonly usage: string;
}

export const typeRoles = {
  display: {
    family: "Bebas Neue",
    fallback: '"Oswald", Impact, sans-serif',
    textCase: "uppercase",
    transform: "uppercase",
    cssVar: "--font-display",
    usage: "Heroes, section heads and stat figures. Always uppercase.",
  },
  event: {
    family: "Cormorant Garamond",
    fallback: '"Iowan Old Style", Georgia, serif',
    textCase: "sentence",
    transform: "none",
    cssVar: "--font-event",
    usage: "Event names in sentence case, never uppercase.",
  },
  body: {
    family: "Geist",
    fallback: 'ui-sans-serif, system-ui, "Segoe UI", sans-serif',
    textCase: "sentence",
    transform: "none",
    cssVar: "--font-body",
    usage: "All UI and body text, with tabular numerals for scores and times.",
  },
  title: {
    family: "Manrope",
    fallback: "ui-sans-serif, system-ui, sans-serif",
    textCase: "sentence",
    transform: "none",
    cssVar: "--font-title",
    usage: "UI titles.",
  },
} as const satisfies Record<string, TypeRole>;

export type TypeRoleName = keyof typeof typeRoles;

/** Corner radii in pixels. Cards stay within the 16-22 px band. */
export const radii = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
  card: 18,
  cardMin: 16,
  cardMax: 22,
  pill: 999,
} as const;

/** Spacing scale in pixels, shared with the app's `--space-*` custom properties. */
export const spacing = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  6: 24,
  8: 32,
  12: 48,
  16: 64,
} as const;

/** Minimum touch target in pixels (WCAG 2.2 AA and the golfer app shell). */
export const touchTargetPx = 44;

const RADIUS_CSS_KEYS = ["sm", "md", "lg", "xl", "card", "pill"] as const;

function fontStack(role: TypeRole): string {
  return `"${role.family}", ${role.fallback}`;
}

/** The brand tokens as a CSS custom-property block. `packages/tokens/tokens.css` mirrors this. */
export function tokensCss(): string {
  const lightTokens = Object.values(brandTokens).filter((token) => token.theme === "light");
  const darkTokens = Object.values(brandTokens).filter((token) => token.theme === "dark");

  return [
    "/* TeeLine Golf brand tokens. Generated from src/index.ts (`tokensCss()`); index.test.ts fails if",
    "   this file differs. Values follow Brand Guidelines v1.0 (November 2026). */",
    ":root {",
    ...lightTokens.map((token) => `  ${token.cssVar}: ${token.hex.toLowerCase()};`),
    "",
    ...Object.values(typeRoles).map((role) => `  ${role.cssVar}: ${fontStack(role)};`),
    "",
    ...RADIUS_CSS_KEYS.map((key) => `  --radius-${key}: ${radii[key]}px;`),
    "",
    ...Object.entries(spacing).map(([key, px]) => `  --space-${key}: ${px}px;`),
    "",
    `  --touch-target: ${touchTargetPx}px;`,
    "}",
    "",
    "@media (prefers-color-scheme: dark) {",
    '  :root:not([data-theme="light"]) {',
    ...darkTokens.map((token) => `    ${token.cssVar}: ${token.hex.toLowerCase()};`),
    "  }",
    "}",
    "",
    ':root[data-theme="dark"] {',
    ...darkTokens.map((token) => `  ${token.cssVar}: ${token.hex.toLowerCase()};`),
    "}",
    "",
  ].join("\n");
}
