import { describe, expect, it } from "vitest";
import { type LocalScorecard, parseLocalScorecard } from "./local-host";
import {
  describeLocalHostError,
  displayOrDash,
  formatGross,
  formatPartners,
  formatScorecardStatus,
  formatTeeTime,
  formatToParLabel,
  LOCAL_SAMPLE_LOGIN_HINT,
  PERSONAL_CARD_NOT_OFFICIAL_NOTE,
  parseStrokesInput,
  sanitizeStrokesInput,
  scorecardInputsFromCard,
  validateScorecardInputs,
  validateSignInInput,
} from "./personal-helpers";

function makeCard(strokes: readonly (number | null)[] = []): LocalScorecard {
  const card = parseLocalScorecard({
    tournamentId: "sample-club-championship",
    roundId: "sample-round-1",
    dayNumber: 1,
    playDate: "2027-02-13",
    status: "draft",
    holes: Array.from({ length: 18 }, (_, index) => ({
      number: index + 1,
      par: 4,
      strokeIndex: index + 1,
      strokes: strokes[index] ?? null,
    })),
    gross: null,
    toPar: null,
  });
  if (!card) throw new Error("test card fixture is invalid");
  return card;
}

describe("sign-in validation", () => {
  it("normalises the email and accepts a 4 to 8 digit PIN", () => {
    expect(validateSignInInput("  A@Sample.Local ", " 1111 ")).toEqual({
      ok: true,
      email: "a@sample.local",
      pin: "1111",
    });
    expect(validateSignInInput("b@sample.local", "2222")).toMatchObject({ ok: true });
  });

  it("rejects missing or malformed input with a field and message", () => {
    expect(validateSignInInput("", "1111")).toMatchObject({ ok: false, field: "email" });
    expect(validateSignInInput("not-an-email", "1111")).toMatchObject({
      ok: false,
      field: "email",
    });
    expect(validateSignInInput("a@sample.local", "")).toMatchObject({ ok: false, field: "pin" });
    expect(validateSignInInput("a@sample.local", "abc")).toMatchObject({ ok: false, field: "pin" });
    expect(validateSignInInput("a@sample.local", "123")).toMatchObject({ ok: false, field: "pin" });
    expect(validateSignInInput("a@sample.local", "123456789")).toMatchObject({
      ok: false,
      field: "pin",
    });
  });

  it("shows the local sample credential hint", () => {
    expect(LOCAL_SAMPLE_LOGIN_HINT).toBe("Local sample login: a@sample.local / 1111");
  });
});

describe("honest error messages", () => {
  it("describes every local host failure without claiming success", () => {
    expect(describeLocalHostError({ kind: "not-configured", message: "" })).toContain(
      "EXPO_PUBLIC_SUPABASE_URL",
    );
    expect(describeLocalHostError({ kind: "invalid-credentials", message: "" })).toContain(
      "did not match",
    );
    expect(describeLocalHostError({ kind: "unauthorized", message: "" })).toContain(
      "session has ended",
    );
    expect(describeLocalHostError({ kind: "unreachable", message: "" })).toContain(
      "Could not reach the laptop local host",
    );
    expect(describeLocalHostError({ kind: "invalid-response", message: "" })).toContain(
      "could not read safely",
    );
    expect(describeLocalHostError({ kind: "http-error", message: "", status: 500 })).toContain(
      "500",
    );
    expect(describeLocalHostError({ kind: "http-error", message: "" })).toContain(
      "could not complete the request",
    );
  });

  it("labels the personal card as local sample only and not official", () => {
    expect(PERSONAL_CARD_NOT_OFFICIAL_NOTE).toContain("laptop local sample host only");
    expect(PERSONAL_CARD_NOT_OFFICIAL_NOTE).toContain("not the club's official card");
  });
});

