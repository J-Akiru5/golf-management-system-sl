"use client";

import { ChevronDown, ClipboardCheck } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  buildPlayerCardDiff,
  buildPlayerCardQueue,
  formatPlayerCardTime,
  type PlayerScorecardSubmission,
  validatePlayerCardRejectReason,
} from "@/lib/data/player-scorecards";
import {
  decidePlayerScorecard,
  loadRoundPlayerScorecards,
  PlayerScorecardsUnavailableError,
} from "@/lib/data/supabase/player-scorecards";
import { useI18n } from "@/lib/i18n/context";
import type { HoleDefinition, Scorecard } from "@/lib/scoring";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface PlayerCardQueuePlayer {
  playerId: string;
  playerName: string;
  flightName?: string | null;
}

export interface PlayerCardGroup {
  groupNumber: number;
  startHole: number | null;
}

export interface PlayerCardQueuePanelProps {
  roundId: string;
  dayNumber: number;
  clubId: string;
  players: readonly PlayerCardQueuePlayer[];
  cards: readonly Scorecard[];
  holes: readonly HoleDefinition[];
  /** Where each player sits in the day's draw, when the desk has it. */
  groups?: Readonly<Record<string, PlayerCardGroup>>;
  /** The demo has no player submissions; skip the staff-only database read there. */
  enabled?: boolean;
  busy: boolean;
  /** Changes when another part of the screen linked or decided a submission, to reload the queue. */
  refreshSignal?: number;
  /** Opens the normal desk workspace prefilled from this submission. */
  onUse: (submission: PlayerScorecardSubmission) => void;
  /** A decision was recorded; the screen can forget any pending prefill for that submission. */
  onDecision?: (submissionId: string) => void;
}

/**
 * The desk queue of cards a player submitted from their own phone.
 *
 * These rows are a source only: the badge says "not official" on every one. Use this card opens the
 * normal desk card workspace prefilled from the player's holes, and the desk still saves and
 * approves through the existing rules. The link to the approved desk card is made separately, never
 * by writing official scoring tables from this panel. Reject records a reason of at least 3
 * characters, which the player sees on their own card.
 */
