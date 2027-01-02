import { formatIsoDate } from "@teeline/core";
import { useRouter } from "expo-router";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { EmptyState } from "@/components/EmptyState";
import { FactRow } from "@/components/FactRow";
import { LocalHostNotice } from "@/components/LocalHostNotice";
import { Screen } from "@/components/Screen";
import { StatusPill } from "@/components/StatusPill";
import {
  fetchLocalMe,
  fetchLocalScorecard,
  type LocalMe,
  type LocalResult,
  type LocalScorecard,
  type LocalScorecardHole,
  type LocalSession,
  saveLocalScorecard,
} from "@/lib/local-host";
import {
  describeLocalHostError,
  formatGross,
  formatScorecardStatus,
  formatToParLabel,
  PERSONAL_CARD_NOT_OFFICIAL_NOTE,
  sanitizeStrokesInput,
  scorecardInputsFromCard,
  validateScorecardInputs,
} from "@/lib/personal-helpers";
import { usePersonalSession } from "@/lib/personal-session";
import { useLocalLoad } from "@/lib/use-local-load";
import { colors, fonts, neutral, radii, spacing, textStyles, touchTarget } from "@/theme";

interface ScoreContext {
  me: LocalMe;
  card: LocalScorecard | null;
}

async function loadScoreContext(
  token: string,
  signal: AbortSignal,
): Promise<LocalResult<ScoreContext>> {
  const meResult = await fetchLocalMe(token, signal);
  if (!meResult.ok) return meResult;
  const entry = meResult.value.entry;
  if (!entry) return { ok: true, value: { me: meResult.value, card: null } };
  const cardResult = await fetchLocalScorecard(token, entry.tournamentId, entry.dayNumber, signal);
  if (!cardResult.ok) return cardResult;
  return { ok: true, value: { me: meResult.value, card: cardResult.value } };
}

/**
 * Context Score route. Signed in to the laptop local sample host, it loads the personal scorecard
 * for the player's entry, accepts 18 hole scores (1-20 or blank), saves drafts or submits the card
 * and shows the server's status, gross and to-par. The card is personal and clearly not the club's
 * official card. Signed out it shows an honest sign-in prompt and accepts no scores.
 */
export default function ScoreScreen() {
  const { ready, session, configured, signOut } = usePersonalSession();
  const router = useRouter();

  if (!ready) {
    return (
      <ScoreFrame title="My scorecard">
        <EmptyState
          status="Loading"
          title="Checking your session"
          body="Reading your saved local sample sign-in."
        />
      </ScoreFrame>
    );
  }

  if (!session) {
    return (
      <ScoreFrame title="My scorecard">
        <EmptyState
          status={configured ? "Signed out" : "Local host not configured"}
          title="Sign in to keep your own scorecard"
          body={
            configured
              ? "Sign in with your local sample account to load your personal card from the laptop local host. A personal card is never the club's official card."
              : "This build has no laptop local host address, so personal score entry is unavailable. Guests can still browse the guest view. Set EXPO_PUBLIC_SUPABASE_URL to the laptop local host, then restart or rebuild the app."
          }
        />
        <ActionButton
          label="Sign in"
          accessibilityLabel="Sign in to your scorecard"
          onPress={() => router.push("/sign-in")}
        />
      </ScoreFrame>
    );
  }

  return <SignedInScore session={session} signOut={signOut} />;
}

function ScoreFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Screen eyebrow="Score" title={title}>
      {children}
    </Screen>
  );
}

function SignOutButton({ signOut }: { signOut: () => Promise<void> }) {
  return (
    <ActionButton
      label="Sign out"
      variant="outline"
      accessibilityLabel="Sign out of the local sample host"
      onPress={() => {
        void signOut();
      }}
    />
  );
}

