"use client";

import { ChevronLeft, ChevronRight, Lock, Minus, Plus, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PlayerOfflineNotice } from "@/components/player/OfflinePortal";
import { useI18n } from "@/lib/i18n/context";
import type { Translate, TranslationKey } from "@/lib/i18n/t";
import { loadPersonalCardStorage, savePersonalCardStorage } from "@/lib/offline/store";
import type { PortalScorecard } from "@/lib/player/portal";
import {
  latestSubmissionForRound,
  loadOwnScorecards,
  type OwnScorecard,
  type PersonalCardStatus,
  type SubmitFailureReason,
  submissionStatusView,
  submitPersonalCard,
} from "@/lib/player/scorecard-intake";
import {
  acknowledgeSubmission,
  type CardStorageState,
  clearHole,
  createPersonalDraftState,
  emptyCardStorage,
  enqueueSubmission,
  failSubmission,
  holeDraft,
  holeHasScore,
  holeNumbers,
  isRetryableReason,
  markAttempt,
  mergeRoundIntoStorage,
  nextRetryDelayMs,
  type PersonalDraftState,
  pendingSubmission,
  personalCardSummary,
  roundKeyFor,
  setHolePickedUp,
  setHoleStrokes,
  shouldAutoFlush,
  stepperStroke,
  submissionFor,
} from "@/lib/player/scorecard-personal";
import type { HoleDefinition } from "@/lib/scoring/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface PartnerScore {
  id: string | null;
  name: string;
  /** The partner's frozen published card for the active round, when the club has published one. */
  card: PortalScorecard | null;
}

export interface PersonalScorecardProps {
  userId: string;
  tournamentId: string;
  eventName: string;
  roundId: string | null;
  dayNumber: number;
  playDate: string;
  flight: string | null;
  playingHandicap: number | null;
  holeDefinitions: HoleDefinition[] | null;
  holeCount: number;
  partners: PartnerScore[];
  initialSubmissions: OwnScorecard[];
  initialStatus: "ok" | "not_installed" | "error";
  demo?: boolean;
}

type NoticeTone = "ok" | "warn" | "bad";
interface Notice {
  key: TranslationKey;
  tone: NoticeTone;
}

function noticeForStatus(status: PersonalCardStatus): Notice {
  if (status === "accepted") {
    return { key: "golfer.scorecard.statusAcceptedHelp", tone: "ok" };
  }
  if (status === "rejected") {
    return { key: "golfer.scorecard.statusRejected", tone: "bad" };
  }
  if (status === "superseded") {
    return { key: "golfer.scorecard.statusSuperseded", tone: "warn" };
  }
  return { key: "golfer.scorecard.sentNotice", tone: "ok" };
}

function noticeForFailure(reason: SubmitFailureReason): Notice {
  if (reason === "not_installed") {
    return { key: "golfer.scorecard.statusNotInstalled", tone: "warn" };
  }
  if (reason === "round_closed") return { key: "golfer.scorecard.roundClosed", tone: "bad" };
  if (reason === "capture_key_reused") {
    return { key: "golfer.scorecard.captureKeyReused", tone: "bad" };
  }
  if (reason === "auth") return { key: "golfer.scorecard.authExpired", tone: "bad" };
  if (reason === "invalid") return { key: "golfer.scorecard.invalidCard", tone: "bad" };
  if (reason === "network") return { key: "golfer.scorecard.retryFailed", tone: "warn" };
  return { key: "golfer.scorecard.sendFailed", tone: "bad" };
}

function formatStat(value: number | null, fallback: string): string {
  return value === null ? fallback : String(value);
}

function formatDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T12:00:00+08:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Manila",
  }).format(parsed);
}

/**
 * The player's personal scorecard for the active round.
 *
 * The card is personal and labelled not official. Drafts and the submission queue live on the
 * phone keyed by the signed-in account; sending uses the stable capture key and retries the same
 * key idempotently. The desk confirms or rejects the card, and the desk-confirmed card is the one
 * that counts. Par and stroke index appear only when verified hole definitions were supplied.
 */
