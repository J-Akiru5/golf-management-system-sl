import { useRouter } from "expo-router";
import { useCallback, useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { EmptyState } from "@/components/EmptyState";
import { FactRow } from "@/components/FactRow";
import { LocalHostNotice } from "@/components/LocalHostNotice";
import { PersonalEventSummary } from "@/components/PersonalEventSummary";
import { Screen } from "@/components/Screen";
import { fetchLocalMe, type LocalSession } from "@/lib/local-host";
import { useOnboarding } from "@/lib/onboarding-context";
import { describeLocalHostError, displayOrDash } from "@/lib/personal-helpers";
import { usePersonalSession } from "@/lib/personal-session";
import { useLocalLoad } from "@/lib/use-local-load";
import { colors, fonts, neutral, radii, spacing } from "@/theme";

/**
 * My Golf. Signed in to the laptop local sample host, it shows the player's own sample profile and
 * current event entry (clearly labelled local sample data, never official club data). Signed out,
 * it shows an honest sign-in prompt with no invented personal values. "How TeeLine works" replays
 * the onboarding guide in both states.
 */
export default function MyGolfScreen() {
  const { ready, session, configured, signOut } = usePersonalSession();
  const { showOnboarding } = useOnboarding();

  if (!ready) {
    return (
      <Screen eyebrow="My Golf" title="My golf">
        <EmptyState
          status="Loading"
          title="Checking your session"
          body="Reading your saved local sample sign-in."
        />
      </Screen>
    );
  }

  if (!session) {
    return <SignedOutMyGolf configured={configured} showOnboarding={showOnboarding} />;
  }

  return <SignedInMyGolf session={session} signOut={signOut} showOnboarding={showOnboarding} />;
}

function SignedOutMyGolf({
  configured,
  showOnboarding,
}: {
  configured: boolean;
  showOnboarding: () => void;
}) {
  const router = useRouter();
  return (
    <Screen eyebrow="My Golf" title="My golf">
      <EmptyState
        status={configured ? "Signed out" : "Local host not configured"}
        title="My Golf needs sign-in"
        body={
          configured
            ? "Sign in with your local sample account to see your profile and event entry. Only your own data is shown; the laptop sample host is not the club's official member system."
            : "This build has no laptop local host address, so personal sign-in is unavailable. You can still browse the guest view. Set EXPO_PUBLIC_SUPABASE_URL to the laptop local host, then restart or rebuild the app."
        }
      />
      <ActionButton
        label="Sign in"
        accessibilityLabel="Sign in to My Golf"
        onPress={() => router.push("/sign-in")}
      />
      <ActionButton
        label="How TeeLine works"
        accessibilityLabel="How TeeLine works: replay the welcome guide"
        variant="outline"
        onPress={showOnboarding}
      />
    </Screen>
  );
}

function SignedInMyGolf({
  session,
  signOut,
  showOnboarding,
}: {
  session: LocalSession;
  signOut: () => Promise<void>;
  showOnboarding: () => void;
}) {
  const load = useCallback(
    (signal: AbortSignal) => fetchLocalMe(session.token, signal),
    [session.token],
  );
  const { state, reload } = useLocalLoad(load);

  useEffect(() => {
    if (state.status === "failed" && state.error.kind === "unauthorized") {
      void signOut();
    }
  }, [state, signOut]);

  const player = session.player;
  const clubEvent =
    state.status === "loaded"
      ? displayOrDash(state.value.event?.name)
      : state.status === "failed"
        ? "Unavailable"
        : "Loading…";

  return (
    <Screen eyebrow="My Golf" title={player.name}>
      <LocalHostNotice />

      <View style={styles.card}>
        <Text style={styles.cardHeading}>Profile</Text>
        <FactRow label="Name" value={player.name} />
        <FactRow label="Email" value={player.email} />
        <FactRow label="Home course" value={displayOrDash(player.homeCourse)} />
        <FactRow label="Club / event" value={clubEvent} />
        <FactRow label="Flight" value={displayOrDash(player.flight)} />
        <FactRow label="Category" value={displayOrDash(player.category)} />
        <FactRow label="Index" value={displayOrDash(player.index)} />
      </View>

      {state.status === "loading" ? (
        <EmptyState
          status="Loading"
          title="Loading your event entry"
          body="Reading your entry from the laptop local host."
        />
      ) : null}

      {state.status === "failed" ? (
        <>
          <EmptyState
            status="Unavailable"
            title="Could not load your event entry"
            body={describeLocalHostError(state.error)}
          />
          <ActionButton label="Try again" onPress={reload} />
        </>
      ) : null}

      {state.status === "loaded" ? (
        <PersonalEventSummary
          event={state.value.event}
          entry={state.value.entry}
          heading="Current event and entry"
          emptyNote="No event or entry is assigned to this sample account on the laptop local host yet."
        />
      ) : null}

      <View style={styles.actions}>
        <ActionButton
          label="How TeeLine works"
          accessibilityLabel="How TeeLine works: replay the welcome guide"
          onPress={showOnboarding}
        />
        <ActionButton
          label="Sign out"
          variant="outline"
          accessibilityLabel="Sign out of the local sample host"
          onPress={() => {
            void signOut();
          }}
        />
      </View>
    </Screen>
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
  cardHeading: {
    fontFamily: fonts.titleBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.inkMuted,
  },
  actions: {
    marginTop: spacing[2],
    gap: spacing[3],
  },
});
