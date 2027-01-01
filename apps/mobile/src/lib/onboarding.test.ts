import { describe, expect, it } from "vitest";
import {
  clampOnboardingPage,
  isOnboardingComplete,
  ONBOARDING_DONE_VALUE,
  ONBOARDING_PAGE_COUNT,
  ONBOARDING_PAGES,
  onboardingPageAt,
} from "./onboarding";

describe("first-run onboarding state", () => {
  it("treats only the stored done marker as complete", () => {
    expect(isOnboardingComplete(ONBOARDING_DONE_VALUE)).toBe(true);
    expect(isOnboardingComplete(null)).toBe(false);
    expect(isOnboardingComplete("")).toBe(false);
    expect(isOnboardingComplete("true")).toBe(false);
    expect(isOnboardingComplete("done ")).toBe(false);
  });

  it("has four complete pages with unique ids and the welcome lockup artwork", () => {
    expect(ONBOARDING_PAGE_COUNT).toBe(4);
    expect(new Set(ONBOARDING_PAGES.map((page) => page.id)).size).toBe(4);
    for (const page of ONBOARDING_PAGES) {
      expect(page.eyebrow.trim().length).toBeGreaterThan(0);
      expect(page.title.trim().length).toBeGreaterThan(0);
      expect(page.body.trim().length).toBeGreaterThan(0);
    }
    expect(ONBOARDING_PAGES[0].artwork).toBe("lockup");
    expect(ONBOARDING_PAGES.at(-1)?.id).toBe("ready");
  });

  it("clamps page indexes and falls back safely for invalid values", () => {
    expect(clampOnboardingPage(-2)).toBe(0);
    expect(clampOnboardingPage(0)).toBe(0);
    expect(clampOnboardingPage(2.9)).toBe(2);
    expect(clampOnboardingPage(99)).toBe(ONBOARDING_PAGE_COUNT - 1);
    expect(clampOnboardingPage(Number.NaN)).toBe(0);
    expect(clampOnboardingPage(Number.POSITIVE_INFINITY)).toBe(0);
    expect(onboardingPageAt(-1).id).toBe("welcome");
    expect(onboardingPageAt(99).id).toBe("ready");
    expect(onboardingPageAt(1).id).toBe("tournament-day");
  });
});