export function PersonalScorecard({
  userId,
  tournamentId,
  eventName,
  roundId: initialRoundId,
  dayNumber,
  playDate,
  flight,
  playingHandicap,
  holeDefinitions,
  holeCount,
  partners,
  initialSubmissions,
  initialStatus,
  demo = false,
}: PersonalScorecardProps) {
  const { t } = useI18n();
  const roundKey = useMemo(
    () =>
      roundKeyFor({
        tournamentId,
        roundId: null,
        dayNumber,
        playDate,
      }),
    [tournamentId, dayNumber, playDate],
  );
  const initialDraft = useMemo(
    () =>
      createPersonalDraftState({
        roundKey,
        roundId: initialRoundId,
        dayNumber,
        playDate,
        holeCount,
        now: new Date().toISOString(),
      }),
    [roundKey, initialRoundId, dayNumber, playDate, holeCount],
  );
  const initialDraftRef = useRef(initialDraft);
  initialDraftRef.current = initialDraft;

  const [storage, setStorage] = useState<CardStorageState>(() =>
    mergeRoundIntoStorage(
      emptyCardStorage(userId, new Date().toISOString()),
      initialDraft,
      new Date().toISOString(),
    ),
  );
  const storageRef = useRef(storage);
  const hydratedRef = useRef(false);
  const [hydrated, setHydrated] = useState(false);

  const [hole, setHole] = useState(1);
  const [submissions, setSubmissions] = useState<OwnScorecard[]>(initialSubmissions);
  const [serverStatus, setServerStatus] = useState<"ok" | "not_installed" | "error">(initialStatus);
  const [online, setOnline] = useState(true);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [sendingKey, setSendingKey] = useState<string | null>(null);
  const flushingRef = useRef(false);

  const draft = storage.rounds[roundKey] ?? initialDraft;
  const currentDraft = useCallback(
    () => storageRef.current.rounds[roundKey] ?? initialDraftRef.current,
    [roundKey],
  );

  const updateDraft = useCallback(
    (updater: (state: PersonalDraftState) => PersonalDraftState): PersonalDraftState => {
      const now = new Date().toISOString();
      const currentStorage = storageRef.current;
      const current = currentStorage.rounds[roundKey] ?? initialDraftRef.current;
      const next = updater(current);
      if (next === current) return current;
      const merged = mergeRoundIntoStorage(currentStorage, next, now);
      storageRef.current = merged;
      setStorage(merged);
      if (hydratedRef.current) {
        void savePersonalCardStorage(userId, merged).catch(() => {});
      }
      return next;
    },
    [roundKey, userId],
  );

  const refreshSubmissions = useCallback(async () => {
    if (demo) return;
    try {
      const client = createSupabaseBrowserClient();
      const result = await loadOwnScorecards(client);
      if (result.ok) {
        setSubmissions(result.scorecards);
        setServerStatus("ok");
        return;
      }
      if (result.reason === "not_installed") {
        setServerStatus("not_installed");
        return;
      }
      setServerStatus((previous) => (previous === "ok" ? "ok" : "error"));
    } catch {
      setServerStatus((previous) => (previous === "ok" ? "ok" : "error"));
    }
  }, [demo]);

  // Load the phone's saved draft and queue, then ask the server for fresh status. Interactions
  // stay disabled until local storage has been read, so a first edit cannot overwrite a queue.
  useEffect(() => {
    let cancelled = false;
    const now = new Date().toISOString();
    void loadPersonalCardStorage(userId)
      .then((loaded) => {
        if (cancelled) return;
        const stored = loaded?.rounds[roundKey] ?? null;
        const base = loaded ?? emptyCardStorage(userId, now);
        let next: CardStorageState;
        if (stored) {
          const synced =
            initialRoundId && stored.roundId !== initialRoundId
              ? { ...stored, roundId: initialRoundId }
              : stored;
          next = synced === stored ? base : mergeRoundIntoStorage(base, synced, now);
        } else {
          const fresh =
            initialRoundId && initialDraftRef.current.roundId !== initialRoundId
              ? { ...initialDraftRef.current, roundId: initialRoundId }
              : initialDraftRef.current;
          next = mergeRoundIntoStorage(base, fresh, now);
        }
        storageRef.current = next;
        setStorage(next);
        hydratedRef.current = true;
        setHydrated(true);
        const active = next.rounds[roundKey];
        if (active) {
          const firstMissing =
            holeNumbers(active).find((number) => !holeHasScore(active.holes[number])) ?? 1;
          setHole(firstMissing);
        }
        if (!stored) {
          void savePersonalCardStorage(userId, next).catch(() => {});
        }
      })
      .catch(() => {
        if (cancelled) return;
        hydratedRef.current = true;
        setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, roundKey, initialRoundId]);

  useEffect(() => {
    if (demo) return;
    void refreshSubmissions();
  }, [demo, refreshSubmissions]);

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    setOnline(navigator.onLine !== false);
  }, []);

  const resolvedRoundId = useMemo(() => {
    if (initialRoundId) return initialRoundId;
    return (
      latestSubmissionForRound(submissions, {
        roundId: null,
        dayNumber,
        date: playDate,
      })?.roundId ?? null
    );
  }, [initialRoundId, submissions, dayNumber, playDate]);

  useEffect(() => {
    if (!hydrated || !resolvedRoundId) return;
    const current = currentDraft();
    if (current.roundId === resolvedRoundId) return;
    updateDraft((state) => ({ ...state, roundId: resolvedRoundId }));
  }, [hydrated, resolvedRoundId, currentDraft, updateDraft]);

  const flushQueue = useCallback(
    async (force = false) => {
      if (demo || flushingRef.current) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        if (force) setNotice({ key: "golfer.scorecard.offlineNotice", tone: "warn" });
        return;
      }
      const current = currentDraft();
      const item = pendingSubmission(current);
      if (!item) return;
      if (!force && !shouldAutoFlush(current, true, Date.now())) return;

      flushingRef.current = true;
      setSendingKey(item.captureKey);
      updateDraft((state) => markAttempt(state, item.captureKey, new Date().toISOString()));
      try {
        const client = createSupabaseBrowserClient();
        const result = await submitPersonalCard(client, {
          roundId: item.roundId,
          captureKey: item.captureKey,
          holes: item.holes,
          writtenTotal: item.writtenTotal,
        });
        if (result.ok) {
          updateDraft((state) =>
            acknowledgeSubmission(
              state,
              item.captureKey,
              { status: result.result.status, revision: result.result.revision },
              new Date().toISOString(),
            ),
          );
          setNotice(noticeForStatus(result.result.status));
          await refreshSubmissions();
        } else {
          updateDraft((state) =>
            failSubmission(state, item.captureKey, result.reason, new Date().toISOString()),
          );
          if (result.reason === "not_installed") setServerStatus("not_installed");
          setNotice(noticeForFailure(result.reason));
        }
      } catch {
        updateDraft((state) =>
          failSubmission(state, item.captureKey, "network", new Date().toISOString()),
        );
        setNotice(noticeForFailure("network"));
      } finally {
        flushingRef.current = false;
        setSendingKey(null);
      }
    },
    [currentDraft, demo, refreshSubmissions, updateDraft],
  );

  // Reconnect, returning to the tab and a bounded retry timer all retry the same queued key.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOnline = () => {
      setOnline(true);
      void flushQueue(true);
    };
    const onOffline = () => setOnline(false);
    const onVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine !== false) {
        void flushQueue(true);
      }
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [flushQueue]);

  useEffect(() => {
    if (!hydrated || demo || !online) return;
    const current = storageRef.current.rounds[roundKey] ?? initialDraftRef.current;
    const item = pendingSubmission(current);
    if (!item) return;
    if (item.lastError !== null && !isRetryableReason(item.lastError)) return;
    if (item.lastAttemptAt === null) {
      void flushQueue(false);
      return;
    }
    const due = Date.parse(item.lastAttemptAt) + nextRetryDelayMs(item.attempts);
    const wait = Number.isFinite(due) ? Math.max(0, due - Date.now()) : 0;
    const timer = window.setTimeout(() => {
      void flushQueue(false);
    }, wait);
    return () => window.clearTimeout(timer);
  }, [hydrated, demo, online, storage, roundKey, flushQueue]);

  const summary = useMemo(
    () => personalCardSummary(draft.holes, draft.holeCount, holeDefinitions, playingHandicap),
    [draft.holes, draft.holeCount, holeDefinitions, playingHandicap],
  );
  const complete = submissionFor(draft) !== null;
  const latest = useMemo(
    () =>
      latestSubmissionForRound(submissions, {
        roundId: resolvedRoundId,
        dayNumber,
        date: playDate,
      }),
    [submissions, resolvedRoundId, dayNumber, playDate],
  );
  const queued = pendingSubmission(draft);
  const targetRoundId = resolvedRoundId ?? draft.roundId;
  const alreadySent =
    draft.lastSyncedCaptureKey === draft.captureKey && latest?.status === "pending";
  const sending = sendingKey !== null && sendingKey === queued?.captureKey;
  const statusView = latest ? submissionStatusView(latest.status) : null;
  const currentNumber = Math.min(Math.max(1, hole), draft.holeCount);
  const currentDraftHole = holeDraft(draft, currentNumber);
  const currentDefinition =
    holeDefinitions?.find((definition) => definition.number === currentNumber) ?? null;
  const currentPar = currentDefinition?.par ?? null;
  const currentStrokeIndex = currentDefinition?.strokeIndex ?? null;
  const hasHoleData = summary.hasHoleData;

  const editHole = (updater: (state: PersonalDraftState) => PersonalDraftState) => {
    if (!hydrated) return;
    setNotice(null);
    updateDraft(updater);
  };

  const submit = () => {
    if (!hydrated || demo || sending || flushingRef.current) return;
    const current = currentDraft();
    if (submissionFor(current) === null) {
      setNotice({ key: "golfer.scorecard.submitNeedsAll", tone: "warn" });
      return;
    }
    const round = resolvedRoundId ?? current.roundId;
    if (!round) {
      setNotice({ key: "golfer.scorecard.submitNeedsRound", tone: "warn" });
      return;
    }
    const now = new Date().toISOString();
    updateDraft((state) => enqueueSubmission(state, now, round));
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setNotice({ key: "golfer.scorecard.queuedNotice", tone: "warn" });
      return;
    }
    void flushQueue(true);
  };

  const openStep = (next: number) => {
    const bounded = Math.min(Math.max(1, next), draft.holeCount);
    setHole(bounded);
    setNotice(null);
  };

  const disabled = !hydrated || demo || sending || serverStatus === "not_installed";
  const canSend =
    !disabled &&
    complete &&
    targetRoundId !== null &&
    !alreadySent &&
    !(queued !== null && sending);
  const blockingKey: TranslationKey | null = demo
    ? "golfer.scorecard.submitDisabledDemo"
    : serverStatus === "not_installed"
      ? "golfer.scorecard.statusNotInstalled"
      : !complete
        ? "golfer.scorecard.submitNeedsAll"
        : targetRoundId === null
          ? "golfer.scorecard.submitNeedsRound"
          : null;
  const submitLabel: TranslationKey = sending
    ? "golfer.scorecard.submitSending"
    : alreadySent
      ? "golfer.scorecard.submitSent"
      : draft.lastSyncedCaptureKey !== null
        ? "golfer.scorecard.submitAgain"
        : "golfer.scorecard.submit";

  return (
    <div className="player-page player-column grid gap-4" data-testid="personal-scorecard">
      <PlayerOfflineNotice path="/my/score" />

      <header className="grid gap-1">
        <p className="overline">{t("golfer.scorecard.eyebrow")}</p>
        <h1 className="font-serif text-[28px] leading-8 font-semibold">{eventName}</h1>
        <p className="hint flex flex-wrap gap-x-3 gap-y-1">
          <span>{t("golfer.scorecard.roundDay", { day: dayNumber })}</span>
          <span>{formatDate(playDate)}</span>
          {flight && <span>{t("golfer.scorecard.flight", { flight })}</span>}
          {playingHandicap !== null && (
            <span>{t("golfer.scorecard.playingHandicap", { handicap: playingHandicap })}</span>
          )}
        </p>
      </header>

      {demo && (
        <p className="notice" role="note">
          {t("golfer.scorecard.demoNotice")}
        </p>
      )}

      <div className="ps-label" role="note" data-testid="personal-card-label">
        <Lock className="size-4 shrink-0" aria-hidden="true" />
        <div className="grid gap-1">
          <p className="m-0 font-semibold">{t("golfer.scorecard.personalLabel")}</p>
          <p className="m-0 text-[13px] leading-[18px]">{t("golfer.scorecard.personalHelp")}</p>
        </div>
      </div>

      <section className="card grid gap-3" aria-labelledby="ps-status-h">
        <h2 id="ps-status-h" className="font-display text-[19px]">
          {t("golfer.scorecard.statusHeading")}
        </h2>
        {serverStatus === "not_installed" && (
          <p className="notice warn m-0" role="status">
            {t("golfer.scorecard.statusNotInstalled")}
          </p>
        )}
        {serverStatus === "error" && (
          <p className="notice warn m-0" role="status">
            {t("golfer.scorecard.statusUnavailable")}
          </p>
        )}
        {serverStatus === "ok" && latest && statusView && (
          <div className="grid gap-1">
            <p className="m-0 flex flex-wrap items-center gap-2">
              <span className={`pill ${statusView.tone}`} data-testid="card-status">
                {t(statusView.labelKey)}
              </span>
              <span className="hint">
                {t("golfer.scorecard.statusRevision", { revision: latest.revision })}
              </span>
            </p>
            {latest.status === "accepted" && (
              <>
                <p className="hint m-0">{t("golfer.scorecard.statusAcceptedHelp")}</p>
                <Link
                  href="/my/card"
                  className="inline-flex min-h-11 w-fit items-center font-semibold underline"
                >
                  {t("golfer.scorecard.openPublishedCard")}
                </Link>
              </>
            )}
            {latest.status === "rejected" && latest.decisionReason && (
              <p className="hint m-0">
                {t("golfer.scorecard.statusRejectedReason", { reason: latest.decisionReason })}
              </p>
            )}
          </div>
        )}
        {serverStatus === "ok" && !latest && (
          <p className="hint m-0">{t("golfer.scorecard.statusNone")}</p>
        )}
        {queued && !sending && (
          <p className="notice warn m-0" role="status">
            {queued.lastError === "not_installed"
              ? t("golfer.scorecard.statusNotInstalled")
              : !online
                ? t("golfer.scorecard.offlineNotice")
                : t("golfer.scorecard.queuedNotice")}
          </p>
        )}
        {notice && (
          <p
            className={`notice ${notice.tone} m-0`}
            role={notice.tone === "bad" ? "alert" : "status"}
            data-testid="card-notice"
          >
            {t(notice.key)}
          </p>
        )}
        <p className="hint m-0">{t("golfer.scorecard.legalNote")}</p>
      </section>

      <section className="card grid gap-3" aria-labelledby="ps-hole-h">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="ps-hole-h" className="font-display text-[19px]">
            {t("golfer.scorecard.holeTitle", { hole: currentNumber })}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="btn ghost min-h-11 min-w-11 px-2"
              onClick={() => openStep(currentNumber - 1)}
              disabled={currentNumber <= 1 || !hydrated}
              aria-label={t("golfer.scorecard.prevHole")}
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn ghost min-h-11 min-w-11 px-2"
              onClick={() => openStep(currentNumber + 1)}
              disabled={currentNumber >= draft.holeCount || !hydrated}
              aria-label={t("golfer.scorecard.nextHole")}
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <p className="ps-hole-number m-0 tnum" aria-hidden="true">
            {currentNumber}
          </p>
          <div className="flex flex-wrap items-center gap-2 pb-1">
            {currentPar !== null && (
              <span className="pill">{t("golfer.scorecard.par", { par: currentPar })}</span>
            )}
            {currentStrokeIndex !== null && (
              <span className="pill">
                {t("golfer.scorecard.strokeIndex", { si: currentStrokeIndex })}
              </span>
            )}
            {currentPar === null && currentStrokeIndex === null && (
              <span className="hint">{t("golfer.scorecard.holeEmpty")}</span>
            )}
          </div>
        </div>

        {!hasHoleData && <p className="hint m-0">{t("golfer.scorecard.holeDataNote")}</p>}

        <div className="ps-stepper" role="group" aria-label={t("golfer.scorecard.scoreLabel")}>
          <button
            type="button"
            className="ps-step"
            onClick={() =>
              editHole((state) =>
                setHoleStrokes(
                  state,
                  currentNumber,
                  stepperStroke(
                    currentDraftHole.pickedUp ? null : currentDraftHole.strokes,
                    -1,
                    currentPar,
                  ),
                  new Date().toISOString(),
                ),
              )
            }
            disabled={
              !hydrated || currentDraftHole.pickedUp || currentDraftHole.strokes === null || sending
            }
            aria-label={t("golfer.scorecard.decrease")}
          >
            <Minus className="size-6" aria-hidden="true" />
          </button>
          <div className="ps-step-value" aria-live="polite">
            <span className="sr">{t("golfer.scorecard.scoreLabel")}: </span>
            {currentDraftHole.pickedUp ? (
              <span>X</span>
            ) : currentDraftHole.strokes === null ? (
              <span className="text-ink-muted">—</span>
            ) : (
              <span>{currentDraftHole.strokes}</span>
            )}
          </div>
          <button
            type="button"
            className="ps-step"
            onClick={() =>
              editHole((state) =>
                setHoleStrokes(
                  state,
                  currentNumber,
                  stepperStroke(
                    currentDraftHole.pickedUp ? null : currentDraftHole.strokes,
                    1,
                    currentPar,
                  ),
                  new Date().toISOString(),
                ),
              )
            }
            disabled={!hydrated || sending}
            aria-label={t("golfer.scorecard.increase")}
          >
            <Plus className="size-6" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={`btn min-h-12 ${currentDraftHole.pickedUp ? "" : "ghost"}`}
            aria-pressed={currentDraftHole.pickedUp}
            onClick={() =>
              editHole((state) =>
                setHolePickedUp(
                  state,
                  currentNumber,
                  !currentDraftHole.pickedUp,
                  new Date().toISOString(),
                ),
              )
            }
            disabled={!hydrated || sending}
          >
            <X className="size-4" aria-hidden="true" />
            {currentDraftHole.pickedUp
              ? t("golfer.scorecard.pickUpUndo")
              : t("golfer.scorecard.pickUpAction")}
          </button>
          <button
            type="button"
            className="btn ghost min-h-12"
            onClick={() =>
              editHole((state) => clearHole(state, currentNumber, new Date().toISOString()))
            }
            disabled={
              !hydrated ||
              sending ||
              (!currentDraftHole.pickedUp && currentDraftHole.strokes === null)
            }
          >
            {t("golfer.scorecard.clearHole")}
          </button>
        </div>
      </section>

      <section className="card grid gap-2" aria-labelledby="ps-holes-h">
        <h2 id="ps-holes-h" className="font-display text-[19px]">
          {t("golfer.scorecard.holesNav")}
        </h2>
        <div className="ps-holes" role="group" aria-label={t("golfer.scorecard.holesNav")}>
          {holeNumbers(draft).map((number) => {
            const holeState = draft.holes[number];
            const entered = holeHasScore(holeState);
            const pickedUp = holeState?.pickedUp === true;
            const current = number === currentNumber;
            return (
              <button
                key={number}
                type="button"
                className="ps-hole-chip"
                aria-current={current ? "step" : undefined}
                aria-label={t("golfer.scorecard.holeTo", { hole: number })}
                data-entered={entered ? "true" : "false"}
                data-picked-up={pickedUp ? "true" : "false"}
                onClick={() => openStep(number)}
              >
                <span className="tnum">{pickedUp ? "X" : number}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="grid gap-2" aria-labelledby="ps-summary-h">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="ps-summary-h" className="font-display text-[19px]">
            {t("golfer.scorecard.summaryHeading")}
          </h2>
          <p className="hint m-0" role="status">
            {summary.complete
              ? t("golfer.scorecard.summaryComplete", { total: draft.holeCount })
              : t("golfer.scorecard.summaryPartial", {
                  count: summary.entered,
                  total: draft.holeCount,
                })}
          </p>
        </div>
        <dl className="ps-summary m-0">
          <div className="ps-figure">
            <dt>{t("golfer.scorecard.frontNine")}</dt>
            <dd className="tnum">
              {formatStat(summary.frontGross, t("golfer.scorecard.notAvailable"))}
            </dd>
          </div>
          {draft.holeCount > 9 && (
            <div className="ps-figure">
              <dt>{t("golfer.scorecard.backNine")}</dt>
              <dd className="tnum">
                {formatStat(summary.backGross, t("golfer.scorecard.notAvailable"))}
              </dd>
            </div>
          )}
          <div className="ps-figure">
            <dt>{t("golfer.scorecard.gross")}</dt>
            <dd className="tnum">
              {formatStat(summary.gross, t("golfer.scorecard.notAvailable"))}
            </dd>
          </div>
          <div className="ps-figure">
            <dt>{t("golfer.scorecard.net")}</dt>
            <dd className="tnum">{formatStat(summary.net, t("golfer.scorecard.notAvailable"))}</dd>
          </div>
          <div className="ps-figure">
            <dt>{t("golfer.scorecard.grossPoints")}</dt>
            <dd className="tnum">
              {formatStat(summary.grossPoints, t("golfer.scorecard.notAvailable"))}
            </dd>
          </div>
          <div className="ps-figure">
            <dt>{t("golfer.scorecard.netPoints")}</dt>
            <dd className="tnum">
              {formatStat(summary.netPoints, t("golfer.scorecard.notAvailable"))}
            </dd>
          </div>
        </dl>
        {hasHoleData ? (
          <p className="hint m-0">{t("golfer.scorecard.holeDataVerified")}</p>
        ) : (
          <p className="hint m-0">{t("golfer.scorecard.holeDataNote")}</p>
        )}
      </section>

      <section className="card grid gap-2" aria-labelledby="ps-partners-h">
        <h2 id="ps-partners-h" className="font-display text-[19px]">
          {t("golfer.scorecard.partnersHeading")}
        </h2>
        {partners.length === 0 ? (
          <p className="hint m-0">{t("golfer.scorecard.partnersNone")}</p>
        ) : (
          <ul className="plain gap-2">
            {partners.map((partner, index) => {
              const holeScore = partner.card?.holes.find((entry) => entry.hole === currentNumber);
              return (
                <li
                  key={partner.id ?? `${partner.name}-${index}`}
                  className="flex flex-wrap items-baseline justify-between gap-2"
                >
                  <span className="font-semibold">{partner.name}</span>
                  <span className="hint">
                    {partner.card
                      ? partnerTotalLabel(
                          t,
                          partner.card,
                          currentNumber,
                          holeScore
                            ? holeScore.pickedUp
                              ? "X"
                              : String(holeScore.grossStrokes)
                            : t("golfer.scorecard.notAvailable"),
                        )
                      : t("golfer.scorecard.partnerNoCard")}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card grid gap-3" aria-labelledby="ps-submit-h">
        <h2 id="ps-submit-h" className="font-display text-[19px]">
          {t("golfer.scorecard.submit")}
        </h2>
        {blockingKey && (
          <p className="hint m-0" role="status">
            {t(blockingKey)}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn gold min-h-12"
            onClick={submit}
            disabled={!canSend}
            data-testid="submit-card"
          >
            {t(submitLabel)}
          </button>
          {hydrated && (
            <p className="hint m-0" role="status">
              {t("golfer.scorecard.savedLocally")}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

function partnerTotalLabel(
  t: Translate,
  card: PortalScorecard,
  hole: number,
  holeText: string,
): string {
  const gross = card.grossStrokes === null ? t("golfer.scorecard.notAvailable") : card.grossStrokes;
  const points = card.grossPoints === null ? t("golfer.scorecard.notAvailable") : card.grossPoints;
  return `${t("golfer.scorecard.holeTitle", { hole })}: ${holeText} · ${t(
    "golfer.scorecard.partnerTotal",
    { gross, points },
  )}`;
}