function SignedInScore({
  session,
  signOut,
}: {
  session: LocalSession;
  signOut: () => Promise<void>;
}) {
  const load = useCallback(
    (signal: AbortSignal) => loadScoreContext(session.token, signal),
    [session.token],
  );
  const { state, reload } = useLocalLoad(load);

  useEffect(() => {
    if (state.status === "failed" && state.error.kind === "unauthorized") {
      void signOut();
    }
  }, [state, signOut]);

  if (state.status === "loading") {
    return (
      <ScoreFrame title="My scorecard">
        <LocalHostNotice />
        <Text style={textStyles.bodyMuted}>{PERSONAL_CARD_NOT_OFFICIAL_NOTE}</Text>
        <EmptyState
          status="Loading"
          title="Loading your scorecard"
          body="Reading your entry and card from the laptop local host."
        />
      </ScoreFrame>
    );
  }

  if (state.status === "failed") {
    return (
      <ScoreFrame title="My scorecard">
        <LocalHostNotice />
        <Text style={textStyles.bodyMuted}>{PERSONAL_CARD_NOT_OFFICIAL_NOTE}</Text>
        <EmptyState
          status="Unavailable"
          title="Could not load your scorecard"
          body={describeLocalHostError(state.error)}
        />
        <ActionButton label="Try again" onPress={reload} />
        <SignOutButton signOut={signOut} />
      </ScoreFrame>
    );
  }

  const { me, card } = state.value;
  const title = me.event?.name ?? "My scorecard";
  const titleRole = me.event ? "event" : "title";

  if (!card) {
    return (
      <Screen eyebrow="Score" title={title} titleRole={titleRole}>
        <LocalHostNotice />
        <Text style={textStyles.bodyMuted}>{PERSONAL_CARD_NOT_OFFICIAL_NOTE}</Text>
        <EmptyState
          status="No scorecard open"
          title="No scorecard is open for your entry"
          body="This sample account has no event entry with a round open for card entry on the laptop local host."
        />
        <ActionButton label="Try again" variant="outline" onPress={reload} />
        <SignOutButton signOut={signOut} />
      </Screen>
    );
  }

  return (
    <Screen eyebrow="Score" title={title} titleRole={titleRole}>
      <LocalHostNotice />
      <Text style={textStyles.bodyMuted}>{PERSONAL_CARD_NOT_OFFICIAL_NOTE}</Text>
      <ScorecardEditor
        initialCard={card}
        token={session.token}
        eventName={me.event?.name ?? null}
        signOut={signOut}
      />
    </Screen>
  );
}

type PendingAction = "draft" | "submit" | null;

interface EditorNotice {
  kind: "success" | "error";
  text: string;
}

