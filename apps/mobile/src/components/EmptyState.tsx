import { StyleSheet, Text, View } from "react-native";
import { StatusPill } from "@/components/StatusPill";
import { colors, neutral, radii, spacing, textStyles } from "@/theme";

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
      <StatusPill label={status} />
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
});
