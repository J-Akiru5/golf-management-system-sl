/**
 * The public release state: which surfaces the desk is holding for one event, as
 * `public_release_state(p_tournament)` returns them. Booleans and the event id only, never the
 * stored object or an auth user id. Ported from `src/lib/data/public.ts`.
 */

import { isRecord, trimmedOrNull } from "../shared/guards";

/** The enforced surface keys, in the order the web release panel shows them. */
export const PUBLIC_RELEASE_SURFACES = [
  "pairings",
  "teeTimes",
  "roster",
  "leaderboard",
  "photos",
  "rules",
] as const;

export type PublicReleaseSurface = (typeof PUBLIC_RELEASE_SURFACES)[number];

export type PublicReleaseState = {
  tournamentId: string;
} & Record<PublicReleaseSurface, boolean>;

/**
 * Validates the JSON returned by `public_release_state()`. A response with no tournament id is
 * malformed and returns null. A partial object is read conservatively: a missing or non-boolean
 * key means released, because every key defaults to true and a client must never freeze a surface
 * on its own (the database gate is still authoritative).
 */
export function parsePublicReleaseState(value: unknown): PublicReleaseState | null {
  if (!isRecord(value)) return null;
  const tournamentId = trimmedOrNull(value.tournamentId);
  if (!tournamentId) return null;

  const state = { tournamentId } as PublicReleaseState;
  for (const surface of PUBLIC_RELEASE_SURFACES) {
    state[surface] = typeof value[surface] === "boolean" ? value[surface] : true;
  }
  return state;
}

/** True only when the desk has explicitly held this surface. */
export function releaseIsHeld(
  state: PublicReleaseState | null | undefined,
  surface: PublicReleaseSurface,
): boolean {
  return state?.[surface] === false;
}

/** The held surfaces, in panel order. */
export function heldReleaseSurfaces(
  state: PublicReleaseState | null | undefined,
): PublicReleaseSurface[] {
  if (!state) return [];
  return PUBLIC_RELEASE_SURFACES.filter((surface) => state[surface] === false);
}