export function PlayerCardQueuePanel({
  roundId,
  dayNumber,
  clubId,
  players,
  cards,
  holes,
  groups,
  enabled = true,
  busy,
  refreshSignal = 0,
  onUse,
  onDecision,
}: PlayerCardQueuePanelProps) {
  const { t } = useI18n();
  const [rows, setRows] = useState<PlayerScorecardSubmission[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const [notice, setNotice] = useState("");
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [rejectErrors, setRejectErrors] = useState<Record<string, string>>({});
  const [rejectingId, setRejectingId] = useState("");

  const load = useCallback(async () => {
    if (!enabled) {
      setRows([]);
      setError("");
      setUnavailable(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const next = await loadRoundPlayerScorecards(createSupabaseBrowserClient(), clubId, roundId);
      setRows(next);
      setUnavailable(false);
    } catch (reason) {
      setUnavailable(reason instanceof PlayerScorecardsUnavailableError);
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setLoading(false);
    }
  }, [clubId, enabled, roundId]);

  useEffect(() => {
    void load();
  }, [load, refreshSignal]);

  const queue = useMemo(() => buildPlayerCardQueue(rows), [rows]);
  const holeNumbers = useMemo(() => holes.map((hole) => hole.number), [holes]);

  async function reject(row: PlayerScorecardSubmission) {
    const checked = validatePlayerCardRejectReason(rejectReasons[row.id]);
    if (!checked.ok) {
      setRejectErrors((current) => ({
        ...current,
        [row.id]: t("desk.playerCards.rejectReasonRequired"),
      }));
      return;
    }
    setRejectingId(row.id);
    setRejectErrors((current) => ({ ...current, [row.id]: "" }));
    setNotice("");
    try {
      await decidePlayerScorecard(createSupabaseBrowserClient(), {
        submissionId: row.id,
        decision: "rejected",
        reason: checked.reason,
        scorecardId: null,
      });
      setRejectReasons((current) => ({ ...current, [row.id]: "" }));
      setNotice(t("desk.playerCards.rejectDone"));
      onDecision?.(row.id);
      await load();
    } catch (reason) {
      const message =
        reason instanceof PlayerScorecardsUnavailableError
          ? t("desk.playerCards.unavailable")
          : reason instanceof Error
            ? reason.message
            : String(reason);
      setRejectErrors((current) => ({ ...current, [row.id]: message }));
    } finally {
      setRejectingId("");
    }
  }

  return (
    <details className="card group" id="player-card-queue" open>
      <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-2">
        <ClipboardCheck className="size-4 text-fairway" aria-hidden="true" />
        <span className="font-semibold">
          {t("desk.playerCards.title")}
          {queue.pending.length ? ` (${queue.pending.length})` : ""}
        </span>
        <span className="hint">{t("desk.playerCards.hint")}</span>
        <ChevronDown
          className="ml-auto size-4 transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="mt-3 space-y-3">
        {notice && (
          <p className="notice ok m-0" role="status">
            {notice}
          </p>
        )}
        {!enabled ? (
          <p className="text-sm text-ink-muted">{t("desk.playerCards.demo")}</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                className="min-h-11"
                onClick={() => void load()}
                disabled={loading || busy}
              >
                {loading ? t("desk.playerCards.refreshing") : t("desk.playerCards.refresh")}
              </Button>
            </div>
            {unavailable && (
              <div className="notice warn" role="status">
                {t("desk.playerCards.unavailable")}
              </div>
            )}
            {error && !unavailable && (
              <p className="text-sm text-danger" role="alert">
                {error}
              </p>
            )}
            {loading && rows.length === 0 && (
              <p className="text-sm text-ink-muted">{t("desk.playerCards.loading")}</p>
            )}
            {!loading && !error && queue.pending.length === 0 && (
              <p className="text-sm text-ink-muted">{t("desk.playerCards.empty")}</p>
            )}
            {queue.pending.length > 0 && (
              <ul className="grid gap-3">
                {queue.pending.map((row) => {
                  const player = players.find((candidate) => candidate.playerId === row.playerId);
                  const playerName = player?.playerName ?? row.playerId;
                  const group = groups?.[row.playerId] ?? null;
                  const when = formatPlayerCardTime(row.submittedAt);
                  const diff = buildPlayerCardDiff(row, cards, row.playerId, holeNumbers);
                  const rejecting = rejectingId === row.id;
                  const details = [
                    t("desk.playerCards.day", { day: dayNumber }),
                    player?.flightName
                      ? t("desk.playerCards.className", { name: player.flightName })
                      : null,
                    group
                      ? group.startHole === null
                        ? t("desk.playerCards.group", { group: group.groupNumber })
                        : t("desk.playerCards.groupAndHole", {
                            group: group.groupNumber,
                            hole: group.startHole,
                          })
                      : null,
                    t("desk.playerCards.revision", { revision: row.revision }),
                    when
                      ? t("desk.playerCards.submittedAt", { when })
                      : t("desk.playerCards.submittedAtUnknown"),
                  ].filter((part): part is string => Boolean(part));

                  return (
                    <li key={row.id} className="rounded-md border border-line p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="m-0 flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{playerName}</span>
                            <span className="pill warn">{t("desk.playerCards.badge")}</span>
                          </p>
                          <p className="hint m-0">{details.join(" · ")}</p>
                        </div>
                        <span className="text-[12px] text-ink-muted">
                          {t("desk.playerCards.writtenTotal")}:{" "}
                          <b className="mono text-ink">{row.writtenTotal ?? "—"}</b>
                        </span>
                      </div>

                      <div
                        className="mt-2 grid grid-cols-9 gap-1 sm:grid-cols-[repeat(18,minmax(0,1fr))]"
                        role="group"
                        aria-label={t("desk.playerCards.holesLabel")}
                      >
                        {diff.holes.map((hole) => (
                          <div
                            key={hole.hole}
                            className={`rounded border px-1 py-0.5 text-center ${
                              hole.state === "mismatch"
                                ? "border-warning bg-warning-soft"
                                : "border-line bg-surface-sunken"
                            }`}
                            title={
                              hole.state === "mismatch"
                                ? t("desk.playerCards.diffHole", { value: hole.desk ?? "—" })
                                : undefined
                            }
                            aria-label={
                              hole.state === "mismatch"
                                ? `${hole.hole}: ${hole.submitted ?? "—"}. ${t("desk.playerCards.diffHole", { value: hole.desk ?? "—" })}`
                                : `${hole.hole}: ${hole.submitted ?? "—"}`
                            }
                          >
                            <span className="block text-[10px] leading-tight text-ink-muted">
                              {hole.hole}
                            </span>
                            <span className="block font-mono text-[13px] leading-tight font-semibold text-ink">
                              {hole.submitted ?? "—"}
                            </span>
                            {hole.state === "mismatch" && (
                              <span className="block truncate text-[9px] leading-tight font-semibold text-warning">
                                ≠ {hole.desk ?? "—"}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>

                      <p className="hint m-0 mt-2">
                        {diff.deskCardRevision !== null
                          ? `${t("desk.playerCards.deskCard", { revision: diff.deskCardRevision })}. `
                          : ""}
                        {diff.deskCardId === null
                          ? t("desk.playerCards.noDeskCard")
                          : diff.mismatchCount > 0
                            ? t("desk.playerCards.diffSummary", { count: diff.mismatchCount })
                            : t("desk.playerCards.diffMatch")}
                        {diff.writtenTotal.state === "mismatch"
                          ? ` ${t("desk.playerCards.writtenMismatch", {
                              submitted: diff.writtenTotal.submitted ?? "—",
                              desk: diff.writtenTotal.desk ?? "—",
                            })}`
                          : diff.writtenTotal.state === "match"
                            ? ` ${t("desk.playerCards.writtenMatch")}`
                            : ""}
                      </p>

                      <div className="mt-3 flex flex-wrap items-end gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          className="min-h-11"
                          disabled={busy || loading || rejectingId !== ""}
                          onClick={() => onUse(row)}
                        >
                          {t("desk.playerCards.useCard")}
                        </Button>
                        <label className="field min-w-[16rem] flex-1">
                          <span>{t("desk.playerCards.rejectReasonLabel")}</span>
                          <input
                            type="text"
                            value={rejectReasons[row.id] ?? ""}
                            onChange={(event) => {
                              const value = event.target.value;
                              setRejectReasons((current) => ({ ...current, [row.id]: value }));
                              if (rejectErrors[row.id]) {
                                setRejectErrors((current) => ({ ...current, [row.id]: "" }));
                              }
                            }}
                            placeholder={t("desk.playerCards.rejectReasonPlaceholder")}
                            aria-invalid={rejectErrors[row.id] ? true : undefined}
                            disabled={busy || rejecting}
                          />
                        </label>
                        <Button
                          variant="danger"
                          size="sm"
                          className="min-h-11"
                          disabled={busy || loading || rejectingId !== ""}
                          onClick={() => void reject(row)}
                        >
                          {rejecting
                            ? t("desk.playerCards.rejecting")
                            : t("desk.playerCards.reject")}
                        </Button>
                        {rejectErrors[row.id] && (
                          <p className="m-0 w-full text-sm text-danger" role="alert">
                            {rejectErrors[row.id]}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <details className="group">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
                {t("desk.playerCards.historyTitle")}
                {queue.history.length > 0 ? ` (${queue.history.length})` : ""}
              </summary>
              <div className="mt-2">
                {queue.history.length === 0 ? (
                  <p className="text-sm text-ink-muted">{t("desk.playerCards.historyEmpty")}</p>
                ) : (
                  <ul className="divide-y divide-line rounded-md border border-line">
                    {queue.history.map((row) => {
                      const player = players.find(
                        (candidate) => candidate.playerId === row.playerId,
                      );
                      const playerName = player?.playerName ?? row.playerId;
                      const decidedWhen = formatPlayerCardTime(row.decidedAt);
                      return (
                        <li key={row.id} className="grid gap-1 px-3 py-2 text-sm">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{playerName}</span>
                            <span className={`pill ${row.status === "accepted" ? "ok" : "bad"}`}>
                              {row.status === "accepted"
                                ? t("desk.playerCards.historyAccepted")
                                : t("desk.playerCards.historyRejected")}
                            </span>
                            <span className="hint">
                              {t("desk.playerCards.revision", { revision: row.revision })}
                              {decidedWhen
                                ? ` · ${t("desk.playerCards.historyDecidedAt", { when: decidedWhen })}`
                                : ""}
                            </span>
                          </div>
                          {row.status === "rejected" && row.decisionReason && (
                            <p className="m-0 text-ink-muted">
                              {t("desk.playerCards.historyReason", {
                                reason: row.decisionReason,
                              })}
                            </p>
                          )}
                          {row.status === "accepted" && (
                            <p className="hint m-0">{t("desk.playerCards.historyLinked")}</p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </details>
          </>
        )}
      </div>
    </details>
  );
}
