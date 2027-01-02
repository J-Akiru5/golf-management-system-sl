import { Pressable, StyleSheet, Text } from "react-native";
import { colors, fonts, radii, spacing, touchTarget } from "@/theme";

/**
 * Text button with a 44 px minimum tap target and an explicit accessible label. `outline` is the
 * quieter secondary action on ivory; `disabled`/`busy` report their state to assistive tech.
 */
export function ActionButton({
  label,
  onPress,
  accessibilityLabel,
  variant = "primary",
  disabled = false,
  busy = false,
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  variant?: "primary" | "outline";
  disabled?: boolean;
  busy?: boolean;
}) {
  const inactive = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === "outline" && styles.outline,
        inactive && styles.inactive,
        pressed && !inactive && styles.pressed,
      ]}
    >
      <Text style={[styles.text, variant === "outline" && styles.outlineText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: "flex-start",
    minHeight: touchTarget,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing[6],
    paddingVertical: spacing[2],
    borderRadius: radii.pill,
    backgroundColor: colors.forest,
    borderWidth: 1,
    borderColor: colors.forest,
  },
  outline: {
    backgroundColor: "transparent",
  },
  inactive: {
    opacity: 0.55,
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
  outlineText: {
    color: colors.forest,
  },
});
