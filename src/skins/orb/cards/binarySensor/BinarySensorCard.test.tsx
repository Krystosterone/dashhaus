import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BinarySensorCard } from "./BinarySensorCard";
import type { BinarySensorEntity } from "@dashhaus/core/entities/binarySensor/types";

const door: BinarySensorEntity = { entityId: "binary_sensor.front_door", name: "Front door", area: "Hall", state: "on", deviceClass: "door", lastChanged: "11:31" };

describe("BinarySensorCard", () => {
  it("is a reading: no glow, a bare icon, its class prefix", () => {
    const { container } = render(<BinarySensorCard entity={door} />);
    const card = container.querySelector("article");
    expect(card?.getAttribute("data-role")).toBe("reading");
    expect(card?.getAttribute("data-glow")).toBeNull();
    expect(card?.className).toBe("hd bs");
    expect(container.querySelector(".hd-orb--static")).not.toBeNull();
  });

  it("draws every icon in a different shape while on, so the state reads without colour", () => {
    const icon = (deviceClass: BinarySensorEntity["deviceClass"], state: "on" | "off") => {
      const { container, unmount } = render(<BinarySensorCard entity={{ ...door, deviceClass, state }} />);
      const drawn = container.querySelector(".hd-orb--static svg")?.innerHTML;
      unmount();
      return drawn;
    };
    for (const deviceClass of ["door", "window", "moisture", "smoke", "motion", undefined] as const) {
      expect(icon(deviceClass, "on"), deviceClass).not.toBe(icon(deviceClass, "off"));
    }
  });

  it("says the state in its device class's words, and since when, and opens details from it", () => {
    const onOpenDetails = vi.fn();
    render(<BinarySensorCard entity={door} onOpenDetails={onOpenDetails} />);
    screen.getByRole("button", { name: "Front door: Open, since 11:31. Open details" }).click();
    expect(onOpenDetails).toHaveBeenCalled();
  });

  it("keeps an open door a state: the area, no warning", () => {
    const { container } = render(<BinarySensorCard entity={door} />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Hall");
    expect(container.querySelector("article")?.getAttribute("data-level")).toBeNull();
  });

  it("leads with the warn marker for a leak, and keeps the figure in ink, never a glow", () => {
    const { container } = render(<BinarySensorCard entity={{ ...door, name: "Sink", deviceClass: "moisture" }} />);
    expect(screen.getByRole("img", { name: "Warning: Sink: Leak detected" })).toBeTruthy();
    expect(container.querySelector(".hd-area")?.textContent).toBe("Leak detected");
    expect(container.querySelector("article")?.getAttribute("data-level")).toBe("urgent");
    expect(container.querySelector("article")?.getAttribute("data-glow")).toBeNull();
    expect(container.querySelector(".bs-f")?.hasAttribute("data-warn")).toBe(false);
    // The readout is a word, and nothing marks it a warning.
    expect(container.querySelector(".hd-num")?.className).toBe("hd-num hd-num--word");
  });

  it("fills the slot in warn for smoke, the alarm and since when, with the status line plain", () => {
    const smoke: BinarySensorEntity = { ...door, name: "Hallway", area: "Upstairs", deviceClass: "smoke", lastChanged: "11:52" };
    const { container } = render(<BinarySensorCard entity={smoke} />);
    const pill = screen.getByRole("alert");
    expect(pill.className).toBe("hd-alarm");
    expect(pill.textContent).toBe("Smoke alarm Since 11:52");
    expect(container.querySelector(".hd-area")?.textContent).toBe("Upstairs");
    expect(container.querySelector(".hd-alert-cue")).toBeNull();
    expect(container.querySelector(".bs-bar")).toBeNull();
    expect(container.querySelector("article")?.getAttribute("data-level")).toBe("alarm");
    expect(container.querySelector("article")?.getAttribute("data-glow")).toBeNull();
  });

  it("opens smoke alarm Details from the reading or the whole row", () => {
    const open = vi.fn();
    const smoke = { ...door, deviceClass: "smoke" } as const;
    const draw = (showControl: boolean) => <BinarySensorCard entity={smoke} footprint="compact" showControl={showControl} onOpenDetails={open} />;
    const { rerender } = render(draw(true));
    screen.getByRole("button", { name: /Front door: Smoke.*Open details/ }).click();
    rerender(draw(false));
    screen.getByRole("button").click();
    expect(open).toHaveBeenCalledTimes(2);
  });

  it("keeps the alarm pill in the sheet and in a compact row, with the control or without it", () => {
    const smoke: BinarySensorEntity = { ...door, name: "Hallway", area: "Upstairs", deviceClass: "smoke", lastChanged: "11:52" };
    const sheet = render(<BinarySensorCard entity={smoke} variant="sheet" />);
    expect(sheet.container.querySelector(".hd-alarm")?.textContent).toBe("Smoke alarm Since 11:52");
    sheet.unmount();
    for (const showControl of [true, false]) {
      const { container, unmount } = render(<BinarySensorCard entity={smoke} footprint="compact" showControl={showControl} />);
      expect(container.querySelector(".hd-slot .hd-alarm")?.textContent).toBe("Smoke alarm Since 11:52");
      expect(container.querySelector(".hd-val")).toBeNull();
      expect(container.querySelector(".hd-sub")?.textContent).toBe("Smoke alarm");
      unmount();
    }
  });

  it("says a garage door left open as the cover card does: advisory, ahead of a low battery", () => {
    const { container } = render(<BinarySensorCard entity={{ ...door, name: "Garage", deviceClass: "garage_door", lastChanged: "18:30", battery: 3 }} />);
    expect(screen.getByRole("img", { name: "Warning: Garage: Open since 18:30" })).toBeTruthy();
    expect(container.querySelector(".hd-area")?.textContent).toBe("Open since 18:30");
    expect(container.querySelector("article")?.getAttribute("data-level")).toBe("advisory");
  });

  it("says only the area on the sheet's status line, and when before what the device is in the small print", () => {
    const { container, rerender } = render(<BinarySensorCard entity={{ ...door, battery: 64 }} variant="sheet" />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Hall");
    rerender(<BinarySensorCard entity={{ ...door, battery: 9 }} variant="sheet" />);
    const facts = container.querySelectorAll(".hd-info > span");
    expect(facts[0]?.textContent).toBe("Last changed 11:31");
    expect(facts[1]?.textContent).toBe("Battery 9%, replace soon");
    expect(facts[1]?.querySelector(".hd-warn")).not.toBeNull();
  });

  it("warns of a low battery, but lets the state's own warning lead", () => {
    const { container, rerender } = render(<BinarySensorCard entity={{ ...door, state: "off", battery: 9 }} />);
    expect(screen.getByRole("img", { name: "Warning: Front door: Battery 9%, replace soon" })).toBeTruthy();
    rerender(<BinarySensorCard entity={{ ...door, deviceClass: "moisture", battery: 9 }} />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Leak detected");
  });

  it("hides the last state while unavailable, and says Unavailable on the status line", () => {
    const { container, rerender } = render(<BinarySensorCard entity={{ ...door, state: "unavailable", lastSeen: "08:20" }} footprint="compact" />);
    expect(container.querySelector(".hd-sub")?.textContent).toBe("Unavailable");
    expect(container.querySelector(".hd-area")?.textContent).toBe("Hall");
    expect(screen.queryByText("Open")).toBeNull();
    rerender(<BinarySensorCard entity={{ ...door, state: "unavailable", lastSeen: "08:20" }} />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Unavailable");
  });

  it("marks the readout's since when as said only where the status line gives it", () => {
    const said = (entity: BinarySensorEntity) => {
      const { container, unmount } = render(<BinarySensorCard entity={entity} />);
      const answer = { status: container.querySelector(".hd-area")?.textContent, said: container.querySelector(".bs-since")?.hasAttribute("data-said") };
      unmount();
      return answer;
    };
    expect(said({ ...door, area: undefined })).toEqual({ status: "Since 11:31", said: true });
    expect(said({ ...door, deviceClass: "garage_door", lastChanged: "18:30" })).toEqual({ status: "Open since 18:30", said: true });
    expect(said(door)).toEqual({ status: "Hall", said: false });
    // A warning without the time leaves it to the readout, area or not.
    expect(said({ ...door, area: undefined, deviceClass: "moisture" })).toEqual({ status: "Leak detected", said: false });
    expect(said({ ...door, area: undefined, state: "off", battery: 9 }).said).toBe(false);
  });

  it("keeps an alarm's since when on its pill, and on the status line only as the narrow card's copy", () => {
    const { container } = render(<BinarySensorCard entity={{ ...door, area: undefined, deviceClass: "smoke" }} />);
    expect(container.querySelector(".hd-alarm")?.textContent).toBe("Smoke alarm Since 11:31");
    expect(container.querySelector(".hd-area .bs-al-s")?.textContent).toBe("Since 11:31");
  });
});
