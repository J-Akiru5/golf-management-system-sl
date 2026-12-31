/**
 * Whether a round is active for the playing day. The scaffold has no data layer yet, so this is
 * always false and the tab bar shows Course. A later task replaces it with the portal's active
 * round rule (published entry, status ok, today is a playing day and a start exists) and a real
 * round query; the Score tab then replaces Course for the whole playing day.
 */
export function hasActiveRound(): boolean {
  return false;
}
