import { Fragment, isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";
import { useHourCycle, useNow } from "@dashhaus/core/hooks";
import { clockFace } from "@dashhaus/core/entities/clock";
import type { HourCycle } from "@dashhaus/core/entities/clock";
import "../shared/card.css";
import "./Header.css";

/** The header's one round button, a shortcut to details: a room's camera. */
export interface HeaderShortcutProps {
  /** Its spoken name. Say the state here too where the icon shows one: "Nursery: Recording. Open live view". */
  label: string;
  icon: ReactNode;
  onOpen: () => void;
  /** What it opens is unavailable: the dashed circle, the same size and still pressed, since the details say more. */
  unavailable?: boolean;
}

/** What a header draws: the title, the subtitle (or the date in its place), the clock, the shortcut's button. */
export type HeaderPart = "title" | "subtitle" | "time" | "shortcut";

/** The parts at each end of the header, each end in order; a title and a subtitle side by side stack. A part in neither isn't drawn. */
export interface HeaderParts {
  left?: readonly HeaderPart[];
  right?: readonly HeaderPart[];
}

const DEFAULT_PARTS: HeaderParts = { left: ["title", "subtitle"], right: ["shortcut"] };

/** An end's parts as the row draws them: a title and a subtitle next to each other are one block. */
function blocksOf(parts: readonly HeaderPart[]) {
  const words = (part?: HeaderPart) => part === "title" || part === "subtitle";
  const blocks: HeaderPart[][] = [];
  for (const part of parts) {
    const last = blocks.at(-1);
    if (last && words(part) && words(last[0])) last.push(part);
    else blocks.push([part]);
  }
  return blocks;
}

export interface HeaderProps {
  /** The dashboard's name: "Home", "Living room". */
  title: string;
  /**
   * What is drawn, and at which end. Defaults to the title over the subtitle at the left and the shortcut at the right, with no clock.
   * A title left out still names the page for a screen reader.
   */
  parts?: HeaderParts;
  /** Replaces the date, e.g. "Comfortable · 21.4°". */
  subtitle?: ReactNode;
  /** Optional shortcut to details, for example a room camera: its settings, or an element that draws a `HeaderShortcut` from live data. */
  shortcut?: HeaderShortcutProps | ReactElement;
  /** 12 or 24 hour clock, the page's (`DashboardPage` says every card's times on it). Defaults to the dashboard's, else the locale's. */
  hourCycle?: HourCycle;
  /** BCP 47 locale for the date and time. Defaults to the browser's. */
  locale?: string;
  /** IANA time zone, e.g. Home Assistant's "America/Toronto". Defaults to the device's. */
  timeZone?: string;
  /** Freeze the time (stories, screenshots). Live otherwise. */
  now?: Date;
}

/** The shortcut's button. Its size never changes, so neither its state nor the camera's moves the header. */
export function HeaderShortcut({ label, icon, onOpen, unavailable }: HeaderShortcutProps) {
  return (
    <button className="hh-shortcut" type="button" aria-label={label} aria-haspopup="dialog" data-state={unavailable ? "unavailable" : undefined} onClick={onOpen}>
      {icon}
    </button>
  );
}

/**
 * The top of a dashboard: its name with today's date under it, an optional clock and an optional shortcut, at the ends
 * `parts` puts them. Not a card: it sits on the page surface and frames the cards below. Sizes itself from its own
 * width (phone to wall panel). The clock ticks on the minute with no animation, in tabular figures,
 * so nothing shifts as the time changes. With every part left out, only the page's name for a screen reader is left, and
 * it takes no room.
 */
export function Header({ title, parts = DEFAULT_PARTS, subtitle, shortcut, hourCycle, locale, timeZone, now: fixed }: HeaderProps) {
  const now = useNow(fixed);
  // The page's clock, the one its cards say their times on.
  const cycle = useHourCycle({ hourCycle, locale });
  // The time large; AM/PM small beside it.
  const { date, day, time: main, period } = clockFace(now, { locale, hourCycle: cycle, timeZone });

  const { left = [], right = [] } = parts;
  const drawn = [...left, ...right].filter((part) => (part === "title" ? title : part !== "shortcut" || shortcut));
  // A blank title names nothing, so it leaves no empty heading.
  const spoken = title && !drawn.includes("title") ? <h1 className="hd-sr">{title}</h1> : null;
  if (!drawn.length) return spoken;
  const draw = (block: HeaderPart[]) => {
    const [part] = block;
    if (part === "time") {
      return (
        <p key={part} className="hh-time">
          <time dateTime={now.toISOString()}>{main}</time>
          {period && <small>{period}</small>}
        </p>
      );
    }
    if (part === "shortcut") return shortcut && <Fragment key={part}>{isValidElement(shortcut) ? shortcut : <HeaderShortcut {...shortcut} />}</Fragment>;
    return (
      <div key={part} className="hh-t">
        {block.map((word) => (word === "title"
          ? title && <h1 key={word} className="hh-title" title={title}>{title}</h1>
          : <p key={word} className="hh-sub">{subtitle ?? <time dateTime={day}>{date}</time>}</p>))}
      </div>
    );
  };
  return (
    <div className="hh-c">
      <header className="hh">
        {spoken}
        {blocksOf(left).map(draw)}
        <span className="hh-slack" aria-hidden="true" />
        {blocksOf(right).map(draw)}
      </header>
    </div>
  );
}
