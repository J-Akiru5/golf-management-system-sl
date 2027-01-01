import {
  type PublicTeamStanding,
  SAMPLE_EVENT_NAME,
  SAMPLE_LEADERBOARD_STATUS,
  SAMPLE_TEAM_LEADERBOARD_DATA,
  SAMPLE_TEAM_STANDINGS,
  topTeams,
} from "@teeline/core";
import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { StatusPill } from "@/components/StatusPill";
import { type LeaderboardValue, loadLeaderboardData } from "@/lib/public-queries";
import { isSampleMode } from "@/lib/sample-mode";
import { usePublicLoad } from "@/lib/use-public-load";
import { colors, fonts, neutral, radii, spacing, textStyles } from "@/theme";

function statusLabel(status: LeaderboardValue["status"]): string {
  return status === "provisional" ? "Provisional" : "Final";
}

function pointsText(value: number | null): string {
  return value === null ? "—" : String(value);
}

const SAMPLE_LEADERBOARD: LeaderboardValue = {
  gate: "ready",
  eventName: SAMPLE_EVENT_NAME,
  status: SAMPLE_LEADERBOARD_STATUS,
  teams: topTeams(SAMPLE_TEAM_STANDINGS.teams, 10),
  totalTeams: SAMPLE_TEAM_STANDINGS.teams.length,
  unpaired: SAMPLE_TEAM_STANDINGS.unpaired,
  tieBreakProcedure: SAMPLE_TEAM_LEADERBOARD_DATA.tieBreak?.procedure ?? null,
};

/**
 * Leaderboard, guest view: only the published team standings and their release gate. No live
 * desk data is read; a held or unpublished board shows its honest state and no rows. Without
 * public Supabase settings (or with EXPO_PUBLIC_DEMO=1) the bundled sample standings are shown
 * with a sample-data notice; live failures never fall back to sample rows.
 */
export default function LeaderboardScreen() {
  return isSampleMode() ? <SampleLeaderboardScreen /> : <LiveLeaderboardScreen />;
}

function SampleLeaderboardScreen() {
  return <LeaderboardBoard value={SAMPLE_LEADERBOARD} sample />;
}

function LiveLeaderboardScreen() {
  const { state, reload } = usePublicLoad(loadLeaderboardData);

  if (state.status === "loading") {
    return (
      <Screen eyebrow="Leaderboard" title="Leaderboard">
        <EmptyState
          status="Loading"
          title="Loading the published standings"
          body="Reading the published team leaderboard."
        />
      </Screen>
    );
  }

  if (state.status === "failed") {
    return (
      <Screen eyebrow="Leaderboard" title="Leaderboard">
        <EmptyState
          status="Unavailable"
          title="Could not load the standings"
          body="The published standings could not be reached and no sample standings are shown."
        />
        <ActionButton label="Try again" onPress={reload} />
      </Screen>
    );
  }

  const outcome = state.outcome;
  if (outcome.kind === "not-connected") {
    return (
      <Screen eyebrow="Leaderboard" title="Leaderboard">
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
      <Screen eyebrow="Leaderboard" title="Leaderboard">
        <EmptyState
          status="Unavailable"
          title="Could not load the standings"
          body="The published standings could not be reached. Check your connection and try again. No sample standings are shown."
        />
        <ActionButton label="Try again" onPress={reload} />
      </Screen>
    );
  }

  const value = outcome.value;

  if (value.gate === "held") {
    return (
      <Screen eyebrow="Leaderboard" title="Leaderboard">
        <EmptyState
          status="Results held"
          title="Standings are being held"
          body="The organizer has paused the public leaderboard. Results appear here when they are released."
        />
        <ActionButton label="Check again" onPress={reload} />
      </Screen>
    );
  }

  if (value.gate === "unpublished") {
    return (
      <Screen eyebrow="Leaderboard" title="Leaderboard">
        <EmptyState
          status="Not published"
          title="No standings are published yet"
          body="Published team standings appear here after the organizer publishes an event and a round."
        />
        <ActionButton label="Check again" onPress={reload} />
      </Screen>
    );
  }

  if (value.gate === "unavailable") {
    return (
      <Screen eyebrow="Leaderboard" title="Leaderboard">
        <EmptyState
          status="Unavailable"
          title="Standings are not available yet"
          body="The published team leaderboard could not be read from this event's database yet."
        />
        <ActionButton label="Check again" onPress={reload} />
      </Screen>
    );
  }

  if (value.gate === "empty") {
    return (
      <Screen eyebrow="Leaderboard" title="Leaderboard">
        <EmptyState
          status="No rounds published"
          title="No results are published yet"
          body="The organizer publishes a round after the scores have been checked."
        />
        <ActionButton label="Check again" onPress={reload} />
      </Screen>
    );
  }

  if (value.gate === "no-cards") {
    return (
      <Screen eyebrow="Leaderboard" title="Leaderboard">
        <EmptyState
          status="No team rows"
          title="Team standings are not ready yet"
          body="The published rounds do not include the card totals the team table needs."
        />
        <ActionButton label="Check again" onPress={reload} />
      </Screen>
    );
  }

  if (value.teams.length === 0) {
    const unpairedNote =
      value.unpaired > 0
        ? ` ${value.unpaired === 1 ? "1 entry does" : `${value.unpaired} entries do`} not have both partners in the published rows.`
        : "";
    return (
      <Screen eyebrow="Leaderboard" title="Leaderboard">
        <EmptyState
          status="No complete pairs"
          title="No complete pairs in the standings yet"
          body={`Published rows do not include both partners of a pair yet.${unpairedNote}`}
        />
        <ActionButton label="Check again" onPress={reload} />
      </Screen>
    );
  }

  return <LeaderboardBoard value={value} />;
}

