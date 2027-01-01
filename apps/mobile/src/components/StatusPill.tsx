import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, radii, spacing } from "@/theme";

/**
 * Status chip used by empty and data states. The label always states the status in words, never
 * colour alone (WCAG 2.2 AA). Gold ink on the soft gold surface is the text-safe gold on ivory.
 */
export function StatusPill({ label }: { label: string }) {
  return (
    <View style={styles.pill} accessible accessibilityRole="text" accessibilityLabel={label}>
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    backgroundColor: colors.goldSoft,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.gold,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1],
  },
  text: {
    fontFamily: fonts.bodyStrong,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: colors.goldInk,
    textTransform: "uppercase",
  },
});
