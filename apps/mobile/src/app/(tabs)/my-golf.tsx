import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";

/** My Golf. Signed-in profile and history; sign-in is wired in a later task. */
export default function MyGolfScreen() {
  return (
    <Screen eyebrow="My Golf" title="My golf">
      <EmptyState
        status="Sign in required"
        title="Sign in to see your details"
        body="Your profile, tournament history and saved scorecards will appear here after you sign in. Sign-in is wired in a later task."
      />
    </Screen>
  );
}
