"use client";

import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import {
  LEADERBOARD_TAB_IDS,
  type LeaderboardTabId,
  nextLeaderboardTabId,
} from "@/lib/player/leaderboard";

export interface LeaderboardTabPanel {
  id: LeaderboardTabId;
  label: string;
  panel: ReactNode;
  testId?: string;
}

/**
 * The shared leaderboard tabs. The signed-in golfer screen and the public guest leaderboard use the
 * same WAI-ARIA tab pattern (roving tabindex, arrow keys, Home/End) with their own styling prefix.
 * Panels stay mounted so a public filter or an opened scorecard survives a tab switch.
 */
export function LeaderboardTabs({
  tabs,
  ariaLabel,
  initialTab = "team",
  variant = "golfer",
  idPrefix = "leaderboard",
}: {
  tabs: readonly LeaderboardTabPanel[];
  ariaLabel: string;
  initialTab?: LeaderboardTabId;
  variant?: "golfer" | "public";
  idPrefix?: string;
}) {
  const ordered = LEADERBOARD_TAB_IDS.map((id) => tabs.find((tab) => tab.id === id)).filter(
    (tab): tab is LeaderboardTabPanel => tab !== undefined,
  );
  const fallback = ordered.find((tab) => tab.id === initialTab)?.id ?? ordered[0]?.id ?? "team";
  const [active, setActive] = useState<LeaderboardTabId>(fallback);
  const current = ordered.some((tab) => tab.id === active) ? active : fallback;
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const prefix = variant === "public" ? "lb" : "gl";
  const ids = ordered.map((tab) => tab.id);

  if (ordered.length === 0) return null;

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, from: LeaderboardTabId) => {
    const next = nextLeaderboardTabId(from, event.key, ids);
    if (!next) return;
    event.preventDefault();
    setActive(next);
    buttonRefs.current[next]?.focus();
  };

  return (
    <div className={`${prefix}-tabs`}>
      <div className={`${prefix}-tablist`} role="tablist" aria-label={ariaLabel}>
        {ordered.map((tab) => {
          const on = tab.id === current;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                buttonRefs.current[tab.id] = node;
              }}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${tab.id}`}
              aria-selected={on}
              aria-controls={`${idPrefix}-panel-${tab.id}`}
              tabIndex={on ? 0 : -1}
              className={`${prefix}-tab`}
              data-testid={tab.testId ?? `leaderboard-tab-${tab.id}`}
              onClick={() => setActive(tab.id)}
              onKeyDown={(event) => onKeyDown(event, tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {ordered.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${idPrefix}-panel-${tab.id}`}
          aria-labelledby={`${idPrefix}-tab-${tab.id}`}
          hidden={tab.id !== current}
          tabIndex={tab.id === current ? 0 : undefined}
          className={`${prefix}-panel`}
          data-testid={`${idPrefix}-panel-${tab.id}`}
        >
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