describe("display formatting", () => {
  it("shows a real value or an honest dash", () => {
    expect(displayOrDash(null)).toBe("—");
    expect(displayOrDash(undefined)).toBe("—");
    expect(displayOrDash("   ")).toBe("—");
    expect(displayOrDash(12.4)).toBe("12.4");
    expect(displayOrDash("Class A")).toBe("Class A");
  });

  it("formats tee times, partners, gross, to-par and status", () => {
    expect(formatTeeTime("07:00")).toBe("7:00 AM");
    expect(formatTeeTime("07:00:00")).toBe("7:00 AM");
    expect(formatTeeTime("13:30")).toBe("1:30 PM");
    expect(formatTeeTime(null)).toBe("—");
    expect(formatTeeTime("not-a-time")).toBe("not-a-time");

    expect(formatPartners([{ name: "Sample Player B" }, { name: "Sample Player C" }])).toBe(
      "Sample Player B, Sample Player C",
    );
    expect(formatPartners([])).toBe("No partners listed");
    expect(formatPartners([{ name: "  " }])).toBe("No partners listed");

    expect(formatGross(null)).toBe("—");
    expect(formatGross(72)).toBe("72");

    expect(formatToParLabel(null)).toBe("—");
    expect(formatToParLabel(0)).toBe("E");
    expect(formatToParLabel(3)).toBe("+3");
    expect(formatToParLabel(-2)).toBe("-2");

    expect(formatScorecardStatus("draft")).toBe("Draft");
    expect(formatScorecardStatus("submitted")).toBe("Submitted");
  });
});

describe("scorecard entry validation", () => {
  it("keeps only up to two digits from the strokes input", () => {
    expect(sanitizeStrokesInput("12")).toBe("12");
    expect(sanitizeStrokesInput("1a2")).toBe("12");
    expect(sanitizeStrokesInput("123")).toBe("12");
    expect(sanitizeStrokesInput("abc")).toBe("");
    expect(sanitizeStrokesInput("")).toBe("");
  });

  it("accepts blank or a whole number from 1 to 20 and nothing else", () => {
    expect(parseStrokesInput("")).toEqual({ kind: "blank" });
    expect(parseStrokesInput("   ")).toEqual({ kind: "blank" });
    expect(parseStrokesInput("1")).toEqual({ kind: "score", strokes: 1 });
    expect(parseStrokesInput("20")).toEqual({ kind: "score", strokes: 20 });
    expect(parseStrokesInput(" 5 ")).toEqual({ kind: "score", strokes: 5 });
    for (const invalid of ["0", "05", "21", "99", "-1", "5.5", "abc", "4a"]) {
      expect(parseStrokesInput(invalid)).toEqual({ kind: "invalid" });
    }
  });

  it("builds the inputs from the server card", () => {
    const card = makeCard([4, null, 6]);
    expect(scorecardInputsFromCard(card)).toEqual([
      "4",
      "",
      "6",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
    ]);
  });

  it("allows blank holes and returns the exact save payload shape", () => {
    const card = makeCard();
    const inputs = Array.from({ length: 18 }, () => "");
    inputs[0] = "5";
    inputs[17] = "4";
    const result = validateScorecardInputs(card, inputs);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.holes).toHaveLength(18);
      expect(result.holes[0]).toEqual({ number: 1, strokes: 5 });
      expect(result.holes[1]).toEqual({ number: 2, strokes: null });
      expect(result.holes[17]).toEqual({ number: 18, strokes: 4 });
    }
  });

  it("blocks out-of-range or malformed scores and names the holes in words", () => {
    const card = makeCard();
    const inputs = Array.from({ length: 18 }, () => "");
    inputs[2] = "21";
    const single = validateScorecardInputs(card, inputs);
    expect(single.ok).toBe(false);
    if (!single.ok) {
      expect(single.holeNumbers).toEqual([3]);
      expect(single.message).toContain("hole 3");
      expect(single.message).toContain("1 to 20");
    }

    inputs[6] = "0";
    inputs[8] = "x";
    const multiple = validateScorecardInputs(card, inputs);
    expect(multiple.ok).toBe(false);
    if (!multiple.ok) {
      expect(multiple.holeNumbers).toEqual([3, 7, 9]);
      expect(multiple.message).toContain("holes 3, 7, 9");
    }
  });
});
