import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";

/** Course Explorer. Verified hole data only; no yardages or GPS until verified numbers exist. */
export default function CourseScreen() {
  return (
    <Screen eyebrow="Course" title="Course guide">
      <EmptyState
        status="Not loaded yet"
        title="Course guide is not loaded yet"
        body="Verified hole data (par and stroke index) will appear here once it is connected. Yardages and GPS stay out until verified numbers are supplied."
      />
    </Screen>
  );
}