function LeaderboardBoard({
  value,
  sample = false,
}: {
  value: LeaderboardValue;
  sample?: boolean;
}) {
  return (
    <Screen eyebrow="Leaderboard" title="Leaderboard" sample={sample}>
      <View style={styles.headerCard}>
        {value.eventName && <Text style={textStyles.eventTitle}>{value.eventName}</Text>}
        <View style={styles.statusRow}>
          <StatusPill label={statusLabel(value.status)} />
          <Text style={textStyles.bodyMuted}>
            {sample ? "Sample team standings" : "Published team standings"}
          </Text>
        </View>
        {value.totalTeams > value.teams.length && (
          <Text style={textStyles.bodyMuted}>
            Showing the top {value.teams.length} of {value.totalTeams} teams.
          </Text>
        )}
      </View>

      {value.teams.map((team) => (
        <TeamRow key={team.key} team={team} />
      ))}

      {value.tieBreakProcedure && (
        <Text style={textStyles.bodyMuted}>Tie-break: {value.tieBreakProcedure}</Text>
      )}
    </Screen>
  );
}

function TeamRow({ team }: { team: PublicTeamStanding }) {
  const rankLabel = team.tied ? `T${team.rank}` : String(team.rank);
  const showToPar = team.grossStrokes !== null && team.parTotal !== null && team.parTotal > 0;
  const metaParts: string[] = [];
  if (team.flightName) metaParts.push(team.flightName);
  metaParts.push(team.roundsCounted === 1 ? "1 round" : `${team.roundsCounted} rounds`);
  if (team.holesTotal > 0) metaParts.push(`${team.holesCounted}/${team.holesTotal} holes`);
  if (showToPar) metaParts.push(`${team.toPar} to par`);

  return (
    <View
      style={styles.teamCard}
      accessible
      accessibilityLabel={`Rank ${team.tied ? "tied " : ""}${team.rank}, ${team.name}, net ${pointsText(
        team.netPoints,
      )} points, gross ${pointsText(team.grossPoints)} points. ${metaParts.join(", ")}`}
    >
      <View style={styles.teamTop}>
        <Text style={styles.rank}>{rankLabel}</Text>
        <Text style={styles.teamName}>{team.name}</Text>
      </View>
      <Text style={styles.teamMeta}>{metaParts.join(" · ")}</Text>
      <View style={styles.statRow}>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Net pts</Text>
          <Text style={styles.statValue}>{pointsText(team.netPoints)}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Gross pts</Text>
          <Text style={styles.statValue}>{pointsText(team.grossPoints)}</Text>
        </View>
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
    gap: spacing[3],
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing[3],
  },
  teamCard: {
    backgroundColor: neutral.surfaceRaised,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: neutral.line,
    padding: spacing[4],
    gap: spacing[2],
  },
  teamTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
  },
  rank: {
    minWidth: 40,
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 30,
    color: colors.forest,
    ...textStyles.tabular,
  },
  teamName: {
    flex: 1,
    fontFamily: fonts.bodyStrong,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
  },
  teamMeta: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.inkMuted,
    ...textStyles.tabular,
  },
  statRow: {
    flexDirection: "row",
    gap: spacing[4],
  },
  stat: {
    flex: 1,
    backgroundColor: colors.ivory,
    borderRadius: radii.md,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    gap: 2,
  },
  statLabel: {
    fontFamily: fonts.title,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.inkMuted,
  },
  statValue: {
    fontFamily: fonts.bodyStrong,
    fontSize: 18,
    lineHeight: 24,
    color: colors.ink,
    ...textStyles.tabular,
  },
});
