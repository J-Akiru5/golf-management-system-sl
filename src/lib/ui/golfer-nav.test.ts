import { describe, expect, it } from "vitest";
import { activeGolferTabId, golferNavLabelKey, golferTabs, golferTestId } from "./golfer-nav";

describe("golfer tabs", () => {
  it("gives a signed-in player five tabs, with Course when no round is active", () => {
    const tabs = golferTabs({ audience: "player", activeRound: false });
    expect(tabs).toHaveLength(5);
    expect(tabs.map((tab) => tab.id)).toEqual([
      "home",
      "schedule",
      "course",
      "leaderboard",
      "myGolf",
    ]);
    expect(tabs.map((tab) => tab.href)).toEqual([
      "/my",
      "/my/schedule",
      "/my/course",
      "/my/leaderboard",
      "/my/profile",
    ]);
    expect(tabs.map((tab) => tab.labelKey)).toEqual([
      "golfer.tab.home",
      "golfer.tab.schedule",
      "golfer.tab.course",
      "golfer.tab.leaderboard",
      "golfer.tab.myGolf",
    ]);
  });

  it("replaces Course with Score during an active round, keeping five tabs", () => {
    const tabs = golferTabs({ audience: "player", activeRound: true });
    expect(tabs).toHaveLength(5);
    expect(tabs.map((tab) => tab.id)).toEqual([
      "home",
      "schedule",
      "score",
      "leaderboard",
      "myGolf",
    ]);
    expect(tabs.some((tab) => tab.id === "course")).toBe(false);
    expect(tabs.find((tab) => tab.id === "score")).toMatchObject({
      href: "/my/score",
      labelKey: "golfer.tab.score",
    });
  });

  it("gives a guest Home, Schedule, Course, Leaderboard and Sign in", () => {
    const tabs = golferTabs({ audience: "guest" });
    expect(tabs).toHaveLength(5);
    expect(tabs.map((tab) => tab.id)).toEqual([
      "home",
      "schedule",
      "course",
      "leaderboard",
      "signIn",
    ]);
    expect(tabs.map((tab) => tab.href)).toEqual([
      "/event",
      "/pairings",
      "/course-guide",
      "/leaderboard",
      "/login",
    ]);
    expect(tabs.map((tab) => tab.labelKey)).toEqual([
      "golfer.tab.home",
      "golfer.tab.schedule",
      "golfer.tab.course",
      "golfer.tab.leaderboard",
      "golfer.tab.signIn",
    ]);
    expect(tabs.some((tab) => tab.id === "myGolf")).toBe(false);
    expect(tabs.some((tab) => tab.id === "score")).toBe(false);
  });

  it("keeps test ids unique inside each bar", () => {
    for (const tabs of [
      golferTabs({ audience: "player", activeRound: false }),
      golferTabs({ audience: "player", activeRound: true }),
      golferTabs({ audience: "guest" }),
    ]) {
      const ids = tabs.map((tab) => tab.testId);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.every((id) => id.startsWith("player-bar-") || id.startsWith("public-bar-"))).toBe(
        true,
      );
    }
    const playerIds = golferTabs({ audience: "player", activeRound: false }).map(
      (tab) => tab.testId,
    );
    const guestIds = golferTabs({ audience: "guest" }).map((tab) => tab.testId);
    expect(playerIds.some((id) => guestIds.includes(id))).toBe(false);
  });

  it("names each bar and gives it a stable test id", () => {
    expect(golferNavLabelKey("player")).toBe("golfer.nav.player");
    expect(golferNavLabelKey("guest")).toBe("golfer.nav.guest");
    expect(golferTestId("player")).toBe("player-bottom-bar");
    expect(golferTestId("guest")).toBe("public-bottom-bar");
  });
});

describe("active golfer tab", () => {
  const player = golferTabs({ audience: "player", activeRound: false });
  const guest = golferTabs({ audience: "guest" });

  it("marks Home only on /my, never on a child screen it parents", () => {
    expect(activeGolferTabId("/my", player)).toBe("home");
    expect(activeGolferTabId("/my/schedule", player)).toBe("schedule");
    expect(activeGolferTabId("/my/course", player)).toBe("course");
    expect(activeGolferTabId("/my/profile", player)).toBe("myGolf");
  });

  it("matches detail children and old paths under their tab", () => {
    expect(activeGolferTabId("/my/schedule/day-2", player)).toBe("schedule");
    expect(activeGolferTabId("/my/board", player)).toBe("leaderboard");
    expect(activeGolferTabId("/my/leaderboard?round=2", player)).toBe("leaderboard");
    expect(activeGolferTabId("/my/unknown", player)).toBeNull();
  });

  it("marks Score on the score route when Score is in the bar", () => {
    const active = golferTabs({ audience: "player", activeRound: true });
    expect(activeGolferTabId("/my/score", active)).toBe("score");
    expect(activeGolferTabId("/my/course", active)).toBeNull();
  });

  it("marks the guest tabs and ignores pages that are not tabs", () => {
    expect(activeGolferTabId("/event", guest)).toBe("home");
    expect(activeGolferTabId("/", guest)).toBeNull();
    expect(activeGolferTabId("/pairings", guest)).toBe("schedule");
    expect(activeGolferTabId("/course-guide", guest)).toBe("course");
    expect(activeGolferTabId("/leaderboard", guest)).toBe("leaderboard");
    expect(activeGolferTabId("/results/all", guest)).toBe("leaderboard");
    expect(activeGolferTabId("/events", guest)).toBeNull();
    expect(activeGolferTabId("/my", guest)).toBeNull();
  });
});
