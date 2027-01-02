/**
 * Pure validation, display formatting and honest messages for the personal local sample area.
 * No React, Expo or storage imports, so every decision here is unit-tested from the root Vitest
 * run.
 */

import { fmtTime } from "@teeline/core";
import type {
  LocalHostError,
  LocalPartner,
  LocalScorecard,
  LocalScorecardHoleInput,
  LocalScorecardStatus,
} from "./local-host";

export const LOCAL_SAMPLE_EMAIL = "a@sample.local";
export const LOCAL_SAMPLE_PIN = "1111";
export const LOCAL_SAMPLE_LOGIN_HINT = "Local sample login: a@sample.local / 1111";

export const DASH = "—";

/** Honest label shown on every personal local-host screen. */
export const LOCAL_SAMPLE_HOST_LABEL = "Local sample host";
export const LOCAL_SAMPLE_HOST_NOTICE =
  "Signed in to the laptop local sample club. This is sample data on your laptop, not official IGCC club data.";
export const PERSONAL_CARD_NOT_OFFICIAL_NOTE =
  "This card saves to the laptop local sample host only and is not the club's official card.";

/* ------------------------------------------------------------------------------------------------
 * Sign-in validation
 * ---------------------------------------------------------------------------------------------- */

export type SignInField = "email" | "pin";

export type SignInValidation =
  | { ok: true; email: string; pin: string }
  | { ok: false; field: SignInField; message: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PIN_PATTERN = /^\d{4,8}$/;

export function validateSignInInput(email: string, pin: string): SignInValidation {
  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail === "") {
    return { ok: false, field: "email", message: "Enter your email address." };
  }
  if (!EMAIL_PATTERN.test(cleanEmail)) {
    return { ok: false, field: "email", message: "Enter a valid email address." };
  }
  const cleanPin = pin.trim();
  if (cleanPin === "") {
    return { ok: false, field: "pin", message: "Enter your PIN." };
  }
  if (!PIN_PATTERN.test(cleanPin)) {
    return { ok: false, field: "pin", message: "Enter your 4 to 8 digit PIN." };
  }
  return { ok: true, email: cleanEmail, pin: cleanPin };
}

/** Plain-language message for a failed local host request. Never invents data or success. */
export function describeLocalHostError(error: LocalHostError): string {
  switch (error.kind) {
    case "not-configured":
      return "The laptop local host is not configured in this build. Set EXPO_PUBLIC_SUPABASE_URL to the laptop address, then restart or rebuild the app.";
    case "invalid-credentials":
      return "That email and PIN did not match a local sample account.";
    case "unauthorized":
      return "Your local sample session has ended. Sign in again.";
    case "unreachable":
      return "Could not reach the laptop local host. Check that the phone is on the same Wi-Fi as the laptop and that the host is running.";
    case "invalid-response":
      return "The local host answered with data this app could not read safely, so nothing is shown.";
    case "http-error":
      return error.status !== undefined
        ? `The local host could not complete the request (${error.status}).`
        : "The local host could not complete the request.";
  }
}

/* ------------------------------------------------------------------------------------------------
 * Display formatting
 * ---------------------------------------------------------------------------------------------- */

/** Shows a real value, or the honest em dash when the host gave none. */
export function displayOrDash(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return DASH;
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : DASH;
  const trimmed = value.trim();
  return trimmed === "" ? DASH : trimmed;
}

/** "07:00" or "07:00:00" -> "7:00 AM"; an unreadable time is shown as given or "—". */
export function formatTeeTime(teeTime: string | null | undefined): string {
  if (!teeTime) return DASH;
  const formatted = fmtTime(teeTime);
  return formatted ?? displayOrDash(teeTime);
}

export function formatPartners(partners: readonly LocalPartner[]): string {
  const names = partners.map((partner) => partner.name.trim()).filter((name) => name.length > 0);
  return names.length === 0 ? "No partners listed" : names.join(", ");
}

export function formatGross(gross: number | null): string {
  return gross === null ? DASH : String(gross);
}

/** "E" for level par, "+4" over, "-2" under, "—" when there is no score yet. */
export function formatToParLabel(toPar: number | null): string {
  if (toPar === null) return DASH;
  if (toPar === 0) return "E";
  return toPar > 0 ? `+${toPar}` : String(toPar);
}

export function formatScorecardStatus(status: LocalScorecardStatus): string {
  return status === "submitted" ? "Submitted" : "Draft";
}

/* ------------------------------------------------------------------------------------------------
 * Scorecard input
 * ---------------------------------------------------------------------------------------------- */

/** Keeps at most two digits from the numeric keypad input; blank is allowed. */
export function sanitizeStrokesInput(raw: string): string {
  return raw.replace(/[^0-9]/g, "").slice(0, 2);
}

export type StrokesParse =
  | { kind: "blank" }
  | { kind: "score"; strokes: number }
  | { kind: "invalid" };

/** A hole score is blank, or a whole number from 1 to 20. Nothing else is accepted. */
export function parseStrokesInput(raw: string): StrokesParse {
  const trimmed = raw.trim();
  if (trimmed === "") return { kind: "blank" };
  if (!/^[1-9]\d?$/.test(trimmed)) return { kind: "invalid" };
  const strokes = Number(trimmed);
  if (!Number.isInteger(strokes) || strokes < 1 || strokes > 20) return { kind: "invalid" };
  return { kind: "score", strokes };
}

export function scorecardInputsFromCard(card: LocalScorecard): string[] {
  return card.holes.map((hole) => (hole.strokes === null ? "" : String(hole.strokes)));
}

export type ScorecardValidation =
  | { ok: true; holes: LocalScorecardHoleInput[] }
  | { ok: false; message: string; holeNumbers: number[] };

/**
 * Validates the 18 inputs against the card's holes. Blank stays null; an out-of-range or
 * unreadable value blocks the save and names the holes in words so the error is not colour-only.
 */
export function validateScorecardInputs(
  card: LocalScorecard,
  inputs: readonly string[],
): ScorecardValidation {
  const holes: LocalScorecardHoleInput[] = [];
  const invalidHoles: number[] = [];
  for (let index = 0; index < card.holes.length; index += 1) {
    const hole = card.holes[index];
    if (!hole) continue;
    const raw = inputs[index] ?? "";
    const parsed = parseStrokesInput(raw);
    if (parsed.kind === "invalid") {
      invalidHoles.push(hole.number);
      continue;
    }
    holes.push({ number: hole.number, strokes: parsed.kind === "score" ? parsed.strokes : null });
  }
  if (invalidHoles.length > 0) {
    const list = invalidHoles.join(", ");
    const label = invalidHoles.length === 1 ? `hole ${list}` : `holes ${list}`;
    return {
      ok: false,
      message: `Enter a score from 1 to 20 for ${label}, or leave it blank.`,
      holeNumbers: invalidHoles,
    };
  }
  return { ok: true, holes };
}
