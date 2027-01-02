import { StyleSheet, Text, View } from "react-native";
import { StatusPill } from "@/components/StatusPill";
import { LOCAL_SAMPLE_HOST_LABEL, LOCAL_SAMPLE_HOST_NOTICE } from "@/lib/personal-helpers";
import { colors, neutral, radii, spacing, textStyles } from "@/theme";

/**
 * Persistent notice on every signed-in personal screen: the data comes from the laptop-hosted
 * local sample club, not from IGCC's official system or club database.
 */
export function LocalHostNotice({ body = LOCAL_SAMPLE_HOST_NOTICE }: { body?: string }) {
  return (
    <View
      style={styles.notice}
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${LOCAL_SAMPLE_HOST_LABEL}. ${body}`}
    >
      <StatusPill label={LOCAL_SAMPLE_HOST_LABEL} />
      <Text style={textStyles.bodyMuted}>{body}</Text>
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
