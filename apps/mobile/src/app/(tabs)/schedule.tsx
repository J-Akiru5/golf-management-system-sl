import {
  clubToday,
  dateRange,
  fmtTime,
  openingPairingDay,
  type PairingGroup,
  type PublicPairings,
  SAMPLE_PAIRINGS,
} from "@teeline/core";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { StatusPill } from "@/components/StatusPill";
import { loadScheduleData } from "@/lib/public-queries";
import { isSampleMode } from "@/lib/sample-mode";
import { usePublicLoad } from "@/lib/use-public-load";
import { colors, fonts, neutral, radii, spacing, textStyles, touchTarget } from "@/theme";

/**
 * Schedule & Flights, guest view: published pairings by day, with start hole, time and players.
 * Without public Supabase settings (or with EXPO_PUBLIC_DEMO=1) the bundled sample day is shown
 * with a sample-data notice; a configured build reads live pairings and never falls back.
 */
export default function ScheduleScreen() {
  return isSampleMode() ? <SampleScheduleScreen /> : <LiveScheduleScreen />;
}

function SampleScheduleScreen() {
  return <PairingsView pairings={SAMPLE_PAIRINGS} sample />;
}

function LiveScheduleScreen() {
  const { state, reload } = usePublicLoad(loadScheduleData);

  if (state.status === "loading") {
    return (
      <Screen eyebrow="Schedule" title="Schedule and flights">
        <EmptyState
          status="Loading"
          title="Loading the published pairings"
          body="Reading the public draw for the event."
        />
      </Screen>
    );
  }

  if (state.status === "failed") {
    return (
      <Screen eyebrow="Schedule" title="Schedule and flights">
        <EmptyState
          status="Unavailable"
          title="Could not load the published pairings"
          body="The public draw could not be reached and no sample draw is shown."
        />
        <ActionButton label="Try again" onPress={reload} />
      </Screen>
    );
  }

  const outcome = state.outcome;
  if (outcome.kind === "not-connected") {
    return (
      <Screen eyebrow="Schedule" title="Schedule and flights">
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
      <Screen eyebrow="Schedule" title="Schedule and flights">
        <EmptyState
          status="Unavailable"
          title="Could not load the published pairings"
          body="The public draw could not be reached. Check your connection and try again. No sample draw is shown."
        />
        <ActionButton label="Try again" onPress={reload} />
      </Screen>
    );
  }

  const { held, unavailable, pairings } = outcome.value;

  if (held) {
    return (
      <Screen eyebrow="Schedule" title="Schedule and flights">
        <EmptyState
          status="Pairings held"
          title="Pairings are not public right now"
          body="The organizer has not released the pairings for this event. They will appear here once released."
        />
        <ActionButton label="Check again" onPress={reload} />
      </Screen>
    );
  }

  if (unavailable) {
    return (
      <Screen eyebrow="Schedule" title="Schedule and flights">
        <EmptyState
          status="Unavailable"
          title="Pairings are not available yet"
          body="The published pairings could not be read from this event's database yet."
        />
        <ActionButton label="Check again" onPress={reload} />
      </Screen>
    );
  }

  if (!pairings) {
    return (
      <Screen eyebrow="Schedule" title="Schedule and flights">
        <EmptyState
          status="Not published"
          title="Pairings are not out yet"
          body="Published pairings will appear here after the organizer publishes the draw."
        />
        <ActionButton label="Check again" onPress={reload} />
      </Screen>
    );
  }

  return <PairingsView pairings={pairings} />;
}

