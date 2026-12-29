import type { CSSProperties, FocusEvent, ReactNode, Ref } from "react";
import { HourCycleProvider } from "@dashhaus/core/hooks";
import { AreaHeading, CardHeadingLevelContext } from "../shared/ui";
import type { Vars } from "../shared/ui";
import { Header } from "./Header";
import type { HeaderProps } from "./Header";
import "./layout.css";

// Tab can reach a control behind the sticky dock without moving the viewport at all.
// A failure can wrap above the nav or dock on its own. Use the height it actually occupies.
function revealControl({ currentTarget, target }: FocusEvent<HTMLDivElement>) {
  if (!target.matches(":focus-visible") || target.closest("dialog")) return;
  const dock = currentTarget.querySelector<HTMLElement>(":scope > .dash-dock, :scope > .ha-action-dock");
  if (!dock || dock.contains(target)) return;
  // A slider focuses a hidden range input. Reveal the visible track with its focus ring.
  const control = target.closest<HTMLElement>(".hd-track") ?? target;
  if (control.getBoundingClientRect().bottom + 8 <= dock.getBoundingClientRect().top) return;
  const inset = parseFloat(getComputedStyle(dock).bottom) || 0;
  control.style.setProperty("--dash-clearance", (dock.offsetHeight + inset + 8) + "px");
  control.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
  control.style.removeProperty("--dash-clearance");
}

export interface DashboardPageProps extends HeaderProps {
  children: ReactNode;
  /** Optional host-level layout override, such as removing scroll padding on a fixed wall panel. */
  style?: CSSProperties;
  /** "far": a wall panel read from across the room; status, captions and readouts are set for distance. */
  viewing?: "near" | "far";
  /** What docks at the bottom of the screen as the page scrolls: a `NavBar`, and anything that rides above it. */
  nav?: ReactNode;
  /** The page's root element, for a nav that follows its sections. */
  pageRef?: Ref<HTMLDivElement>;
}

/**
 * A dashboard page: the header (title, date, optional clock and shortcut), then any composition, then its nav. The header's
 * hour cycle is the page's: every card on it says its times on it (`HourCycleProvider`).
 */
export function DashboardPage({ children, style, viewing, nav, pageRef, ...header }: DashboardPageProps) {
  return (
    <HourCycleProvider hourCycle={header.hourCycle} locale={header.locale}>
      <div ref={pageRef} className="dash" onFocus={revealControl} style={style} data-viewing={viewing === "far" ? "far" : undefined} data-nav={nav ? "" : undefined}>
        <Header {...header} />
        {children}
        {nav && <div className="dash-dock">{nav}</div>}
      </div>
    </HourCycleProvider>
  );
}

/** Side-by-side columns of sections, for tablets and wall panels. */
export function Columns({ columns, gap, children }: { columns: number; gap?: number; children: ReactNode }) {
  return (
    <div
      className="dash-cols"
      style={{ "--cols": columns, ...(gap !== undefined ? { "--dash-cols-gap": `${gap}px` } : {}) } as Vars}
    >
      {children}
    </div>
  );
}
/** An ungrouped grid of cards. Sections use the same primitive, but semantic grouping is optional. */
export function CardGrid({ columns = 1, gap, children }: { columns?: number; gap?: number; children: ReactNode }) {
  return (
    <div
      className={columns === 1 ? "dash-grid dash-grid--1" : "dash-grid"}
      style={{ "--cols": columns, ...(gap !== undefined ? { "--dash-grid-gap": `${gap}px` } : {}) } as Vars}
    >
      {children}
    </div>
  );
}

/** A titled grid of cards. Each card sizes itself from its cell's width. `id` lets a nav find and jump to it. */
export function Section({ id, title, area, note, columns = 1, gap, children }: { id?: string; title: string; area?: string; note?: string; columns?: number; gap?: number; children: ReactNode }) {
  return (
    <section id={id} data-section-id={id} className="dash-sec" aria-label={title}>
      <h2 className="dash-sec-h">{title}{note && <small>{note}</small>}</h2>
      <CardHeadingLevelContext.Provider value={3}>
        <AreaHeading.Provider value={area ?? title}>
          <CardGrid columns={columns} gap={gap}>{children}</CardGrid>
        </AreaHeading.Provider>
      </CardHeadingLevelContext.Provider>
    </section>
  );
}

/** A grid cell spanning one or more columns. */
export function Cell({ span = 1, children }: { span?: number; children: ReactNode }) {
  return <div className="dash-cell" style={{ "--span": span } as Vars}>{children}</div>;
}
