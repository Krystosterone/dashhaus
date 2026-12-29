import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ClimateEntity } from "@dashhaus/core/entities/climate/types";
import { ClimateModule } from "./ClimateModule";
import { CLIMATE_SEEDS, CLIMATE_WORST_CASE } from "@dashhaus/core/seeds/climate";

function draw(entity: ClimateEntity, footprint?: "compact" | "standard") {
  return render(
    <ClimateModule
      entity={entity}
      footprint={footprint}
      onToggle={vi.fn()}
      onTargetChange={vi.fn()}
      onRangeChange={vi.fn()}
      onModeChange={vi.fn()}
      onPresetChange={vi.fn()}
      onFanChange={vi.fn()}
    />,
  ).container;
}

describe("ClimateModule", () => {
  it("puts the action on the screen and the target on the fader", () => {
    const el = draw(CLIMATE_SEEDS.heating.entity);
    expect(el.querySelector(".fd-read")?.textContent).toBe("20.4°C");
    expect(el.querySelector(".fd-meta")?.textContent).toBe("Heating");
    expect(el.querySelector(".fd-fader .fd-legend-n")?.textContent).toBe("Heat to 21.5°");
    // The label says what a press does, so it isn't also announced as pressed; the LED says it's on.
    const key = screen.getByRole("button", { name: "Thermostat, turn off" });
    expect(key.hasAttribute("aria-pressed")).toBe(false);
    expect(key.querySelector(".fd-led")?.getAttribute("data-lit")).toBe("true");
    expect(screen.getByRole("slider", { name: "Thermostat target temperature" }).getAttribute("aria-valuetext")).toBe("21.5 degrees Celsius");
  });

  it("shows OFF and replaces target adjustment with one full-width turn-on key", () => {
    const el = draw(CLIMATE_SEEDS.off.entity);
    expect(el.querySelector(".fd-read")?.textContent).toBe("OFF");
    expect(screen.queryByRole("slider")).toBeNull();
    expect(screen.getByRole("button", { name: "Baseboard, turn on" }).textContent).toContain("Turn on");
    // Dry and fan have no target either: the screen says the mode.
    const dry = draw({ ...CLIMATE_SEEDS.heating.entity, state: "dry", hvacAction: "drying" });
    expect([dry.querySelector(".fd-meta")?.textContent, dry.querySelector(".fd-fader")]).toEqual(["DryDrying", null]);
  });

  it("keeps the compact footprint to the power key and current screen", () => {
    const el = draw(CLIMATE_SEEDS.cooling.entity, "compact");
    expect(el.querySelector("article")?.getAttribute("data-footprint")).toBe("compact");
    expect(el.querySelector(".fd-read")?.textContent).toBe("22.1°C");
    expect(screen.queryByRole("slider")).toBeNull();
  });

  it("keeps heat-below and cool-above ordered when a range thumb crosses", () => {
    const onRangeChange = vi.fn();
    render(<ClimateModule entity={CLIMATE_SEEDS.range.entity} onToggle={vi.fn()} onTargetChange={vi.fn()} onRangeChange={onRangeChange} />);
    const low = screen.getByRole("slider", { name: "Heat pump, heat below" });
    const high = screen.getByRole("slider", { name: "Heat pump, cool above" });
    expect(low.getAttribute("aria-valuetext")).toBe("Heat below 19 degrees Celsius");
    expect(high.getAttribute("aria-valuetext")).toBe("Cool above 24 degrees Celsius");
    fireEvent.change(low, { target: { value: "26" } });
    expect(onRangeChange).toHaveBeenCalledWith(24, 24);
    expect(low.closest(".fd-range")?.hasAttribute("data-joined")).toBe(true);
    fireEvent.keyDown(low, { key: "ArrowLeft" });
    expect(low.closest(".fd-range")?.hasAttribute("data-joined")).toBe(false);
  });

  it("explains a missing temperature on the module and in Details, and shows both coincident limits", () => {
    const entity = { ...CLIMATE_SEEDS.range.entity, currentTemperature: undefined, targetLow: 21, targetHigh: 21 };
    const { container } = render(<ClimateModule entity={entity} defaultOpen onToggle={vi.fn()} onTargetChange={vi.fn()} onRangeChange={vi.fn()} />);
    for (const surface of [container.querySelector(".fd-module")!, screen.getByRole("dialog")]) {
      expect(surface.querySelector(".fd-meta > span")?.textContent).toBe("No reading yet");
      expect(surface.querySelectorAll(".fd-range[data-joined] .fd-thumb")).toHaveLength(2);
      expect(surface.querySelectorAll(".fd-range input")).toHaveLength(2);
    }
  });

  it("keeps an irregular Fahrenheit endpoint available to keyboard input", () => {
    const onRangeChange = vi.fn();
    render(<ClimateModule entity={CLIMATE_WORST_CASE[0].entity} onToggle={vi.fn()} onTargetChange={vi.fn()} onRangeChange={onRangeChange} />);
    const high = screen.getByRole("slider", { name: "North-east open-plan living and dining heat pump, cool above" }) as HTMLInputElement;
    expect(high.value).toBe("95");

    fireEvent.keyDown(high, { key: "ArrowDown" });

    expect(onRangeChange).toHaveBeenCalledWith(44.6, 94.5);
  });

  it("exposes exact range steps and supported mode, preset and fan commands in details", () => {
    const onRangeChange = vi.fn();
    const onModeChange = vi.fn();
    const onPresetChange = vi.fn();
    const onFanChange = vi.fn();
    render(
      <ClimateModule
        entity={{ ...CLIMATE_SEEDS.heating.entity, state: "heat_cool", targetTemperature: undefined, targetLow: 19, targetHigh: 24, step: 1 }}
        defaultOpen
        onToggle={vi.fn()}
        onTargetChange={vi.fn()}
        onRangeChange={onRangeChange}
        onModeChange={onModeChange}
        onPresetChange={onPresetChange}
        onFanChange={onFanChange}
      />,
    );
    const panel = screen.getByRole("dialog", { name: "Thermostat details", hidden: true });
    fireEvent.click(within(panel).getByRole("button", { name: "Raise heat threshold to 20°", hidden: true }));
    fireEvent.click(within(panel).getByRole("button", { name: /^Mode /, hidden: true }));
    fireEvent.click(within(panel).getByRole("menuitemradio", { name: "Cool", hidden: true }));
    fireEvent.click(within(panel).getByRole("button", { name: /^Preset /, hidden: true }));
    fireEvent.click(within(panel).getByRole("menuitemradio", { name: "Away", hidden: true }));
    fireEvent.click(within(panel).getByRole("button", { name: /^Fan /, hidden: true }));
    fireEvent.click(within(panel).getByRole("menuitemradio", { name: "High", hidden: true }));
    expect(onRangeChange).toHaveBeenCalledWith(20, 24);
    expect(onModeChange).toHaveBeenCalledWith("cool");
    expect(onPresetChange).toHaveBeenCalledWith("away");
    expect(onFanChange).toHaveBeenCalledWith("high");
  });

  it("announces the current choice as checked and keeps it focusable, without choosing it again", () => {
    const onModeChange = vi.fn();
    render(<ClimateModule entity={CLIMATE_SEEDS.heating.entity} defaultOpen onToggle={vi.fn()} onTargetChange={vi.fn()} onModeChange={onModeChange} />);
    const panel = screen.getByRole("dialog", { name: "Thermostat details", hidden: true });
    fireEvent.click(within(panel).getByRole("button", { name: "Mode Heat", hidden: true }));
    const keys = within(within(panel).getByRole("menu", { name: "Mode", hidden: true })).getAllByRole("menuitemradio", { hidden: true }) as HTMLButtonElement[];
    const chosen = keys.filter((key) => key.getAttribute("aria-checked") === "true");
    expect(chosen).toHaveLength(1);
    expect(chosen[0].disabled).toBe(false);
    expect(keys.every((key) => key.hasAttribute("aria-checked"))).toBe(true);
    expect(chosen[0].querySelector(".fd-led")).toBeNull();
    fireEvent.click(chosen[0]);
    expect(onModeChange).not.toHaveBeenCalled();
  });

  it("uses blank segments, explicit unavailable copy and no live controls when unreachable", () => {
    const entity = {
      ...CLIMATE_SEEDS.unavailable.entity,
      presetMode: "home",
      presetModes: ["home", "away"],
      fanMode: "auto",
      fanModes: ["auto", "high"],
    };
    const { container: el } = render(
      <ClimateModule
        entity={entity}
        defaultOpen
        onToggle={vi.fn()}
        onTargetChange={vi.fn()}
        onRangeChange={vi.fn()}
        onModeChange={vi.fn()}
        onPresetChange={vi.fn()}
        onFanChange={vi.fn()}
      />,
    );
    expect(el.querySelector(".fd-digits")?.getAttribute("data-pad")).toBe("----");
    const module = el.querySelector("article")!;
    expect(within(module).getByText("Unavailable", { selector: ".fd-sr" })).toBeTruthy();
    expect(within(module).getByRole("button", { name: "Garage heater, unavailable" }).getAttribute("aria-disabled")).toBe("true");
    expect(screen.queryByRole("slider")).toBeNull();
    const panel = screen.getByRole("dialog", { name: "Garage heater details", hidden: true });
    expect(within(panel).getByRole("button", { name: "Garage heater, unavailable", hidden: true }).getAttribute("aria-disabled")).toBe("true");
    expect(within(panel).queryByRole("button", { name: /^(Mode|Preset|Fan) /, hidden: true })).toBeNull();
  });

  it("says No reading yet for a room temperature not sent yet, Not reported for one it never reports", () => {
    const heating = CLIMATE_SEEDS.heating.entity;
    const notYet = draw({ ...heating, currentTemperature: undefined });
    expect(notYet.querySelector(".fd-read .fd-sr")?.textContent).toBe("No reading yet");
    const never = draw({ ...heating, currentTemperature: undefined, reportsCurrentTemperature: false });
    expect(never.querySelector(".fd-read .fd-sr")?.textContent).toBe("Not reported");
  });

  it("keeps the Room channel, saying No reading yet, for an off thermostat not read yet", () => {
    const off = { ...CLIMATE_SEEDS.heating.entity, state: "off" as const, currentTemperature: undefined };
    render(<ClimateModule entity={off} defaultOpen onToggle={vi.fn()} onTargetChange={vi.fn()} />);
    expect(within(screen.getByRole("dialog")).getByText("Room")).toBeTruthy();
    expect(within(screen.getByRole("dialog")).getByText("No reading yet", { selector: ".fd-sr" })).toBeTruthy();
  });

  it("keeps the screen's meta lines in the panel where there is no room reading to show", () => {
    const off = { ...CLIMATE_SEEDS.heating.entity, state: "off" as const, currentTemperature: undefined, reportsCurrentTemperature: false };
    render(<ClimateModule entity={off} defaultOpen onToggle={vi.fn()} onTargetChange={vi.fn()} />);
    expect(within(screen.getByRole("dialog")).queryByText("Room")).toBeNull();
  });

  it.each(["compact", "standard"] as const)("keeps heat-only power lit and inert in %s", (footprint) => {
    const onToggle = vi.fn();
    render(<ClimateModule entity={CLIMATE_SEEDS.heatOnly.entity} footprint={footprint} onToggle={onToggle} onTargetChange={vi.fn()} />);
    const key = screen.getByRole("button", { name: "Radiators, Heat" });
    expect(key.getAttribute("aria-disabled")).toBe("true");
    expect(key.querySelector(".fd-led")?.getAttribute("data-lit")).toBe("true");
    fireEvent.click(key);
    expect(onToggle).not.toHaveBeenCalled();
  });
});
