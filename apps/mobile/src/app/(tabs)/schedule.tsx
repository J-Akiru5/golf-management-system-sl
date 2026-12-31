import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";

/** Schedule & Flights. Shell only: draw and tee times are not loaded in this scaffold. */
export default function ScheduleScreen() {
  return (
    <Screen eyebrow="Schedule" title="Schedule and flights">
      <EmptyState
        status="Not loaded yet"
        title="Pairings are not loaded yet"
        body="Your flight and the tournament draw will appear here once the draw is published and the app is connected to live data."
      />
    </Screen>
  );
}
