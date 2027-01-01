import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";

/**
 * My Golf. Signed-in profile and history; sign-in is a later task. The guest build shows an honest
 * not-available state and never displays a guessed profile, statistics or badge.
 */
export default function MyGolfScreen() {
  return (
    <Screen eyebrow="My Golf" title="My golf">
      <EmptyState
        status="Sign-in not available yet"
        title="My Golf needs sign-in"
        body="Your profile, tournament history and saved scorecards are private to you. Sign-in is planned for a later update; this build only shows the public guest view. Only your own data would be shown, and a photo only with your consent."
      />
    </Screen>
  );
}
