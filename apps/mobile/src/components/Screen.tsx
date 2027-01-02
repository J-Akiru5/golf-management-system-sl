import type { ReactNode } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SampleDataNotice } from "@/components/SampleDataNotice";
import { colors, spacing, textStyles } from "@/theme";

// Official reverse horizontal lockup, copied unchanged from docs/brand/png (vector master in
// assets/brand/svg). The wordmark is artwork, never retyped. The width is above the 90 px minimum
// for the horizontal lockup and the band padding keeps clear space around it.
const wordmark = require("@/assets/brand/teeline-horizontal-reverse.png");

/**
 * Shared golfer screen shell: the forest header band with the reverse TeeLine wordmark (matching
 * the web AppTopBar), followed by an ivory scroll area with the screen eyebrow and title.
 */
export function Screen({
  eyebrow,
  title,
  titleRole = "title",
  sample = false,
  headerAction,
  children,
}: {
  eyebrow: string;
  title: string;
  titleRole?: "title" | "event";
  /** Shows the persistent sample-data notice under the title (offline guest preview only). */
  sample?: boolean;
  /** Optional trailing control in the forest brand band, e.g. the sign-in Close button. */
  headerAction?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <View style={[styles.band, { paddingTop: insets.top + spacing[3] }]}>
        <Image
          source={wordmark}
          style={styles.wordmark}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel="TeeLine Golf"
        />
        {headerAction}
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        alwaysBounceVertical={false}
        showsVerticalScrollIndicator={false}
      >
        <Text style={textStyles.eyebrow}>{eyebrow}</Text>
        <Text
          accessibilityRole="header"
          style={titleRole === "event" ? textStyles.eventTitle : textStyles.screenTitle}
        >
          {title}
        </Text>
        {sample ? <SampleDataNotice /> : null}
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.ivory,
  },
  band: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[3],
    backgroundColor: colors.forest,
    paddingHorizontal: spacing[6],
    paddingBottom: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.gold,
  },
  wordmark: {
    width: 144,
    aspectRatio: 2400 / 264,
  },
  scroll: {
    flex: 1,
    backgroundColor: colors.ivory,
  },
  content: {
    paddingHorizontal: spacing[6],
    paddingTop: spacing[6],
    paddingBottom: spacing[12],
    gap: spacing[3],
  },
});
