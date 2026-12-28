import { isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";
import { useHourCycle, useNow } from "@dashhaus/core/hooks";
import { clockFace } from "@dashhaus/core/entities/clock";
import type { HourCycle } from "@dashhaus/core/entities/clock";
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

export interface HeaderProps {
  /** The dashboard's name: "Home", "Living room". */
  title: string;
  /** Replaces the date under the title, e.g. "Comfortable · 21.4°". */
  subtitle?: ReactNode;
  /** Optional shortcut to details, for example a room camera: its settings, or an element that draws a `HeaderShortcut` from live data. */
  shortcut?: HeaderShortcutProps | ReactElement;
  /** Show the clock on the right. */
  showTime?: boolean;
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
 * The top of a dashboard: its name, today's date under it, and an optional clock on the right.
 * Not a card: it sits on the page surface and frames the cards below. Sizes itself from its own
 * width (phone to wall panel). The clock ticks on the minute with no animation, in tabular figures,
 * so nothing shifts as the time changes.
 */
export function Header({ title, subtitle, shortcut, showTime, hourCycle, locale, timeZone, now: fixed }: HeaderProps) {
  const now = useNow(fixed);
  // The page's clock, the one its cards say their times on.
  const cycle = useHourCycle({ hourCycle, locale });
  // The time large; AM/PM small beside it.
  const { date, day, time: main, period } = clockFace(now, { locale, hourCycle: cycle, timeZone });

  return (
    <div className="hh-c">
      <header className="hh">
        <div className="hh-t">
          <h1 className="hh-title" title={title}>{title}</h1>
          <p className="hh-sub">{subtitle ?? <time dateTime={day}>{date}</time>}</p>
        </div>
        {showTime && (
          <p className="hh-time">
            <time dateTime={now.toISOString()}>{main}</time>
            {period && <small>{period}</small>}
          </p>
        )}
        {shortcut && (isValidElement(shortcut) ? shortcut : <HeaderShortcut {...shortcut} />)}
      </header>
    </div>
  );
}
