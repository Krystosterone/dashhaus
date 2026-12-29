import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OwletCard } from "./OwletCard";
import { ACTION_FAILED } from "@dashhaus/core/entities/guard";
import { SETTLE_MS } from "@dashhaus/core/hooks";
import type { OwletEntity } from "@dashhaus/core/entities/owlet/types";

const sock: OwletEntity = { entityId: "sensor.owlet_sock_1_sleep_state", name: "Nova", area: "Nursery", state: "deep_sleep", heartRate: 121.4, oxygen: 98 };

describe("OwletCard", () => {
  it("shows the sleeping owl only during reported sleep without a warning", () => {
    const card = (entity: OwletEntity) => <OwletCard entity={entity} footprint="featured" />;
    const { container, rerender } = render(card(sock));
    const owl = () => container.querySelector(".ow-headline svg");
    expect(owl()?.getAttribute("aria-hidden")).toBe("true");
    rerender(card({ ...sock, state: "light_sleep" }));
    expect(owl()).toBeTruthy();
    rerender(card({ ...sock, state: "awake" }));
    expect(owl()).toBeNull();
    rerender(card({ ...sock, alerts: ["low_battery"] }));
    expect(owl()).toBeNull();
  });

  it("puts Live beside the name and gives it up to a warning, an alarm or the silent bell", () => {
    const live = { ...sock, area: undefined, live: true };
    const { container, rerender } = render(<OwletCard entity={live} />);
    expect(container.querySelector(".ow-live")?.textContent).toBe("Live");
    rerender(<OwletCard entity={{ ...live, alerts: ["low_battery"] }} />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Battery low · Deep sleepDeep");
    for (const place of [{}, { footprint: "featured" }, { variant: "sheet" }] as const) {
      for (const [more, shown] of [[{}, true], [{ alerts: ["low_battery"] }, false], [{ alerts: ["low_oxygen"] }, false], [{ baseOn: false }, false]] as [Partial<OwletEntity>, boolean][]) {
        rerender(<OwletCard entity={{ ...live, ...more }} {...{ footprint: undefined, variant: undefined, ...place }} />);
        expect(!!container.querySelector(".ow-live"), JSON.stringify([place, more])).toBe(shown);
      }
    }
  });

  it("leads the readout with the sleep state, then reads both figures aloud", () => {
    const { container } = render(<OwletCard entity={sock} />);
    expect(screen.getByRole("img", { name: "deep sleep, heart rate 121 beats per minute, oxygen 98 percent" })).toBeTruthy();
    expect([...container.querySelectorAll(".ow-metric")].map((m) => m.textContent)).toEqual(["Heart rateHeart121bpm", "Oxygen98% O₂"]);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Deep sleep");
  });

  it("opens details from the readings", () => {
    let opened = false;
    render(<OwletCard entity={sock} onOpenDetails={() => { opened = true; }} />);
    screen.getByRole("button", { name: "Nova: deep sleep, heart rate 121 beats per minute, oxygen 98 percent. Open details" }).click();
    expect(opened).toBe(true);
  });

  it("keeps the readings when the sleep state is unknown, without dimming them", () => {
    const { container } = render(<OwletCard entity={{ ...sock, state: "unavailable" }} />);
    expect(container.querySelector("article")?.getAttribute("data-state")).toBe("unknown");
    expect(container.querySelector(".ow-sleep")?.textContent).toBe("Sleep unknown");
    // spec/cards.md → its words live in core: `SLEEP_UNKNOWN`, the same in both skins.
    expect(screen.getByRole("img", { name: "sleep unknown, heart rate 121 beats per minute, oxygen 98 percent" })).toBeTruthy();
  });

  it("is unavailable when the sock reports nothing", () => {
    const { container } = render(<OwletCard entity={{ ...sock, state: "unavailable", heartRate: undefined, oxygen: undefined, lastSeen: "07:12" }} />);
    expect(container.querySelector("article")?.getAttribute("data-state")).toBe("unavailable");
    expect(screen.getByText("Last seen 07:12")).toBeTruthy();
  });

  it("shows a single Live indicator while readings arrive", () => {
    const { container } = render(<OwletCard entity={{ ...sock, live: true }} />);
    expect(container.querySelector(".ow-live")).not.toBeNull();
    expect(screen.getByRole("img", { name: "deep sleep, live, heart rate 121 beats per minute, oxygen 98 percent" })).toBeTruthy();
    expect(container.querySelector("article")?.getAttribute("data-level")).toBeNull();
  });

  it("warns since when once readings stop, without a Live indicator", () => {
    const { container } = render(<OwletCard entity={{ ...sock, live: false, lastUpdated: "11:49" }} />);
    const card = container.querySelector("article");
    expect(card?.getAttribute("data-level")).toBe("urgent");
    expect(card?.hasAttribute("data-stale")).toBe(true);
    expect(container.querySelector(".ow-live")).toBeNull();
    // spec/cards.md → a warning's words fit a row (13 characters): "Stopped 11:49" in every footprint, said whole aloud.
    expect(screen.queryByText("No new reading since 11:49")).toBeNull();
    expect(container.querySelector(".hd-warn")?.textContent).toBe("Stopped 11:49");
    // The time is one piece, so a narrow card's clip drops it whole (spec/cards.md → Clock words follow the dashboard's hour cycle).
    expect(container.querySelector(".hd-warn .hd-time")?.textContent).toBe("11:49");
    expect(screen.getByRole("img", { name: "Warning: Nova: No new reading since 11:49" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "deep sleep, heart rate 121 beats per minute, oxygen 98 percent, no new reading since 11:49" })).toBeTruthy();
  });

  it("says that readings stopped before a low battery, but after what stopped them", () => {
    const stopped = { ...sock, live: false, lastUpdated: "11:49" };
    const { container, rerender } = render(<OwletCard entity={{ ...stopped, alerts: ["low_battery"] }} />);
    const line = () => container.querySelector(".hd-area, .hd-sub")?.textContent;
    expect(line()).toMatch(/^Stopped 11:49/);
    expect(screen.getByRole("img", { name: "Warning: Nova: No new reading since 11:49" })).toBeTruthy();
    rerender(<OwletCard entity={{ ...stopped, alerts: ["low_battery"] }} footprint="compact" />);
    expect(container.querySelector(".hd-val")?.textContent).toBe("Stopped 11:49");
    expect(container.textContent).not.toContain("Battery low");
    rerender(<OwletCard entity={{ ...stopped, alerts: ["low_battery"] }} variant="sheet" />);
    expect(line()).toMatch(/^Stopped 11:49/);
    expect([...container.querySelectorAll(".ow-alerts li")].map((li) => li.textContent)).toEqual(["Battery low"]);
    rerender(<OwletCard entity={{ ...stopped, alerts: ["low_battery", "lost_power"] }} variant="sheet" />);
    expect(line()).not.toContain("Stopped");
    expect([...container.querySelectorAll(".ow-alerts li")].map((li) => li.textContent)).toEqual(["Battery low"]);
  });

  it("never calls an offline sock stale", () => {
    const { container } = render(<OwletCard entity={{ ...sock, state: "unavailable", heartRate: undefined, oxygen: undefined, live: false }} />);
    expect(container.querySelector("article")?.getAttribute("data-level")).toBeNull();
  });

  it("fills the slot with the vitals alert and its figure, like a triggered alarm", () => {
    const { container } = render(<OwletCard entity={{ ...sock, oxygen: 86, alerts: ["low_battery", "low_oxygen"] }} />);
    const alarm = screen.getByRole("alert");
    expect(alarm.querySelector(".hd-sr")?.textContent).toBe("Nova. Low oxygen, 86 percent");
    expect(container.querySelector("article")?.getAttribute("data-level")).toBe("alarm");
    expect(container.querySelector("article")?.getAttribute("data-glow")).toBeNull();
    // The device problem still leads the status line, and the sleep state the alarm displaced follows it.
    expect(screen.getByRole("img", { name: "Warning: Nova: Battery low" }).getAttribute("data-level")).toBe("advisory");
    expect(container.querySelector(".hd-area")?.textContent).toBe("Battery low · Deep sleepDeep");
  });

  it.each(["compact", "standard", "featured"] as const)("opens Details from the %s alarm", (footprint) => {
    const open = vi.fn();
    render(<OwletCard footprint={footprint} entity={{ ...sock, oxygen: 84, alerts: ["low_oxygen"] }} onOpenDetails={open} />);
    fireEvent.click(screen.getByRole("button", { name: /Low oxygen, 84 percent.*Open details/ }));
    expect(open).toHaveBeenCalledOnce();
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("keeps one Details button and the spoken alarm when the whole row opens Details", () => {
    const open = vi.fn();
    render(<OwletCard footprint="compact" showControl={false} entity={{ ...sock, alerts: ["low_oxygen"] }} onOpenDetails={open} />);
    screen.getByRole("button").click();
    expect(open).toHaveBeenCalledOnce();
    expect(screen.getByRole("alert").textContent).toContain("Nova. Low oxygen");
  });

  it("keeps both readings under the alarm on a featured card", () => {
    render(<OwletCard entity={{ ...sock, oxygen: 86, alerts: ["low_oxygen"] }} footprint="featured" />);
    const alarm = screen.getByRole("alert", { name: /Low oxygen/i });
    expect(alarm.querySelector(".ow-headline")?.textContent).toBe("Low oxygen");
    expect(alarm.querySelector(".ow-headline svg")).toBeNull();
    expect([...alarm.querySelectorAll(".ow-value")].map((v) => v.textContent)).toEqual(["121bpm", "86% O₂"]);
  });

  it("names every vitals alert, the most urgent first, with the matching figure", () => {
    const { container } = render(<OwletCard entity={{ ...sock, heartRate: 71, alerts: ["low_heart_rate", "critical_oxygen"] }} footprint="compact" showControl={false} />);
    // spec/cards.md → a warning's words fit a row (13 characters, `ALERT_WORD`); the details' list says each in full.
    expect(screen.getByRole("alert").querySelector(".hd-sr")?.textContent).toBe("Nova. Critical oxygen, 98 percent. Low heart rate, 71 beats per minute");
    expect(container.querySelector(".hd-sub")?.textContent).toBe("Critical O₂ · 98% O₂ · Low pulse");
    expect(container.querySelector(".hd-sub .hd-whole")?.textContent).toBe(" · 98% O₂");
  });

  it("pairs two different alerts with both figures in a standard alarm pill", () => {
    render(<OwletCard entity={{ ...sock, oxygen: 79, heartRate: 72, alerts: ["critical_oxygen", "low_heart_rate"] }} />);
    expect(screen.getByRole("alert").querySelector(".hd-alarm-v")?.textContent?.trim()).toBe("79% O₂ · 72 bpm");
  });

  it("sounds the alarm even when the readings are gone or the sock charges, and in a compact row without its control", () => {
    for (const charging of [false, true]) for (const place of [{ footprint: "compact" }, { footprint: "standard" }, { footprint: "featured" }, { variant: "sheet" }] as const) {
      const { container, unmount } = render(<OwletCard entity={{ ...sock, state: "unavailable", heartRate: undefined, oxygen: undefined, charging, alerts: ["low_heart_rate"] }} {...place} />);
      expect(screen.getByRole("alert").textContent, JSON.stringify(place)).toContain("Low pulse");
      expect(container.querySelector("article")?.getAttribute("data-level")).toBe("alarm");
      unmount();
    }
    render(<OwletCard entity={{ ...sock, state: "unavailable", heartRate: undefined, oxygen: undefined, alerts: ["low_heart_rate"] }} footprint="compact" showControl={false} />);
    expect(screen.getByRole("alert").querySelector(".hd-sr")?.textContent).toBe("Nova. Low heart rate");
  });

  it("leads the status line with a device problem in words, over a stale warning", () => {
    render(<OwletCard entity={{ ...sock, live: false, lastUpdated: "11:49", alerts: ["sock_off"] }} />);
    expect(screen.getByText("Sock off")).toBeTruthy();
    expect(screen.queryByText("No new reading since 11:49")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says Charging, not Unavailable, while the sock is on its charger", () => {
    const { container } = render(<OwletCard entity={{ ...sock, state: "unavailable", heartRate: undefined, oxygen: undefined, charging: true, lastSeen: "07:12" }} />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Nursery");
    // Home Assistant reports it unavailable: the slot says why.
    expect(container.querySelector(".hd-unav")?.textContent).toBe("ChargingLast seen 07:12");
    expect(screen.queryByText("Unavailable")).toBeNull();
  });

  it.each([true, false])("gives the offline state once per compact layout, charging %s", (charging) => {
    const entity = { ...sock, state: "unavailable" as const, heartRate: undefined, oxygen: undefined, charging };
    const word = charging ? "Charging" : "Unavailable";
    const { container, rerender } = render(<OwletCard entity={entity} footprint="compact" />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Nursery");
    expect(container.querySelector(".hd-unav")?.textContent).toBe(word);
    expect(container.querySelector(".hd-sub")?.textContent).toBe(word);
    rerender(<OwletCard entity={{ ...entity, alerts: ["sock_off"] }} footprint="compact" showControl={false} />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Sock off");
    expect(container.querySelector(".hd-unav")?.textContent).toBe(word);
    expect(container.querySelector(".hd-sub")?.textContent).toBe("Sock off");
  });

  it("keeps a device warning in one place when a vitals alarm has no readings", () => {
    const entity: OwletEntity = { ...sock, state: "unavailable", heartRate: undefined, oxygen: undefined, alerts: ["low_oxygen", "sock_off"] };
    const { container } = render(<OwletCard entity={entity} variant="sheet" />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Unavailable");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Sock off"]);
  });

  it("keeps vital alerts in the headline and device problems in their own list", () => {
    render(<OwletCard entity={{ ...sock, alerts: ["low_battery", "high_heart_rate"] }} variant="sheet" />);
    expect(screen.getByRole("heading", { name: "Device warnings" })).toBeTruthy();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Battery low"]);
    expect(screen.getByRole("alert", { name: "High heart rate" })).toBeTruthy();
  });

  it("puts the vitals alert on the compact value line, its figure in the pill, and the plain sleep state on the status line", () => {
    const { container } = render(<OwletCard entity={{ ...sock, oxygen: 86, alerts: ["low_oxygen"] }} footprint="compact" />);
    expect(container.querySelector(".hd-sub")?.textContent).toBe("Low oxygen · 86% O₂");
    // spec/orb.md → an alarm fills the slot with AlarmPill, its value on the right in compact rows too, and the status
    // line keeps its plain words under it.
    expect(screen.getByRole("alert").querySelector(".hd-alarm-v")?.textContent?.trim()).toBe("86% O₂");
    expect(container.querySelector(".hd-area")?.textContent).toBe("Deep sleep");
  });

  it("keeps the sleep state on a compact row's status line, after any warning", () => {
    const status = (entity: OwletEntity) => render(<OwletCard entity={entity} footprint="compact" />).container.querySelector(".hd-area")?.textContent;
    expect(status(sock)).toBe("Deep sleep");
    expect(status({ ...sock, live: false, lastUpdated: "11:49" })).toBe("Was in deep sleep");
    expect(status({ ...sock, state: "awake", live: false })).toBe("Was awake");
    expect(status({ ...sock, alerts: ["low_battery"] })).toBe("Battery low · Deep sleepDeep");
    const off = render(<OwletCard entity={{ ...sock, baseOn: false }} footprint="compact" />).container;
    expect(off.querySelector(".hd-accessory .ow-base-off")?.getAttribute("aria-label")).toBe("Base station off");
    expect(off.querySelector(".hd-area")?.textContent).toBe("Deep sleep");
    // The time belongs to the compact warning, including on a 12-hour clock.
    for (const [lastUpdated, time] of [["11:49\u00a0AM", "11:49\u00a0AM"], ["Fri 6:30\u00a0PM", "6:30\u00a0PM"]]) {
      const { container } = render(<OwletCard entity={{ ...sock, live: false, lastUpdated }} footprint="compact" />);
      expect(container.querySelector(".hd-area")?.textContent).toBe("Was in deep sleep");
      expect(container.querySelector(".hd-slot .hd-warn")?.textContent).toBe("Stopped " + time);
    }
  });

  it("puts the sleep state and the readings on the compact value line", () => {
    const { container } = render(<OwletCard entity={sock} footprint="compact" />);
    expect(container.querySelector(".hd-sub")?.textContent).toBe("Deep sleep · 121 bpm · 98% O₂");
    expect([...container.querySelectorAll(".hd-sub .hd-whole")].map((part) => part.textContent)).toEqual([" · 121 bpm", " · 98% O₂"]);
  });

  it("says when the base station is off, and switches it in the sheet only", () => {
    let toggled = 0;
    const onBaseToggle = () => { toggled++; };
    const { container, rerender } = render(<OwletCard entity={{ ...sock, baseOn: false }} onBaseToggle={onBaseToggle} />);
    expect(screen.getByRole("img", { name: "Base station off" })).toBeTruthy();
    expect(container.querySelector(".hd-area")?.textContent).toBe("Deep sleep");
    expect(screen.queryByRole("button", { name: /Base station/ })).toBeNull();
    rerender(<OwletCard entity={{ ...sock, baseOn: false }} onBaseToggle={onBaseToggle} variant="sheet" />);
    screen.getByRole("button", { name: "Base station: Off · Turn on" }).click();
    rerender(<OwletCard entity={{ ...sock, baseOn: true }} onBaseToggle={onBaseToggle} variant="sheet" />);
    expect(screen.getByRole("button", { name: "Base station: On · Turn off" }).getAttribute("aria-pressed")).toBe("true");
    expect(toggled).toBe(1);
  });

  it("drops a pending question if the base changes elsewhere and never guards turning on", () => {
    const toggle = vi.fn();
    const draw = (baseOn: boolean, alerting = true) => (
      <OwletCard entity={{ ...sock, baseOn, alerts: alerting ? ["low_battery"] : [] }} variant="sheet" onBaseToggle={toggle} />
    );
    const { rerender } = render(draw(true));
    fireEvent.click(screen.getByRole("button", { name: /Turn off/ }));
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
    rerender(draw(false));
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
    expect(toggle).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Turn on/ }));
    rerender(draw(true, false));
    fireEvent.click(screen.getByRole("button", { name: /Turn off/ }));
    expect(toggle).toHaveBeenCalledTimes(2);
  });

  it("keeps the question, and says so, when turning the base off doesn't go through", async () => {
    vi.useFakeTimers();
    try {
      render(<OwletCard entity={{ ...sock, baseOn: true, alerts: ["low_battery"] }} variant="sheet" onBaseToggle={async () => "failed"} />);
      fireEvent.click(screen.getByRole("button", { name: /Turn off/ }));
      act(() => { vi.advanceTimersByTime(SETTLE_MS); });
      await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Turn off" })); });
      expect(screen.getByRole("status").textContent).toBe(`${ACTION_FAILED}.`);
      expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
    } finally { vi.useRealTimers(); }
  });

  it.each(["compact", "standard", "featured"] as const)("keeps the base state with a warning on %s cards", (footprint) => {
    const { container } = render(<OwletCard footprint={footprint} entity={{ ...sock, baseOn: false, alerts: ["low_battery", "low_oxygen"] }} />);
    expect(container.querySelector(".ow-base-off")?.getAttribute("aria-label")).toBe("Base station off");
    expect(container.querySelector(".hd-area")?.textContent).toContain("Battery low");
  });

  it("gives the base its own space when the alarm moves sleep to the status line", () => {
    const { container } = render(<OwletCard entity={{ ...sock, baseOn: false, alerts: ["low_oxygen"] }} />);
    expect(container.querySelector(".ow-base-off")?.getAttribute("aria-label")).toBe("Base station off");
    expect(container.querySelector(".hd-area")?.textContent).toBe("Deep sleep");
  });

  it("keeps the reading time above history and says each measurement only once", () => {
    const entity: OwletEntity = { ...sock, alerts: ["critical_oxygen", "low_oxygen", "low_heart_rate"], live: true, lastUpdated: "11:54" };
    const { container, rerender } = render(<OwletCard entity={entity} footprint="featured" onOpenDetails={vi.fn()} />);
    const name = screen.getByRole("button", { name: /Critical oxygen/ }).getAttribute("aria-label")!;
    expect(name.match(/98 percent/g)).toHaveLength(1);
    expect(name.match(/121 beats per minute/g)).toHaveLength(1);
    expect(name).toContain("Deep sleep");
    expect(container.querySelector(".ow-updated")?.textContent).toBe("Live · updated 11:54");
    rerender(<OwletCard entity={{ ...entity, live: false, alerts: ["low_oxygen"] }} variant="sheet" />);
    expect(container.querySelector(".ow-updated")?.textContent).toBe("Stopped 11:54");
    expect(screen.getByRole("img", { name: /Low oxygen, 98 percent.*heart rate 121 beats per minute.*no new reading since 11:54/i })).toBeTruthy();
  });

  it("hides the base station switch while its state is unknown", () => {
    render(<OwletCard entity={sock} onBaseToggle={() => {}} variant="sheet" />);
    expect(screen.queryByRole("button", { name: /Base station/ })).toBeNull();
  });
});
