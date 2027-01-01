import { SAMPLE_DATA_NOTICE, SAMPLE_DATA_NOTICE_BODY } from "@teeline/core";
import { StyleSheet, Text, View } from "react-native";
import { StatusPill } from "@/components/StatusPill";
import { colors, neutral, radii, spacing, textStyles } from "@/theme";

/**
 * Persistent sample-data notice for the offline guest preview. It states in words that the screen
 * is sample data with a status badge and a full sentence, so the sample event, players and numbers
 * can never be mistaken for the club's live data.
 */
export function SampleDataNotice() {
  return (
    <View
      style={styles.notice}
      accessible
      accessibilityRole="text"
      accessibilityLabel={SAMPLE_DATA_NOTICE}
      accessibilityLiveRegion="polite"
    >
      <StatusPill label="Sample data" />
      <Text style={textStyles.bodyMuted}>{SAMPLE_DATA_NOTICE_BODY}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    marginTop: spacing[2],
    backgroundColor: neutral.surfaceRaised,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.gold,
    padding: spacing[4],
    gap: spacing[2],
  },
});
