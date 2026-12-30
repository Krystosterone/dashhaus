import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FanCard } from "./FanCard";
import type { FanEntity } from "@dashhaus/core/entities/fan/types";

const tower: FanEntity = {
  entityId: "fan.bedroom", name: "Tower fan", area: "Bedroom", state: "on",
  supportsSpeed: true, speedCount: 3, percentage: 66,
  supportsPreset: true, presetModes: ["normal", "sleep"],
  supportsOscillate: true, oscillating: true,
};
const extractor: FanEntity = { entityId: "fan.bath", name: "Extractor", area: "Bathroom", state: "off", supportsSpeed: false };
const noop = () => {};

describe("FanCard", () => {
  it("sets the speed on the groove, one stop per speed", () => {
    const onPercentageChange = vi.fn();
    render(<FanCard entity={tower} onToggle={noop} onPercentageChange={onPercentageChange} />);
    const groove = screen.getByRole("slider", { name: "Tower fan speed" });
    expect(groove.getAttribute("aria-valuetext")).toBe("Speed 2 of 3");
    expect(groove.getAttribute("max")).toBe("3");
    fireEvent.keyDown(groove, { key: "ArrowRight" });
    expect(onPercentageChange).toHaveBeenLastCalledWith(100);
    fireEvent.keyDown(groove, { key: "Home" });
    expect(onPercentageChange).toHaveBeenLastCalledWith(33);
  });

  it("reads a stepless fan's speed in percent", () => {
    render(<FanCard entity={{ ...tower, speedCount: 100, percentage: 40 }} onToggle={noop} onPercentageChange={noop} />);
    expect(screen.getByRole("slider", { name: "Tower fan speed" }).getAttribute("aria-valuetext")).toBe("40 percent");
  });

  it("says the groove is off while the fan is off", () => {
    render(<FanCard entity={{ ...tower, state: "off", percentage: undefined }} onToggle={noop} onPercentageChange={noop} />);
    expect(screen.getByRole("slider", { name: "Tower fan speed" }).getAttribute("aria-valuetext")).toBe("Off");
  });

  it("toggles from the orb; a fan without speeds keeps the pill", () => {
    const onToggle = vi.fn();
    render(<FanCard entity={extractor} onToggle={onToggle} onPercentageChange={noop} />);
    expect(screen.queryByRole("slider")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Extractor" }));
    fireEvent.click(screen.getByRole("button", { name: /^Extractor: Off/ }));
    expect(onToggle).toHaveBeenCalledTimes(2);
  });

  it("names its preset, or its sweep, on the status line", () => {
    const { container, rerender } = render(<FanCard entity={tower} onToggle={noop} />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Bedroom · Oscillating");
    rerender(<FanCard entity={{ ...tower, presetMode: "sleep" }} onToggle={noop} />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Bedroom · Sleep");
    // Under a bundle's lid, which names the room: its preset, or since when.
    rerender(<FanCard entity={{ ...tower, area: undefined, presetMode: "sleep" }} onToggle={noop} />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Sleep");
    rerender(<FanCard entity={{ ...extractor, area: undefined, lastChanged: "07:40" }} onToggle={noop} />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Since 07:40");
  });

  it("holds presets, oscillation and direction in the sheet only, each where the fan declares it", () => {
    const onPresetChange = vi.fn();
    const onOscillateChange = vi.fn();
    const onDirectionChange = vi.fn();
    const entity: FanEntity = { ...tower, supportsDirection: true, direction: "forward" };
    const props = { entity, onToggle: noop, onPresetChange, onOscillateChange, onDirectionChange };
    const { rerender } = render(<FanCard {...props} />);
    expect(screen.queryByRole("button", { name: /^Preset / })).toBeNull();
    rerender(<FanCard {...props} variant="sheet" />);
    fireEvent.click(screen.getByRole("button", { name: /^Preset / }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Sleep" }));
    fireEvent.click(screen.getByRole("button", { name: "Oscillation" }));
    fireEvent.click(screen.getByRole("button", { name: /^Direction / }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Reverse" }));
    expect(onPresetChange).toHaveBeenCalledWith("sleep");
    expect(onOscillateChange).toHaveBeenCalledWith(false);
    expect(onDirectionChange).toHaveBeenCalledWith("reverse");
    expect(screen.getByText("3 speeds, presets, oscillates, reverses")).toBeTruthy();
    const none = { supportsPreset: false, supportsOscillate: false, supportsDirection: false };
    for (const [declared, name] of [["supportsPreset", "Preset"], ["supportsOscillate", "Oscillation"], ["supportsDirection", "Direction"]] as const) {
      rerender(<FanCard {...props} entity={{ ...entity, ...none, [declared]: true }} variant="sheet" />);
      expect(["Preset", "Oscillation", "Direction"].filter((group) => screen.queryByRole("button", { name: new RegExp("^" + group + "( |$)") }))).toEqual([name]);
    }
  });

  it("draws a fan that doesn't declare turning off with its icon bare and its state in words, never a refused press", () => {
    const { container } = render(<FanCard entity={{ ...extractor, state: "on", supportsTurnOff: false }} onToggle={noop} />);
    expect(container.querySelector("button.hd-orb")).toBeNull();
    expect(container.querySelector(".hd-pill")).toBeNull();
    expect(container.querySelector(".hd-st")?.textContent).toBe("On");
  });

  it("says Unknown rather than Off", () => {
    const { container } = render(<FanCard entity={{ ...extractor, state: "unknown" }} onToggle={noop} />);
    expect(container.querySelector(".hd-pill")?.textContent).toContain("Unknown");
  });
});
