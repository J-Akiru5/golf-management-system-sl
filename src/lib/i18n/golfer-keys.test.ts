import { describe, expect, it } from "vitest";
import { getDictionary } from "./dictionaries";
import { en } from "./dictionaries/en";
import { LOCALES } from "./locales";

const flatten = (value: unknown, prefix = ""): [string, string][] => {
  if (typeof value === "string") return [[prefix, value]];
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) =>
    flatten(child, prefix === "" ? key : `${prefix}.${key}`),
  );
};

const GOLFER_KEYS = flatten(en.golfer).map(([key]) => `golfer.${key}`);

describe("golfer shell copy", () => {
  // The app ships en, tl and hil today; Cebuano exists only in Teeo's chat copy. Iterating LOCALES
  // keeps this test covering every app dictionary, including ceb if it is added to LOCALES later.
  it("has every golfer key in every app locale, non-empty", () => {
    expect(GOLFER_KEYS).toContain("golfer.tab.home");
    expect(GOLFER_KEYS).toContain("golfer.tab.schedule");
    expect(GOLFER_KEYS).toContain("golfer.tab.course");
    expect(GOLFER_KEYS).toContain("golfer.tab.score");
    expect(GOLFER_KEYS).toContain("golfer.tab.leaderboard");
    expect(GOLFER_KEYS).toContain("golfer.tab.myGolf");
    expect(GOLFER_KEYS).toContain("golfer.tab.signIn");

    for (const locale of LOCALES) {
      const translated = new Map(flatten(getDictionary(locale)));
      for (const key of GOLFER_KEYS) {
        const text = translated.get(key);
        expect(text, `${locale} is missing ${key}`).toBeTypeOf("string");
        expect(text?.trim(), `${locale} has an empty ${key}`).not.toBe("");
      }
    }
  });
});
