import {
  clubToday,
  dateRange,
  type EventPhase,
  type GuestHomeEvent,
  SAMPLE_VENUE_NAME,
  sampleGuestHomeEvent,
} from "@teeline/core";
import { useRouter } from "expo-router";
import { useCallback, useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { EmptyState } from "@/components/EmptyState";
import { LocalHostNotice } from "@/components/LocalHostNotice";
import { PersonalEventSummary } from "@/components/PersonalEventSummary";
import { Screen } from "@/components/Screen";
import { StatusPill } from "@/components/StatusPill";
import { fetchLocalMe, type LocalSession } from "@/lib/local-host";
import { describeLocalHostError } from "@/lib/personal-helpers";
import { usePersonalSession } from "@/lib/personal-session";
import { loadHomeData } from "@/lib/public-queries";
import { isSampleMode } from "@/lib/sample-mode";
import { useLocalLoad } from "@/lib/use-local-load";
import { usePublicLoad } from "@/lib/use-public-load";
import { colors, fonts, neutral, radii, spacing, textStyles } from "@/theme";

function phaseLabel(phase: EventPhase | null): string {
  if (phase === "upcoming") return "Upcoming";
  if (phase === "live") return "Live now";
  if (phase === "completed") return "Completed";
  return "Published";
}

/**
 * Home (My Tournament). When signed in to the laptop local sample host, the personal tee-off card
 * comes from `/local/me` and is clearly labelled as local sample data. When signed out, the guest
 * view is unchanged: without public Supabase settings (or with EXPO_PUBLIC_DEMO=1) the bundled
 * sample event preview shows; otherwise the published event comes from the public RPCs. Sample
 * guest data and personal data are never mixed.
 */
export default function HomeScreen() {
  const { ready, session, signOut } = usePersonalSession();

  if (!ready) {
    return (
      <Screen eyebrow="Home" title="My tournament">
        <EmptyState
          status="Loading"
          title="Checking your session"
          body="Reading your saved local sample sign-in."
        />
      </Screen>
    );
  }
  if (session) {
    return <PersonalHomeScreen session={session} signOut={signOut} />;
  }
  return isSampleMode() ? <SampleHomeScreen /> : <LiveHomeScreen />;
}

function PersonalHomeScreen({
  session,
  signOut,
}: {
  session: LocalSession;
  signOut: () => Promise<void>;
}) {
  const router = useRouter();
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

  return (
    <Screen eyebrow="Home" title={session.player.name}>
      <LocalHostNotice />
      {state.status === "loading" ? (
        <EmptyState
          status="Loading"
          title="Loading your tee-off"
          body="Reading your entry from the laptop local host."
        />
      ) : null}

      {state.status === "failed" ? (
        <>
          <EmptyState
            status="Unavailable"
            title="Could not load your tournament card"
            body={describeLocalHostError(state.error)}
          />
          <ActionButton label="Try again" onPress={reload} />
        </>
      ) : null}

      {state.status === "loaded" ? (
        <>
          <PersonalEventSummary
            event={state.value.event}
            entry={state.value.entry}
            emptyNote="No event or entry is assigned to this sample account on the laptop local host yet."
          />
          <View style={styles.actions}>
            {state.value.entry ? (
              <ActionButton
                label="Open my scorecard"
                accessibilityLabel="Open my scorecard"
                onPress={() => router.push("/score")}
              />
            ) : null}
            <ActionButton label="Refresh" variant="outline" onPress={reload} />
            <ActionButton
              label="My Golf"
              variant="outline"
              accessibilityLabel="Open My Golf"
              onPress={() => router.push("/my-golf")}
            />
          </View>
        </>
      ) : null}

      <ActionButton
        label="Sign out"
        variant="outline"
        accessibilityLabel="Sign out of the local sample host"
        onPress={() => {
          void signOut();
        }}
      />
    </Screen>
  );
}

function SampleHomeScreen() {
  const event = sampleGuestHomeEvent(clubToday());
  return (
    <Screen eyebrow="Home" title={event.name} titleRole="event" sample>
      <EventCard
        event={event}
        venue={SAMPLE_VENUE_NAME}
        note="This sample preview shows the public guest view. Your tee-off time, pair and scorecard appear after sign-in, planned for a later update."
      />
    </Screen>
  );
}

function LiveHomeScreen() {
  const { state, reload } = usePublicLoad(loadHomeData);

  if (state.status === "loading") {
    return (
      <Screen eyebrow="Home" title="My tournament">
        <EmptyState
          status="Loading"
          title="Loading the published event"
          body="Reading the public event data."
        />
      </Screen>
    );
  }

  if (state.status === "failed") {
    return (
      <Screen eyebrow="Home" title="My tournament">
        <EmptyState
          status="Unavailable"
          title="Could not load the published event"
          body="The public event data could not be reached and no sample event is shown."
        />
        <ActionButton label="Try again" onPress={reload} />
      </Screen>
    );
  }

  const outcome = state.outcome;
  if (outcome.kind === "not-connected") {
    return (
      <Screen eyebrow="Home" title="My tournament">
        <EmptyState
          status="Not connected"
          title="Not connected to live data"
          body="This build has no public Supabase URL and anon key. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart the app."
        />
      </Screen>
    );
  }

  if (outcome.kind === "unreachable") {
    return (
      <Screen eyebrow="Home" title="My tournament">
        <EmptyState
          status="Unavailable"
          title="Could not load the published event"
          body="The public event data could not be reached. Check your connection and try again. No sample event is shown."
        />
        <ActionButton label="Try again" onPress={reload} />
      </Screen>
    );
  }

  const { event, unreadable } = outcome.value;

  if (!event) {
    if (unreadable) {
      return (
        <Screen eyebrow="Home" title="My tournament">
          <EmptyState
            status="Unavailable"
            title="The published event could not be read"
            body="The server answered with data this app could not read safely, so nothing is shown."
          />
          <ActionButton label="Try again" onPress={reload} />
        </Screen>
      );
    }
    return (
      <Screen eyebrow="Home" title="My tournament">
        <EmptyState
          status="Not published"
          title="No event is published yet"
          body="The organizer has not published an event for guests yet. Check back when the next tournament is announced."
        />
        <ActionButton label="Check again" onPress={reload} />
      </Screen>
    );
  }

  return (
    <Screen eyebrow="Home" title={event.name} titleRole="event">
      <EventCard
        event={event}
        venue={event.venue}
        note="This is the public guest view. Your tee-off time, pair and scorecard appear after sign-in, planned for a later update."
      />
    </Screen>
  );
}

const VENUE_TO_BE_CONFIRMED = "Venue to be confirmed";

function EventCard({
  event,
  venue,
  note,
}: {
  event: GuestHomeEvent;
  venue: string | null;
  note: string;
}) {
  const dates = dateRange(event.dates);
  return (
    <View style={styles.card}>
      <StatusPill label={phaseLabel(event.phase)} />
      <View style={styles.factRow}>
        <Text style={styles.factLabel}>Dates</Text>
        <Text style={styles.factValue}>{dates}</Text>
      </View>
      <View style={styles.factRow}>
        <Text style={styles.factLabel}>Venue</Text>
        <Text style={styles.factValue}>{venue ?? VENUE_TO_BE_CONFIRMED}</Text>
      </View>
      <Text style={textStyles.bodyMuted}>{note}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: {
    marginTop: spacing[2],
    gap: spacing[3],
  },
  card: {
    marginTop: spacing[2],
    backgroundColor: neutral.surfaceRaised,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: neutral.line,
    padding: spacing[6],
    gap: spacing[4],
  },
  factRow: {
    gap: spacing[1],
  },
  factLabel: {
    fontFamily: fonts.title,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.inkMuted,
  },
  factValue: {
    ...textStyles.body,
    color: colors.ink,
  },
});
