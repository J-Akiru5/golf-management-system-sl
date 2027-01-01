import type { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";

export type GolferTabId = "home" | "schedule" | "course" | "score" | "leaderboard" | "myGolf";

/** Route file names inside `src/app/(tabs)`. `score` is the context route during an active round. */
export type GolferRoute = "index" | "schedule" | "course" | "score" | "leaderboard" | "my-golf";

export interface GolferTab {
  id: GolferTabId;
  route: GolferRoute;
  label: string;
  icon: ComponentProps<typeof Ionicons>["name"];
}

/**
 * Every golfer screen declared to the tab navigator, in bar order, including the context Score
 * route. The bar itself is built by `golferTabs()`: during an active round Score replaces Course
 * for the playing day so score entry stays one tap away, mirroring the web golfer shell
 * (`src/lib/ui/golfer-nav.ts`). A route that is not in the bar gets `href: null`.
 */
export const allGolferTabs: readonly GolferTab[] = [
  { id: "home", route: "index", label: "Home", icon: "home-outline" },
  { id: "schedule", route: "schedule", label: "Schedule", icon: "calendar-outline" },
  { id: "course", route: "course", label: "Course", icon: "map-outline" },
  { id: "score", route: "score", label: "Score", icon: "create-outline" },
  { id: "leaderboard", route: "leaderboard", label: "Leaderboard", icon: "trophy-outline" },
  { id: "myGolf", route: "my-golf", label: "My Golf", icon: "person-circle-outline" },
];

/** The visible tab bar: Home, Schedule, Course (or Score), Leaderboard, My Golf. */
export function golferTabs(activeRound: boolean): readonly GolferTab[] {
  return allGolferTabs.filter((tab) => {
    if (tab.id === "score") return activeRound;
    if (tab.id === "course") return !activeRound;
    return true;
  });
}