function PairingsView({
  pairings,
  sample = false,
}: {
  pairings: PublicPairings;
  sample?: boolean;
}) {
  const [chosenDay, setChosenDay] = useState<number | null>(null);
  const today = clubToday();
  const openingDay = openingPairingDay(pairings.days, today);
  const activeDay =
    pairings.days.find((day) => day.dayNumber === (chosenDay ?? openingDay)) ??
    pairings.days[0] ??
    null;

  return (
    <Screen eyebrow="Schedule" title="Schedule and flights" sample={sample}>
      <View style={styles.headerCard}>
        <Text style={textStyles.eventTitle}>{pairings.tournamentName}</Text>
        <Text style={textStyles.bodyMuted}>
          {dateRange(pairings.days.map((day) => day.playDate))}
        </Text>
        {pairings.startFormat === "shotgun" ? (
          <Text style={textStyles.bodyMuted}>Shotgun start</Text>
        ) : (
          <Text style={textStyles.bodyMuted}>Two-tee start</Text>
        )}
      </View>

      {pairings.days.length > 1 && (
        <View style={styles.dayRow}>
          {pairings.days.map((day) => {
            const selected = activeDay?.dayNumber === day.dayNumber;
            const label = `${day.label}, ${dateRange([day.playDate])}`;
            return (
              <Pressable
                key={day.dayNumber}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected }}
                onPress={() => setChosenDay(day.dayNumber)}
                style={[styles.dayChip, selected && styles.dayChipSelected]}
              >
                <Text style={[styles.dayChipText, selected && styles.dayChipTextSelected]}>
                  {day.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {activeDay && (
        <View style={styles.dayHeading}>
          <Text accessibilityRole="header" style={textStyles.cardTitle}>
            {activeDay.label}
          </Text>
          <Text style={textStyles.bodyMuted}>{dateRange([activeDay.playDate])}</Text>
        </View>
      )}

      {pairings.skippedRows > 0 && (
        <View style={styles.notice}>
          <StatusPill label="Partial draw" />
          <Text style={textStyles.bodyMuted}>
            Part of the published draw could not be read.{" "}
            {pairings.skippedRows === 1
              ? "1 row is not shown."
              : `${pairings.skippedRows} rows are not shown.`}
          </Text>
        </View>
      )}

      {activeDay && activeDay.groups.length > 0 ? (
        activeDay.groups.map((group) => (
          <GroupCard key={`${activeDay.dayNumber}-${group.number}`} group={group} />
        ))
      ) : (
        <EmptyState
          status="No groups"
          title="No groups are published for this day"
          body="The published draw has no groups on this playing day."
        />
      )}
    </Screen>
  );
}

function GroupCard({ group }: { group: PairingGroup }) {
  const time = fmtTime(group.time) ?? group.time;
  return (
    <View style={styles.groupCard}>
      <View style={styles.groupHead}>
        <Text accessibilityRole="header" style={styles.groupTitle}>
          Group {group.number}
        </Text>
        <View style={styles.holePill}>
          <Text style={styles.holePillText}>Start hole {group.startHole}</Text>
        </View>
      </View>
      <Text style={styles.groupMeta}>
        {time} · {group.flight}
      </Text>
      <View style={styles.playerList}>
        {group.players.map((player, index) => (
          <Text key={`${player.id ?? player.name}-${index}`} style={styles.playerName}>
            {player.name}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerCard: {
    marginTop: spacing[2],
    backgroundColor: neutral.surfaceRaised,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: neutral.line,
    padding: spacing[6],
    gap: spacing[2],
  },
  dayRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[2],
  },
  dayChip: {
    minHeight: touchTarget,
    justifyContent: "center",
    paddingHorizontal: spacing[4],
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: neutral.line,
    backgroundColor: neutral.surfaceRaised,
  },
  dayChipSelected: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
  },
  dayChipText: {
    fontFamily: fonts.bodyStrong,
    fontSize: 14,
    lineHeight: 18,
    color: colors.ink,
  },
  dayChipTextSelected: {
    color: colors.ivory,
  },
  dayHeading: {
    marginTop: spacing[2],
    gap: spacing[1],
  },
  notice: {
    backgroundColor: neutral.surfaceRaised,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: neutral.line,
    padding: spacing[4],
    gap: spacing[2],
  },
  groupCard: {
    backgroundColor: neutral.surfaceRaised,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: neutral.line,
    padding: spacing[4],
    gap: spacing[2],
  },
  groupHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[2],
    flexWrap: "wrap",
  },
  groupTitle: {
    fontFamily: fonts.titleBold,
    fontSize: 18,
    lineHeight: 24,
    color: colors.ink,
  },
  holePill: {
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.gold,
    backgroundColor: colors.goldSoft,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1],
  },
  holePillText: {
    fontFamily: fonts.bodyStrong,
    fontSize: 12,
    lineHeight: 16,
    color: colors.goldInk,
  },
  groupMeta: {
    ...textStyles.body,
    color: colors.inkMuted,
  },
  playerList: {
    gap: spacing[1],
  },
  playerName: {
    ...textStyles.body,
    fontFamily: fonts.bodyMedium,
    color: colors.ink,
  },
});
