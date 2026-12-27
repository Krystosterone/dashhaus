import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AlarmCard } from "./AlarmCard";
import { ALARM_SEEDS } from "@dashhaus/core/seeds/alarm";
import type { AlarmEntity } from "@dashhaus/core/entities/alarm/types";

describe("AlarmCard", () => {
  it("shows the checked shield only after the alarm reports an armed mode", () => {
    const { container, rerender } = render(<AlarmCard entity={ALARM_SEEDS.arming.entity} />);
    for (const seed of [ALARM_SEEDS.arming, ALARM_SEEDS.disarming, ALARM_SEEDS.away]) {
      rerender(<AlarmCard entity={seed.entity} />);
      const armed = seed === ALARM_SEEDS.away;
      expect(container.querySelector(".hd")?.hasAttribute("data-armed")).toBe(armed);
      expect(container.querySelectorAll(".hd-orb svg path")).toHaveLength(armed ? 2 : 1);
    }
  });

  it("never disarms a coded alarm on a tap: the card asks the sheet for the code", () => {
    const onDisarm = vi.fn();
    const onOpenDetails = vi.fn();
    render(<AlarmCard entity={ALARM_SEEDS.triggered.entity} onArm={() => {}} onDisarm={onDisarm} onOpenDetails={onOpenDetails} />);
    fireEvent.click(screen.getByRole("button", { name: "Disarm" }));
    expect(onDisarm).not.toHaveBeenCalled();
    expect(onOpenDetails).toHaveBeenCalledWith({ kind: "disarm" });
  });

  it("disarms with the code typed on the sheet's keypad, letters too, and leaves it once the alarm is disarmed", async () => {
    const onDisarm = vi.fn(async () => true);
    const sheet = (entity: AlarmEntity) => <AlarmCard entity={entity} variant="sheet" action={{ kind: "disarm" }} onArm={() => {}} onDisarm={onDisarm} />;
    const digits = render(sheet(ALARM_SEEDS.triggered.entity));
    for (const d of ["1", "2", "3", "4"]) fireEvent.click(screen.getByRole("button", { name: d }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Enter code" })); });
    expect(onDisarm).toHaveBeenCalledWith("1234");
    digits.unmount();

    // Without letters nobody could disarm a panel whose code has them.
    const letters = render(sheet({ ...ALARM_SEEDS.away.entity, codeFormat: "text" }));
    fireEvent.change(letters.container.querySelector(".hd-kp-in")!, { target: { value: "Fern7" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Enter code" })); });
    expect(onDisarm).toHaveBeenLastCalledWith("Fern7");
    letters.unmount();

    // Disarmed from elsewhere, there is nothing left to type a code for.
    const { rerender } = render(sheet(ALARM_SEEDS.away.entity));
    expect(screen.getByText("Enter the code to disarm")).toBeTruthy();
    rerender(sheet(ALARM_SEEDS.disarmed.entity));
    expect(screen.queryByText("Enter the code to disarm")).toBeNull();
  });

  it("offers one button through a delay, to disarm or cancel, and none while it disarms or is view only", () => {
    for (const [seed, action] of [["pending", "Disarm"], ["arming", "Cancel"], ["disarming", undefined]] as const) {
      const onOpenDetails = vi.fn();
      const card = (readOnly: boolean) => <AlarmCard entity={ALARM_SEEDS[seed].entity} readOnly={readOnly} onArm={() => {}} onDisarm={() => {}} onOpenDetails={onOpenDetails} />;
      const { container, rerender, unmount } = render(card(false));
      const offered = () => [...container.querySelectorAll<HTMLButtonElement>(".hd-slot button")];
      expect(offered().map((b) => b.textContent), seed).toEqual(action ? [action] : []);
      if (action) {
        fireEvent.click(offered()[0]);
        expect(onOpenDetails).toHaveBeenCalledWith({ kind: "disarm" });
      }
      rerender(card(true));
      expect(offered(), `${seed}, view only`).toEqual([]);
      unmount();
    }
  });

  it("keeps the mode in the view-only readout and the time under the name", () => {
    const { container } = render(<AlarmCard entity={ALARM_SEEDS.ring.entity} footprint="compact" />);
    expect(container.querySelector(".hd-area")?.textContent).toBe("Since 22:41");
    expect(container.querySelector(".al-st-s")?.textContent).toBe("Home");
    expect(container.querySelector(".hd-sub")?.textContent).toBe("Home");
  });

  it("offers nothing to arm or disarm when view only, and still counts the entry delay and names what is open", () => {
    const viewOnly = (entity: AlarmEntity, props = {}) => render(<AlarmCard entity={entity} readOnly onArm={() => {}} onDisarm={() => {}} {...props} />).container;
    expect(viewOnly(ALARM_SEEDS.triggered.entity).textContent).toContain("Since 11:51");
    expect(screen.queryByRole("button", { name: "Disarm" })).toBeNull();
    const pending = viewOnly({ ...ALARM_SEEDS.pending.entity, changedAt: Date.now() - 6_000 });
    expect(pending.querySelector(".al-cd")?.textContent).toBe("Entry delay0:24");
    expect(pending.textContent).not.toContain("Disarm now");
    for (const state of ["disarmed", "armed_home"] as const) {
      const open = viewOnly({ ...ALARM_SEEDS.openDoor.entity, state }, { variant: "sheet" });
      expect(open.textContent, state).toContain("Back door and Kitchen window");
      expect(open.textContent, state).not.toContain("unguarded");
    }
  });

  it("says in the sheet what arming leaves open, before any keypad, and what the code is for", () => {
    const { container, rerender } = render(<AlarmCard entity={ALARM_SEEDS.openDoor.entity} variant="sheet" onArm={() => {}} onDisarm={() => {}} />);
    expect(container.querySelector(".hd-note")?.textContent).toBe("Arming will leave them unguarded.");
    expect(container.textContent).toContain("Code to arm and disarm");
    rerender(<AlarmCard entity={ALARM_SEEDS.armFree.entity} variant="sheet" onArm={() => {}} onDisarm={() => {}} />);
    expect(container.textContent).toContain("Code to disarm");
  });

  it("doesn't warn about arming once it is armed or counting down, until a new mode asks for the code", () => {
    const { container, rerender } = render(<AlarmCard entity={ALARM_SEEDS.openDoor.entity} variant="sheet" onArm={() => {}} onDisarm={() => {}} />);
    for (const state of ["armed_away", "arming", "pending", "triggered"] as const) {
      rerender(<AlarmCard entity={{ ...ALARM_SEEDS.openDoor.entity, state }} variant="sheet" onArm={() => {}} onDisarm={() => {}} />);
      expect(container.querySelector(".hd-note")?.textContent, state).toMatch(/^Back door and Kitchen window are open\.\s*$/);
    }
    rerender(<AlarmCard entity={{ ...ALARM_SEEDS.openDoor.entity, state: "armed_away" }} variant="sheet" onArm={() => {}} onDisarm={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Arm home" }));
    expect(container.querySelector(".hd-note")?.textContent).toMatch(/are open\. Arming will leave them unguarded\.$/);
  });
});
