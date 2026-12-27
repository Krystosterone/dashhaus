import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HumidifierCard } from "./HumidifierCard";
import type { HumidifierEntity } from "@dashhaus/core/entities/humidifier/types";

const entity: HumidifierEntity = {
  entityId: "humidifier.bedroom", name: "Bedroom", area: "Upstairs", state: "on", action: "humidifying",
  currentHumidity: 38, targetHumidity: 45, minHumidity: 30, maxHumidity: 80, mode: "normal", modes: ["normal", "eco"],
};

describe("HumidifierCard", () => {
  it("is a state: no glow while humidifying", () => {
    const { container } = render(<HumidifierCard entity={entity} onToggle={() => {}} />);
    const card = container.querySelector("article");
    expect(card?.getAttribute("data-role")).toBe("state");
    expect(card?.getAttribute("data-glow")).toBeNull();
    expect(card?.className).toBe("hd hu");
  });

  it("gives the room's humidity and what it is doing on the status line", () => {
    const { container } = render(<HumidifierCard entity={entity} onToggle={() => {}} />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("38% now · Humidifying");
  });

  it("steps the target by whole percent, within its bounds", () => {
    const onTargetChange = vi.fn();
    const { rerender } = render(<HumidifierCard entity={entity} onToggle={() => {}} onTargetChange={onTargetChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Raise to 46%" }));
    fireEvent.click(screen.getByRole("button", { name: "Lower to 44%" }));
    expect(onTargetChange.mock.calls).toEqual([[46], [44]]);
    rerender(<HumidifierCard entity={{ ...entity, targetHumidity: 80 }} onToggle={() => {}} onTargetChange={onTargetChange} />);
    expect((screen.getByRole("button", { name: "Raise to 80%" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("says Dry to for a dehumidifier", () => {
    render(<HumidifierCard entity={{ ...entity, kind: "dehumidifier", action: "drying" }} onToggle={() => {}} onTargetChange={() => {}} />);
    expect(screen.getByText("Dry to")).toBeTruthy();
  });

  it("falls back to an on pill without a settable target", () => {
    const onToggle = vi.fn();
    render(<HumidifierCard entity={{ ...entity, targetHumidity: undefined }} onToggle={onToggle} />);
    fireEvent.click(screen.getByRole("button", { name: "Bedroom: On · Normal" }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("toggles from the orb and the Turn on pill", () => {
    const onToggle = vi.fn();
    render(<HumidifierCard entity={{ ...entity, state: "off", action: "off" }} onToggle={onToggle} onTargetChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Bedroom" }));
    fireEvent.click(screen.getByRole("button", { name: "Bedroom: Off, turn on" }));
    expect(onToggle).toHaveBeenCalledTimes(2);
  });

  it("says Off on the status line and Turn on on the control, as climate does", () => {
    const { container } = render(<HumidifierCard entity={{ ...entity, state: "off", action: undefined }} onToggle={() => {}} />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("38% now · Off");
    expect(container.querySelector(".hd-pill")?.textContent).toBe("Turn on");
    expect(container.querySelector(".hd-pill")?.classList.contains("hd-pill--turn-on")).toBe(true);
  });

  it("says Unavailable and ignores the orb while unavailable", () => {
    const onToggle = vi.fn();
    render(<HumidifierCard entity={{ ...entity, state: "unavailable", lastSeen: "08:20" }} onToggle={onToggle} />);
    fireEvent.click(screen.getByRole("button", { name: "Bedroom" }));
    expect(onToggle).not.toHaveBeenCalled();
    expect(screen.getByText("Last seen 08:20")).toBeTruthy();
  });

  it("keeps one state cue in the compact row", () => {
    const { container } = render(<HumidifierCard entity={{ ...entity, state: "off" }} footprint="compact" onToggle={() => {}} />);
    expect(container.querySelector(".hd-sub")?.textContent).toBe("38% · Off");
  });

  it("offers its modes in the sheet, where there are several and it can be reached", () => {
    const onModeChange = vi.fn();
    const { rerender } = render(<HumidifierCard entity={entity} variant="sheet" onToggle={() => {}} onModeChange={onModeChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Eco" }));
    expect(onModeChange).toHaveBeenCalledWith("eco");
    for (const less of [{ modes: ["normal"] }, { state: "unavailable" }] as const) {
      rerender(<HumidifierCard entity={{ ...entity, ...less } as HumidifierEntity} variant="sheet" onToggle={() => {}} onModeChange={onModeChange} />);
      expect(screen.queryByRole("group", { name: "Mode" })).toBeNull();
    }
  });

  it("says a featured card's humidity in its large readout, with the status line's copy for a narrow card", () => {
    const draw = (props: object) => render(<HumidifierCard entity={entity} onToggle={() => {}} {...props} />).container;
    const featured = draw({ footprint: "featured" });
    expect(featured.querySelector(".hd-num")?.getAttribute("aria-label")).toBe("38% now");
    expect(featured.querySelector(".hd-area")?.textContent).toBe("38% now · Humidifying");
    expect(featured.querySelector(".hu-now")?.textContent).toBe("38% now · ");
    // With no action reported, the room follows, so the line is never left blank.
    expect(draw({ footprint: "featured", entity: { ...entity, action: undefined } }).querySelector(".hd-area")?.textContent).toBe("38% now · Upstairs");
    expect(draw({}).querySelector(".hu-now")).toBeNull();
    expect(draw({ variant: "sheet", footprint: "featured" }).querySelector(".hu-now")).toBeNull();
  });
});
