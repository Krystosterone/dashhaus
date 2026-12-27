import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SETTLE_MS } from "@dashhaus/core/hooks";
import { ValveModule } from "./ValveModule";
import type { ValveModuleProps } from "./ValveModule";
import { VALVE_SEEDS } from "@dashhaus/core/seeds/valve";
import type { ValveEntity } from "@dashhaus/core/entities/valve/types";

/*
 * What this valve itself does: it offers what it can do, and only opening a gas valve asks first (spec/cards.md → Using
 * the valve card). The frame (footprints, details) is ModuleFrame's, tested in shared/ui.test.tsx.
 */
const draw = (seed: keyof typeof VALVE_SEEDS | ValveEntity, props: Partial<ValveModuleProps> = {}) => {
  const handlers = { onOpenValve: vi.fn(), onCloseValve: vi.fn(), onStopValve: vi.fn(), onSetPosition: vi.fn() };
  const { container, unmount } = render(<ValveModule entity={typeof seed === "string" ? VALVE_SEEDS[seed].entity : seed} {...handlers} {...props} />);
  return { container, unmount, ...handlers, module: container.querySelector<HTMLElement>(".fd-module")!, keys: [...container.querySelectorAll<HTMLButtonElement>(".fd-module .fd-key")] };
};
const key = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name, hidden: true });
const flat = (name: string) => key(name).getAttribute("aria-disabled") === "true";

/** Lets the module's fader go at `v`: laid out so x - 9 (the thumb's half) is the position it picks. */
const slideTo = async (module: HTMLElement, v: number) => {
  const hit = module.querySelector(".fd-hit")!;
  Object.defineProperty(hit.closest(".fd-fader") ?? hit.parentElement!, "getBoundingClientRect", { value: () => ({ left: 0, width: 118 }), configurable: true });
  Object.defineProperty(Element.prototype, "setPointerCapture", { value: vi.fn(), configurable: true });
  for (const type of ["pointerdown", "pointerup"]) {
    const event = new MouseEvent(type, { bubbles: true, clientX: v + 9, button: 0 });
    Object.defineProperties(event, { pointerId: { value: 1 }, pointerType: { value: "mouse" } });
    await act(async () => { fireEvent(hit, event); });
  }
};

HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
afterEach(() => { vi.useRealTimers(); });

describe("ValveModule", () => {
  it("lights its LED while it is open, and opens a closed one", () => {
    const lit = (keys: HTMLButtonElement[]) => keys[0].querySelector(".fd-led")?.getAttribute("data-lit");
    const open = draw("open");
    expect(lit(open.keys)).toBe("true");
    open.unmount();
    const { keys, onOpenValve } = draw("closed");
    expect(lit(keys)).not.toBe("true");
    fireEvent.click(key("Open Front lawn"));
    expect(onOpenValve).toHaveBeenCalledOnce();
  });

  it("says OPEN or SHUT where the valve reports no position, and how far where it does", () => {
    const screenOf = (seed: keyof typeof VALVE_SEEDS) => {
      const { module, unmount } = draw(seed);
      const said = module.querySelector(".fd-screen")?.textContent;
      unmount();
      return said;
    };
    expect(screenOf("open")).toContain("OPEN");
    expect(screenOf("closed")).toContain("SHUT");
    expect(screenOf("position")).toContain("60%");
    expect(screenOf("reported")).toContain("40%");
  });

  it("blanks the screen on its way without a position, and its key stops it", () => {
    const { module, onStopValve } = draw("closing");
    expect(module.querySelector(".fd-digits")?.getAttribute("data-pad")).toBe("----");
    expect(module.querySelector(".fd-meta")?.textContent).toMatch(/^Closing/);
    fireEvent.click(key("Stop Pool fill"));
    expect(onStopValve).toHaveBeenCalledOnce();
  });

  it("sets its position on the fader, and has none where the position is only reported", async () => {
    const { module, onSetPosition, unmount } = draw("position");
    await slideTo(module, 30);
    expect(onSetPosition).toHaveBeenCalledExactlyOnceWith(30);
    unmount();
    draw("reported");
    expect(screen.queryByRole("slider", { hidden: true })).toBeNull();
  });

  it("lays the end it can't do flat in the panel", () => {
    draw("closeOnly", { defaultOpen: true });
    expect(flat("Washer shut-off, open")).toBe(true);
    expect(flat("Washer shut-off, close")).toBe(false);
    expect(screen.queryByRole("button", { name: "Washer shut-off, stop", hidden: true })).toBeNull();
  });

  it("lets both ends act while where it is isn't sure", () => {
    for (const seed of ["unknown", "assumed"] as const) {
      const { name } = VALVE_SEEDS[seed].entity;
      const { unmount } = draw(seed, { defaultOpen: true });
      expect(flat(`${name}, open`)).toBe(false);
      expect(flat(`${name}, close`)).toBe(false);
      unmount();
    }
  });

  it("repeats the position Home Assistant only assumes it is at", () => {
    const { onSetPosition } = draw({ ...VALVE_SEEDS.position.entity, position: 100, assumedState: true }, { defaultOpen: true });
    fireEvent.click(key("Open"));
    expect(onSetPosition).toHaveBeenCalledExactlyOnceWith(100);
  });

  it("opens the panel on the question before it opens gas, and opens it on the yes", async () => {
    vi.useFakeTimers();
    const { onOpenValve } = draw("gas");
    fireEvent.click(key("Open Gas main: asks first"));
    expect(onOpenValve).not.toHaveBeenCalled();
    expect(screen.getByText("Open Gas main?")).toBeTruthy();
    act(() => { vi.advanceTimersByTime(SETTLE_MS); });
    await act(async () => { fireEvent.click(key("Open valve, Gas main")); });
    expect(onOpenValve).toHaveBeenCalledOnce();
  });

  it("closes gas on one press, on its way open too", () => {
    const { onCloseValve } = draw("gasOpening");
    fireEvent.click(key("Close Hob gas"));
    expect(onCloseValve).toHaveBeenCalledOnce();
  });

  it("asks before it sets a gas valve's position, except to closed", async () => {
    const { module, onSetPosition, onCloseValve } = draw("gasPosition");
    await slideTo(module, 0);
    expect(onCloseValve).toHaveBeenCalledOnce();
    await slideTo(module, 70);
    expect(screen.getByText("Set Fireplace gas to 70%?")).toBeTruthy();
    expect(onSetPosition).not.toHaveBeenCalled();
    // The question is the panel's one control.
    expect(document.querySelector("dialog .fd-fader")).toBeNull();
    expect(screen.queryByRole("button", { name: /Close Fireplace gas$/, hidden: true })?.closest("dialog")).toBeFalsy();
  });

  it("offers a gas valve's ends as quick positions, only Open asking", () => {
    const { onCloseValve } = draw("gasPosition", { defaultOpen: true });
    fireEvent.click(key("Closed"));
    expect(onCloseValve).toHaveBeenCalledOnce();
    fireEvent.click(key("Open: asks first"));
    expect(screen.getByText("Open Fireplace gas?")).toBeTruthy();
  });
});
