/**
 * First-run onboarding content and pure state helpers.
 *
 * This module has no React Native, Expo or storage imports so the decisions (whether onboarding
 * is complete, how page indexes clamp) stay plain functions that can be tested from the root
 * Vitest run.
 */

export const ONBOARDING_STORAGE_KEY = "teeline.onboarding.v1";
export const ONBOARDING_DONE_VALUE = "done";

export type OnboardingArtwork = "lockup" | "symbol";

export type OnboardingPageId = "welcome" | "tournament-day" | "scorecard" | "ready";

export interface OnboardingPage {
  readonly id: OnboardingPageId;
  readonly eyebrow: string;
  readonly title: string;
  readonly body: string;
  readonly artwork: OnboardingArtwork;
}

export const ONBOARDING_PAGES = [
  {
    id: "welcome",
    eyebrow: "Welcome",
    title: "Your club golf app",
    body: "TeeLine is the club golfer's app. Follow your club's tournament day: the draw, your flight and the published results in one place.",
    artwork: "lockup",
  },
  {
    id: "tournament-day",
    eyebrow: "Tournament day",
    title: "Tee time, flight and pairings",
    body: "The published draw by day: each flight, starting hole, tee time and the players grouped together.",
    artwork: "symbol",
  },
  {
    id: "scorecard",
    eyebrow: "Scorecard and leaderboard",
    title: "Your card and standings",
    body: "Follow the published team standings after play. Your personal scorecard and profile stay private to you, and a desk-confirmed card is always the official one.",
    artwork: "symbol",
  },
  {
    id: "ready",
    eyebrow: "Ready",
    title: "Browse as a guest",
    body: "Guests can browse the event, schedule, course and published leaderboard now. Sign in on the laptop sample host to try your personal tee-off, profile and scorecard; the club's official sign-in comes later.",
    artwork: "symbol",
  },
] as const satisfies readonly OnboardingPage[];

export const ONBOARDING_PAGE_COUNT = ONBOARDING_PAGES.length;

/** Only the exact completed marker counts; missing or unreadable values show onboarding again. */
export function isOnboardingComplete(storedValue: string | null): boolean {
  return storedValue === ONBOARDING_DONE_VALUE;
}

export function clampOnboardingPage(index: number): number {
  if (!Number.isFinite(index)) return 0;
  const whole = Math.trunc(index);
  if (whole < 0) return 0;
  if (whole >= ONBOARDING_PAGE_COUNT) return ONBOARDING_PAGE_COUNT - 1;
  return whole;
}

export function onboardingPageAt(index: number): OnboardingPage {
  return ONBOARDING_PAGES[clampOnboardingPage(index)] ?? ONBOARDING_PAGES[0];
}
