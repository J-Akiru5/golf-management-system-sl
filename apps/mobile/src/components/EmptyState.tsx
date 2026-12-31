import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, neutral, radii, spacing, textStyles } from "@/theme";

/**
 * Honest empty state for a screen whose real data is not wired yet. It states the status in a
 * pill, names what is missing and never shows sample scores, tee times or names.
 */
export function EmptyState({
  status,
  title,
  body,
  titleRole = "title",
}: {
  status: string;
  title: string;
  body: string;
  titleRole?: "title" | "event";
}) {
  return (
    <View style={styles.card}>
      <View style={styles.pill}>
        <Text style={styles.pillText}>{status}</Text>
      </View>
      <Text style={titleRole === "event" ? textStyles.eventTitle : textStyles.cardTitle}>
        {title}
      </Text>
      <Text style={textStyles.bodyMuted}>{body}</Text>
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
    gap: spacing[3],
  },
  pill: {
    alignSelf: "flex-start",
    backgroundColor: colors.goldSoft,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.gold,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1],
  },
  pillText: {
    fontFamily: fonts.bodyStrong,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: colors.goldInk,
    textTransform: "uppercase",
  },
});
