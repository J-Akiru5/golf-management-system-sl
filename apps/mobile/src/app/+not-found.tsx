import { Link, Stack } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, fonts, radii, spacing, textStyles } from "@/theme";

/** Unknown routes return to Home with an honest message. */
export default function NotFoundScreen() {
  return (
    <SafeAreaView style={styles.root}>
      <Stack.Screen options={{ title: "Not found" }} />
      <View style={styles.body}>
        <Text style={textStyles.eyebrow}>Not found</Text>
        <Text accessibilityRole="header" style={textStyles.screenTitle}>
          This screen does not exist
        </Text>
        <Text style={textStyles.bodyMuted}>
          The link may be out of date. Use Home to return to the golfer app.
        </Text>
        <Link href="/" asChild>
          <Pressable accessibilityRole="button" style={styles.button}>
            <Text style={styles.buttonText}>Back to Home</Text>
          </Pressable>
        </Link>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.ivory,
  },
  body: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: spacing[6],
    gap: spacing[3],
  },
  button: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
    marginTop: spacing[3],
    paddingHorizontal: spacing[6],
    borderRadius: radii.pill,
    backgroundColor: colors.forest,
  },
  buttonText: {
    fontFamily: fonts.titleBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.ivory,
  },
});
