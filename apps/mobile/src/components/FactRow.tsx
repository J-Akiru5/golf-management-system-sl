import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, spacing, textStyles } from "@/theme";

/** Label/value row used on the personal tee-off, profile and scorecard cards. */
export function FactRow({
  label,
  value,
  valueRole = "body",
}: {
  label: string;
  value: string;
  valueRole?: "body" | "event";
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={valueRole === "event" ? textStyles.eventTitle : textStyles.body}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing[1],
  },
  label: {
    fontFamily: fonts.title,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.inkMuted,
  },
});
