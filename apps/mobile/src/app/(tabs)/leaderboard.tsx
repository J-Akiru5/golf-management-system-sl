import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";

/** Leaderboard. Shell only: published standings are not loaded in this scaffold. */
export default function LeaderboardScreen() {
  return (
    <Screen eyebrow="Leaderboard" title="Leaderboard">
      <EmptyState
        status="Not loaded yet"
        title="Standings are not loaded yet"
        body="Published standings and your pair's position will appear here once the board is live."
      />
    </Screen>
  );
}
