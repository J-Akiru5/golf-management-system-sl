import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";

/**
 * Context Score route. It replaces Course in the tab bar during an active round. Personal score
 * entry needs sign-in and is a later task; this build shows the honest not-available state and
 * accepts no scores.
 */
export default function ScoreScreen() {
  return (
    <Screen eyebrow="Score" title="My scorecard">
      <EmptyState
        status="Sign-in not available yet"
        title="Your personal scorecard is not available in the app yet"
        body="Score entry is personal and is not official until the organizer's desk confirms the card. Sign-in and the personal scorecard arrive in a later update; no scores are shown or accepted here yet."
      />
    </Screen>
  );
}
