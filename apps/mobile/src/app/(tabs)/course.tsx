import { type CourseHolesConfirmed, SAMPLE_COURSE_HOLES } from "@teeline/core";
import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { StatusPill } from "@/components/StatusPill";
import { loadCourseData } from "@/lib/public-queries";
import { isSampleMode } from "@/lib/sample-mode";
import { usePublicLoad } from "@/lib/use-public-load";
import { colors, fonts, neutral, radii, spacing, textStyles, touchTarget } from "@/theme";

/**
 * Course Explorer, guest view: only verified course holes from `public_course_holes`, showing hole
 * number, par and stroke index. No yardages, GPS, map positions or guessed numbers. Without
 * public Supabase settings (or with EXPO_PUBLIC_DEMO=1) the bundled placeholder sample course is
 * shown with a sample-data notice; live failures never fall back to sample holes.
 */
export default function CourseScreen() {
  return isSampleMode() ? <SampleCourseScreen /> : <LiveCourseScreen />;
}

function SampleCourseScreen() {
  return <CourseHolesView course={SAMPLE_COURSE_HOLES} sample />;
}

function LiveCourseScreen() {
  const { state, reload } = usePublicLoad(loadCourseData);

  if (state.status === "loading") {
    return (
      <Screen eyebrow="Course" title="Course guide">
        <EmptyState
          status="Loading"
          title="Loading the course guide"
          body="Checking the verified course data for the event."
        />
      </Screen>
    );
  }

  if (state.status === "failed") {
    return (
      <Screen eyebrow="Course" title="Course guide">
        <EmptyState
          status="Unavailable"
          title="Could not load the course guide"
          body="The verified course data could not be reached and no holes are shown."
        />
        <ActionButton label="Try again" onPress={reload} />
      </Screen>
    );
  }

  const outcome = state.outcome;
  if (outcome.kind === "not-connected") {
    return (
      <Screen eyebrow="Course" title="Course guide">
        <EmptyState
          status="Not connected"
          title="Not connected to live data"
          body="This build has no public Supabase URL and anon key. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart the app."
        />
      </Screen>
    );
  }

  if (outcome.kind === "unreachable") {
    return (
      <Screen eyebrow="Course" title="Course guide">
        <EmptyState
          status="Unavailable"
          title="Could not load the course guide"
          body="The verified course data could not be reached. Check your connection and try again. No holes are shown."
        />
        <ActionButton label="Try again" onPress={reload} />
      </Screen>
    );
  }

  const course = outcome.value;

  if (course.status !== "confirmed") {
    return (
      <Screen eyebrow="Course" title="Course guide">
        <EmptyState
          status="Unconfirmed"
          title="Course data is not confirmed yet"
          body="Verified hole data (par and stroke index) appears here once the club confirms all 18 holes for the event. No yardages, maps or GPS are shown."
        />
        <ActionButton label="Check again" onPress={reload} />
      </Screen>
    );
  }

  return <CourseHolesView course={course} />;
}

function CourseHolesView({
  course,
  sample = false,
}: {
  course: CourseHolesConfirmed;
  sample?: boolean;
}) {
  return (
    <Screen eyebrow="Course" title="Course guide" sample={sample}>
      <View style={styles.headerCard}>
        <Text style={textStyles.eventTitle}>{course.courseName}</Text>
        <StatusPill label={sample ? "Sample holes" : "Verified course data"} />
        <Text style={textStyles.bodyMuted}>
          {sample
            ? "Placeholder par and stroke index for preview only. Not the club's real course data; yardages and GPS are not shown."
            : "Hole number, par and stroke index only. Yardages and GPS are not shown."}
        </Text>
      </View>
      <View style={styles.holeList}>
        {course.holes.map((hole) => (
          <View
            key={hole.number}
            style={styles.holeRow}
            accessible
            accessibilityLabel={`Hole ${hole.number}, par ${hole.par}, stroke index ${hole.strokeIndex}`}
          >
            <Text style={styles.holeNumber}>Hole {hole.number}</Text>
            <Text style={styles.holeStat}>Par {hole.par}</Text>
            <Text style={styles.holeStat}>SI {hole.strokeIndex}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerCard: {
    marginTop: spacing[2],
    backgroundColor: neutral.surfaceRaised,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: neutral.line,
    padding: spacing[6],
    gap: spacing[3],
  },
  holeList: {
    marginTop: spacing[2],
    backgroundColor: neutral.surfaceRaised,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: neutral.line,
    overflow: "hidden",
  },
  holeRow: {
    minHeight: touchTarget,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: neutral.line,
    gap: spacing[3],
  },
  holeNumber: {
    flex: 1,
    fontFamily: fonts.bodyStrong,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
    ...textStyles.tabular,
  },
  holeStat: {
    minWidth: 64,
    textAlign: "right",
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
    ...textStyles.tabular,
  },
});
