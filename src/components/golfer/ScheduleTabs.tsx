"use client";

import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import {
  nextScheduleTabId,
  SCHEDULE_TAB_IDS,
  type ScheduleTabId,
  schedulePanelDomId,
  scheduleTabDomId,
} from "@/lib/player/schedule";

export interface ScheduleTabPanel {
  id: ScheduleTabId;
  label: string;
  panel: ReactNode;
  testId?: string;
}

/**
 * The golfer schedule tabs: My Flight and Tournament Draw, or any two panels a public guest screen
 * wants under the same accessible tab pattern. Roving tabindex and arrow/Home/End keys follow the
 * WAI-ARIA tabs pattern. The panels stay mounted so a selected playing day survives a tab switch.
 */
export function ScheduleTabs({
  tabs,
  ariaLabel,
  idPrefix = "schedule",
}: {
  tabs: readonly ScheduleTabPanel[];
  ariaLabel: string;
  idPrefix?: string;
}) {
  const ordered = SCHEDULE_TAB_IDS.map((id) => tabs.find((tab) => tab.id === id)).filter(
    (tab): tab is ScheduleTabPanel => tab !== undefined,
  );
  const [active, setActive] = useState<ScheduleTabId>(ordered[0]?.id ?? "flight");
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: ScheduleTabId) => {
    const next = nextScheduleTabId(current, event.key);
    if (!next) return;
    event.preventDefault();
    setActive(next);
    buttonRefs.current[next]?.focus();
  };

  return (
    <div className="gs-sched">
      <div className="gs-tablist" role="tablist" aria-label={ariaLabel} data-testid="schedule-tabs">
        {ordered.map((tab) => {
          const on = tab.id === active;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                buttonRefs.current[tab.id] = node;
              }}
              type="button"
              role="tab"
              id={scheduleTabDomId(tab.id, idPrefix)}
              aria-selected={on}
              aria-controls={schedulePanelDomId(tab.id, idPrefix)}
              tabIndex={on ? 0 : -1}
              className="gs-tab"
              data-testid={tab.testId ?? `schedule-tab-${tab.id}`}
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
          id={schedulePanelDomId(tab.id, idPrefix)}
          aria-labelledby={scheduleTabDomId(tab.id, idPrefix)}
          hidden={tab.id !== active}
          tabIndex={tab.id === active ? 0 : undefined}
          className="gs-panel"
          data-testid={schedulePanelDomId(tab.id, idPrefix)}
        >
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
