import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";

/** Home (My Tournament). Shell only: data arrives when the app is wired to the portal. */
export default function HomeScreen() {
  return (
    <Screen eyebrow="Home" title="My tournament">
      <EmptyState
        status="Not loaded yet"
        titleRole="event"
        title="Your event is not loaded yet"
        body="The event name, your tee-off time, flight and pair will appear here once the app is connected to live data. Signed-in players see their own entry; guests see the public event."
      />
    </Screen>
  );
}
