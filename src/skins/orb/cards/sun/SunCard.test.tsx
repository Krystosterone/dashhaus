import { render as renderPlain, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { HourCycleProvider } from "@dashhaus/core/hooks";
import type { HourCycle } from "@dashhaus/core/entities/clock";
import { describe, expect, it, vi } from "vitest";
import { SunCard } from "./SunCard";
import { SUN_SEEDS } from "@dashhaus/core/seeds/sun";
import type { SunEntity } from "@dashhaus/core/entities/sun/types";

/** A card on a dashboard of this hour cycle; `render` puts it on 24 hours, the clock the seeds are written on. */
const renderOn = (hourCycle: HourCycle, ui: ReactElement) => renderPlain(ui, { wrapper: ({ children }: { children: ReactNode }) => <HourCycleProvider hourCycle={hourCycle}>{children}</HourCycleProvider> });
const render = (ui: ReactElement) => renderOn("h23", ui);

const at = (day: number, hour: number, minute = 0) => new Date(2026, 9, day, hour, minute).getTime();
const entity: SunEntity = {
  entityId: "sun.sun", name: "Sun", state: "ok", up: true, now: at(19, 15, 55),
  nextSetting: at(19, 20, 30), nextDusk: at(19, 21, 4), nextDawn: at(20, 4, 25), nextRising: at(20, 5, 1), nextNoon: at(20, 12, 46),
  elevation: 46, azimuth: 250, lastUpdated: "15:51",
};

/** What its icon says: its disc filled or not, and its arrow's way, whose shaft starts at the horizon (7.5) to go up, at the top (2.8) to go down. */
const icon = (container: HTMLElement) => {
  const [disc, , arrow] = container.querySelectorAll(".hd-orb--static path");
  return [disc.getAttribute("fill") === "none" ? "empty" : "filled", { "7.5": "up", "2.8": "down" }[/^M10 ([\d.]+)/.exec(arrow.getAttribute("d")!)![1]]];
};

describe("SunCard", () => {
  it("is a reading: no glow, a bare icon, its class prefix", () => {
    const { container } = render(<SunCard entity={entity} />);
    const card = container.querySelector("article");
    expect(card?.getAttribute("data-role")).toBe("reading");
    expect(card?.getAttribute("data-glow")).toBeNull();
    expect(card?.className).toBe("hd su");
    expect(container.querySelector(".hd-orb--static")).not.toBeNull();
  });

  it("leads with the sunset while it is up, counting down to it, the sunrise beside it", () => {
    const { container } = render(<SunCard entity={entity} />);
    expect(container.querySelector(".su-f")?.textContent).toBe("20:30");
    expect(container.querySelector(".su-after")?.textContent).toBe("Sunrise05:01");
    expect(container.querySelector(".hd-area")?.textContent).toBe("Sets in 4h 35m");
    expect(container.querySelector("article")?.getAttribute("data-state")).toBe("on");
    expect(icon(container)).toEqual(["filled", "down"]);
  });

  it("leads with the sunrise while it is down", () => {
    const { container } = render(<SunCard entity={{ ...entity, up: false, now: at(19, 20, 49), nextSetting: at(20, 20, 28) }} />);
    expect(container.querySelector(".su-f")?.textContent).toBe("05:01");
    expect(container.querySelector(".hd-area")?.textContent).toBe("Rises in 8h 12m");
    expect(container.querySelector("article")?.getAttribute("data-state")).toBe("ok");
    expect(icon(container)).toEqual(["empty", "up"]);
  });

  it("reads what comes next aloud and opens details from it", () => {
    const onOpenDetails = vi.fn();
    render(<SunCard entity={entity} onOpenDetails={onOpenDetails} />);
    screen.getByRole("button", { name: "Sun: Sunset at 20:30, sets in 4h 35m. Open details" }).click();
    expect(onOpenDetails).toHaveBeenCalled();
  });

  it("says up all day in words where no sunset is reported", () => {
    const { container } = render(<SunCard entity={{ ...entity, nextSetting: undefined }} />);
    expect(container.querySelector(".su-f")?.textContent).toBe("Up all day");
    expect(container.querySelector(".su-after")).toBeNull();
  });

  it("waits for its first report in words", () => {
    const { container } = render(<SunCard entity={{ entityId: "sun.sun", name: "Sun", state: "ok", now: entity.now }} />);
    expect(screen.getByRole("img", { name: "No reading yet" })).toBeTruthy();
    expect(container.querySelector(".hd-area")?.textContent).toBe("No reading yet");
  });

  it("says its countdown and the time in a compact row, and nothing it knew while unavailable", () => {
    expect(render(<SunCard entity={entity} footprint="compact" />).container.querySelector(".hd-sub")?.textContent).toBe("Sets in 4h 35m · 20:30");
    const { container } = render(<SunCard entity={{ entityId: "sun.sun", name: "Sun", state: "unavailable", now: entity.now, lastSeen: "08:20" }} footprint="compact" />);
    expect(container.querySelector(".hd-sub")?.textContent).toBe("Unavailable");
  });

  it("draws today's path on the featured card, with now and the sun on it", () => {
    const seed = SUN_SEEDS.normal;
    const { container } = render(<SunCard entity={seed.entity} history={seed.history} footprint="featured" />);
    expect(screen.getByRole("img", { name: /^The sun's path today, sunrise \d\d:\d\d, sunset \d\d:\d\d, highest 34°, up now$/ })).toBeTruthy();
    expect(container.querySelectorAll(".su-mark")).toHaveLength(2);
    expect(container.querySelector(".su-sun[data-up]")).not.toBeNull();
    expect(container.querySelector(".su-now")).not.toBeNull();
  });

  it("keeps the path but draws neither now nor the sun while unavailable", () => {
    const seed = SUN_SEEDS.unavailable;
    const { container } = render(<SunCard entity={seed.entity} history={seed.history} footprint="featured" />);
    expect(container.querySelector(".su-path .hd-blk-v")?.textContent).toBe("Unavailable since 08:20");
    expect(container.querySelector(".su-sun")).toBeNull();
    expect(container.querySelector(".su-now")).toBeNull();
  });

  it("gives the last contact once in Details", () => {
    const seed = SUN_SEEDS.unavailable;
    const { container } = render(<SunCard entity={seed.entity} history={seed.history} variant="sheet" />);
    expect(container.querySelector(".su-path .hd-blk-v")?.textContent).toBe("");
    expect(container.querySelector(".hd-info")?.textContent).toContain("08:20");
  });

  it("lists every time to come in the sheet, the one it leads with marked, and where the sun is", () => {
    const { container } = render(<SunCard entity={{ ...entity, area: "Garden" }} variant="sheet" />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Garden · Sets in 4h 35m");
    expect([...container.querySelectorAll(".su-ev[data-lead]")].map((li) => li.textContent)).toEqual(["Sunset20:30"]);
    expect([...container.querySelectorAll(".su-ev")].map((li) => li.textContent)).toEqual([
      "Sunset20:30", "Dusk21:04", "DawnTomorrow 04:25", "SunriseTomorrow 05:01", "NoonTomorrow 12:46",
    ]);
    expect(container.querySelector(".hd-info")?.textContent).toContain("Elevation 46° · Azimuth 250°");
  });

  it("says every time on the dashboard's 12-hour clock, with its period", () => {
    const { container, rerender } = renderOn("h12", <SunCard entity={entity} onOpenDetails={() => {}} />);
    expect(container.querySelector(".su-f")?.textContent).toBe("8:30\u00a0PM");
    expect(container.querySelector(".su-after")?.textContent).toBe("Sunrise5:01\u00a0AM");
    expect(container.querySelector(".hd-area")?.textContent).toBe("Sets in 4h 35m");
    expect(screen.getByRole("button", { name: "Sun: Sunset at 8:30\u00a0PM, sets in 4h 35m. Open details" })).toBeTruthy();
    rerender(<SunCard entity={entity} variant="sheet" />);
    expect([...container.querySelectorAll(".su-ev")].map((li) => li.textContent)).toEqual([
      "Sunset8:30\u00a0PM", "Dusk9:04\u00a0PM", "DawnTomorrow 4:25\u00a0AM", "SunriseTomorrow 5:01\u00a0AM", "NoonTomorrow 12:46\u00a0PM",
    ]);
  });

  it("times today's sunrise and sunset under the path on the dashboard's clock", () => {
    const seed = SUN_SEEDS.normal;
    const { container } = renderOn("h12", <SunCard entity={seed.entity} history={seed.history} footprint="featured" />);
    expect([...container.querySelectorAll(".su-mark-t")].map((t) => t.textContent)).toEqual([
      expect.stringMatching(/^\d{1,2}:\d\d\u00a0AM$/), expect.stringMatching(/^\d{1,2}:\d\d\u00a0PM$/),
    ]);
  });
});
