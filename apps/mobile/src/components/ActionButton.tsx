import { Pressable, StyleSheet, Text } from "react-native";
import { colors, fonts, radii, spacing, touchTarget } from "@/theme";

/** Primary text button with a 44 px minimum tap target and an explicit accessible label. */
export function ActionButton({
  label,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: "flex-start",
    minHeight: touchTarget,
    justifyContent: "center",
    paddingHorizontal: spacing[6],
    paddingVertical: spacing[2],
    borderRadius: radii.pill,
    backgroundColor: colors.forest,
  },
  pressed: {
    opacity: 0.85,
  },
  text: {
    fontFamily: fonts.titleBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.ivory,
  },
});
