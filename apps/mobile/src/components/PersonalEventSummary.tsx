import { dateRange, formatIsoDate } from "@teeline/core";
import { StyleSheet, Text, View } from "react-native";
import { FactRow } from "@/components/FactRow";
import type { LocalEntry, LocalEvent } from "@/lib/local-host";
import { displayOrDash, formatPartners, formatTeeTime } from "@/lib/personal-helpers";
import { colors, fonts, neutral, radii, spacing, textStyles } from "@/theme";

/**
 * Personal event and tee-off card from `/local/me`. Every value comes from the local sample host;
 * missing values show an honest dash or "not assigned" line, never a guessed default.
 */
export function PersonalEventSummary({
  event,
  entry,
  emptyNote,
  heading = "Your tee-off",
}: {
  event: LocalEvent | null;
  entry: LocalEntry | null;
  emptyNote: string;
  heading?: string;
}) {
  if (!event && !entry) {
    return (
      <View style={styles.card}>
        <Text style={styles.cardHeading}>{heading}</Text>
        <Text style={textStyles.bodyMuted}>{emptyNote}</Text>
      </View>
    );
  }

  const dates = event ? dateRange(event.dates) : null;
  return (
    <View style={styles.card}>
      <Text style={styles.cardHeading}>{heading}</Text>
      {event ? (
        <Text style={[textStyles.eventTitle, styles.eventName]}>{event.name}</Text>
      ) : (
        <Text style={[textStyles.eventTitle, styles.eventName]}>Your event</Text>
      )}
      {event ? (
        <>
          <FactRow label="Venue" value={event.venue ?? "Venue to be confirmed"} />
          <FactRow label="Dates" value={dates ?? "Dates to be confirmed"} />
        </>
      ) : null}
      {entry ? (
        <>
          {!event ? <FactRow label="Tournament" value={displayOrDash(entry.tournamentId)} /> : null}
          <FactRow label="Day" value={`Day ${entry.dayNumber}`} />
          <FactRow label="Date" value={formatIsoDate(entry.date) ?? entry.date} />
          <FactRow label="Tee time" value={formatTeeTime(entry.teeTime)} />
          <FactRow label="Starting hole" value={`Hole ${entry.startHole}`} />
          <FactRow label="Flight" value={displayOrDash(entry.flight)} />
          <FactRow label="Playing handicap" value={displayOrDash(entry.playingHandicap)} />
          <FactRow label="Partners" value={formatPartners(entry.partners)} />
        </>
      ) : (
        <Text style={textStyles.bodyMuted}>
          No tee-off time or starting hole has been assigned for this event yet.
        </Text>
      )}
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
  cardHeading: {
    fontFamily: fonts.titleBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.inkMuted,
  },
  eventName: {
    marginTop: -spacing[2],
  },
});