function ScorecardEditor({
  initialCard,
  token,
  eventName,
  signOut,
}: {
  initialCard: LocalScorecard;
  token: string;
  eventName: string | null;
  signOut: () => Promise<void>;
}) {
  const [card, setCard] = useState(initialCard);
  const [inputs, setInputs] = useState<string[]>(() => scorecardInputsFromCard(initialCard));
  const [pending, setPending] = useState<PendingAction>(null);
  const [notice, setNotice] = useState<EditorNotice | null>(null);
  const [invalidHoles, setInvalidHoles] = useState<number[]>([]);
  const mountedRef = useRef(true);

  useEffect(
    () => () => {
      mountedRef.current = false;
    },
    [],
  );

  const handleChange = (index: number, raw: string) => {
    const clean = sanitizeStrokesInput(raw);
    setInputs((previous) => previous.map((value, i) => (i === index ? clean : value)));
    if (notice) setNotice(null);
    if (invalidHoles.length > 0) setInvalidHoles([]);
  };

  const handleSave = async (submit: boolean) => {
    if (pending !== null) return;
    const validation = validateScorecardInputs(card, inputs);
    if (!validation.ok) {
      setInvalidHoles(validation.holeNumbers);
      setNotice({ kind: "error", text: validation.message });
      return;
    }
    setInvalidHoles([]);
    setNotice(null);
    setPending(submit ? "submit" : "draft");
    const result = await saveLocalScorecard(token, {
      tournamentId: card.tournamentId,
      dayNumber: card.dayNumber,
      submit,
      holes: validation.holes,
    });
    if (!mountedRef.current) return;
    setPending(null);
    if (!result.ok) {
      if (result.error.kind === "unauthorized") {
        void signOut();
        return;
      }
      setNotice({ kind: "error", text: describeLocalHostError(result.error) });
      return;
    }
    const saved = result.value;
    setCard(saved);
    setInputs(scorecardInputsFromCard(saved));
    setNotice({
      kind: "success",
      text:
        saved.status === "submitted"
          ? submit
            ? "Card submitted to the laptop local sample host. It is still not the club's official card until the desk confirms it."
            : "Saved to the laptop local sample host. The card is marked submitted and is still not the club's official card."
          : "Draft saved to the laptop local sample host.",
    });
  };

  const busy = pending !== null;

  return (
    <>
      <View style={styles.card}>
        <View style={styles.badgeRow}>
          <StatusPill label={formatScorecardStatus(card.status)} />
          <StatusPill label="Not official" />
        </View>
        <FactRow label="Event" value={eventName ?? card.tournamentId} valueRole="event" />
        <FactRow label="Day" value={`Day ${card.dayNumber}`} />
        <FactRow label="Date" value={formatIsoDate(card.playDate) ?? card.playDate} />
        <FactRow label="Gross" value={formatGross(card.gross)} />
        <FactRow label="To par" value={formatToParLabel(card.toPar)} />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionHeading}>Holes</Text>
        {card.holes.map((hole: LocalScorecardHole, index: number) => {
          const invalid = invalidHoles.includes(hole.number);
          return (
            <View key={hole.number} style={styles.holeRow}>
              <View style={styles.holeInfo}>
                <Text style={styles.holeNumber}>Hole {hole.number}</Text>
                <Text style={styles.holeMeta}>
                  Par {hole.par} · SI {hole.strokeIndex}
                </Text>
              </View>
              <TextInput
                value={inputs[index] ?? ""}
                onChangeText={(value) => handleChange(index, value)}
                editable={!busy}
                accessibilityLabel={`Hole ${hole.number}, par ${hole.par}, stroke index ${hole.strokeIndex}, strokes`}
                accessibilityHint="Enter a score from 1 to 20, or leave blank"
                accessibilityState={{ disabled: busy }}
                placeholder="—"
                placeholderTextColor={colors.inkMuted}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
                style={[styles.strokeInput, invalid && styles.strokeInputInvalid]}
              />
            </View>
          );
        })}
      </View>

      {notice ? (
        <View
          style={styles.notice}
          accessible
          accessibilityRole="text"
          accessibilityLiveRegion={notice.kind === "error" ? "assertive" : "polite"}
        >
          <StatusPill label={notice.kind === "success" ? "Saved" : "Check scores"} />
          <Text style={textStyles.body}>{notice.text}</Text>
        </View>
      ) : null}

      <View style={styles.buttons}>
        <ActionButton
          label={pending === "draft" ? "Saving draft…" : "Save draft"}
          accessibilityLabel="Save draft to the local sample host"
          variant="outline"
          disabled={busy}
          busy={pending === "draft"}
          onPress={() => {
            void handleSave(false);
          }}
        />
        <ActionButton
          label={pending === "submit" ? "Submitting…" : "Submit card"}
          accessibilityLabel="Submit card to the local sample host"
          disabled={busy}
          busy={pending === "submit"}
          onPress={() => {
            void handleSave(true);
          }}
        />
        <SignOutButton signOut={signOut} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing[2],
    backgroundColor: neutral.surfaceRaised,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: neutral.line,
    padding: spacing[6],
    gap: spacing[4],
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[2],
  },
  sectionHeading: {
    fontFamily: fonts.titleBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.inkMuted,
  },
  holeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[3],
    paddingVertical: spacing[2],
    borderTopWidth: 1,
    borderTopColor: neutral.line,
  },
  holeInfo: {
    flex: 1,
    gap: 2,
  },
  holeNumber: {
    fontFamily: fonts.bodyStrong,
    fontSize: 15,
    lineHeight: 20,
    color: colors.ink,
  },
  holeMeta: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.inkMuted,
    fontVariant: ["tabular-nums"],
  },
  strokeInput: {
    width: 64,
    minHeight: touchTarget,
    backgroundColor: colors.ivory,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: neutral.line,
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
    textAlign: "center",
    fontFamily: fonts.bodyStrong,
    fontSize: 18,
    lineHeight: 24,
    color: colors.ink,
    fontVariant: ["tabular-nums"],
  },
  strokeInputInvalid: {
    borderWidth: 2,
    borderColor: colors.goldInk,
  },
  notice: {
    marginTop: spacing[2],
    backgroundColor: neutral.surfaceRaised,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.gold,
    padding: spacing[4],
    gap: spacing[2],
  },
  buttons: {
    marginTop: spacing[2],
    gap: spacing[3],
  },
});
