import {
  clubToday,
  dateRange,
  type EventPhase,
  type GuestHomeEvent,
  SAMPLE_VENUE_NAME,
  sampleGuestHomeEvent,
} from "@teeline/core";
import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { StatusPill } from "@/components/StatusPill";
import { loadHomeData } from "@/lib/public-queries";
import { isSampleMode } from "@/lib/sample-mode";
import { usePublicLoad } from "@/lib/use-public-load";
import { colors, fonts, neutral, radii, spacing, textStyles } from "@/theme";

function phaseLabel(phase: EventPhase | null): string {
  if (phase === "upcoming") return "Upcoming";
  if (phase === "live") return "Live now";
  if (phase === "completed") return "Completed";
  return "Published";
}

/**
 * Home (My Tournament), guest view. Without public Supabase settings (or with EXPO_PUBLIC_DEMO=1)
 * the app shows the bundled sample event preview; otherwise it shows the published event's name,
 * venue, dates and status from the public programme/event reads. A signed-in player's tee-off
 * card, pair and scorecard arrive with auth in a later task. Live reads never fall back to sample.
 */
export default function HomeScreen() {
  return isSampleMode() ? <SampleHomeScreen /> : <LiveHomeScreen />;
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
