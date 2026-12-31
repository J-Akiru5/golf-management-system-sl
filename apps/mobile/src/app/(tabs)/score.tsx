import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";

/**
 * Context Score route. It replaces Course in the tab bar during an active round. Until round
 * state is wired (`src/lib/round-context.ts`) it stays out of the bar and shows this placeholder.
 */
export default function ScoreScreen() {
  return (
    <Screen eyebrow="Score" title="My scorecard">
      <EmptyState
        status="No active round"
        title="Score entry is not open yet"
        body="When a round is active for the playing day, enter your personal score here. Personal scores stay pending until the desk confirms them."
      />
    </Screen>
  );
}
