import type { ReactNode } from "react";
import { useHourCycle, useNow } from "@dashhaus/core/hooks";
import { clockFace } from "@dashhaus/core/entities/clock";
import type { ClockOptions } from "@dashhaus/core/entities/clock";
import { Digits, Screen } from "../shared/ui";
import "./Header.css";

export interface HeaderProps extends ClockOptions {
  /** The dashboard's name: "Home", "Nursery". Without one, the date and the clock alone. */
  title?: string;
  /** False: the title isn't drawn. It still names the page for a screen reader. */
  showTitle?: boolean;
  /** Replaces the date under the title, e.g. "Night · quiet". */
  subtitle?: ReactNode;
  /** False: neither the subtitle nor the date is drawn. */
  showSubtitle?: boolean;
  /** Show the clock on the right. */
  showTime?: boolean;
  /** Freeze the time (stories, screenshots). Live otherwise. */
  now?: Date;
}

/**
 * The top of a field page: its name printed large, today's date under it in small print, and an optional clock on a
 * strip of screen. Not a module: print on the page, the clock the one thing lit. The clock ticks on the minute with no
 * animation, its digits in fixed places (a 12-hour clock's first one an unlit segment before 10), so nothing shifts.
 * With every part off, only the page's name for a screen reader is left, and it takes no room.
 */
export function Header({ title, showTitle = true, subtitle, showSubtitle = true, showTime, hourCycle, locale, timeZone, now: fixed }: HeaderProps) {
  const now = useNow(fixed);
  // The page's clock, the one its modules say their times on.
  const cycle = useHourCycle({ hourCycle, locale });
  const { date, day, time, period } = clockFace(now, { locale, hourCycle: cycle, timeZone });
  const name = title && <h1 className={showTitle ? "fd-hh-title" : "fd-sr"} title={showTitle ? title : undefined}>{title}</h1>;
  if (!(title && showTitle) && !showSubtitle && !showTime) return name || null;
  return (
    <header className="fd-hh">
      <div className="fd-hh-t">
        {name}
        {showSubtitle && <p className="fd-hh-sub">{subtitle ?? <time dateTime={day}>{date}</time>}</p>}
      </div>
      {showTime && (
        <div className="fd-hh-clock">
          <Screen>
            <time dateTime={now.toISOString()}><Digits text={time} places={5} /></time>
            {period && <small>{period}</small>}
          </Screen>
        </div>
      )}
    </header>
  );
}
