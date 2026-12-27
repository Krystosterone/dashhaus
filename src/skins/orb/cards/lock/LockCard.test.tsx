import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LockCard } from "./LockCard";
import { ACTION_FAILED } from "@dashhaus/core/entities/guard";
import { LOCK_WAITING } from "@dashhaus/core/entities/lock/words";
import { SETTLE_MS } from "@dashhaus/core/hooks";
import type { LockEntity } from "@dashhaus/core/entities/lock/types";

const locked: LockEntity = { entityId: "lock.front_door", name: "Front door", area: "Hall", state: "locked", supportsOpen: true, codeFormat: null, lastChanged: "10:58", changedBy: "Keypad" };
const unlocked: LockEntity = { ...locked, state: "unlocked" };

afterEach(() => { vi.useRealTimers(); });

describe("LockCard", () => {
  it("is a state: no glow, locked or not, and the locked orb is tinted", () => {
    for (const entity of [locked, unlocked, { ...locked, state: "jammed" as const }]) {
      const { container, unmount } = render(<LockCard entity={entity} onLock={() => {}} onUnlock={() => {}} />);
      const card = container.querySelector("article");
      expect(card?.getAttribute("data-role")).toBe("state");
      expect(card?.getAttribute("data-glow")).toBeNull();
      unmount();
    }
  });

  it("locks on a tap of the orb or the pill", () => {
    const onLock = vi.fn();
    render(<LockCard entity={unlocked} onLock={onLock} onUnlock={() => {}} />);
    const action = screen.getByRole("button", { name: /^Front door: Unlocked · Lock/ });
    expect(action.textContent).toBe("Lock");
    fireEvent.click(screen.getByText("Unlocked", { selector: ".hd-pill-w" }));
    expect(onLock).not.toHaveBeenCalled();
    expect(document.querySelector(".hd-said")?.textContent).toContain("Unlocked");
    fireEvent.click(screen.getByRole("button", { name: "Lock Front door" }));
    fireEvent.click(action);
    expect(onLock).toHaveBeenCalledTimes(2);
  });

  it("never unlocks on a tap: the card asks the sheet to confirm", () => {
    const onUnlock = vi.fn();
    const onOpenDetails = vi.fn();
    render(<LockCard entity={locked} onLock={() => {}} onUnlock={onUnlock} onOpenDetails={onOpenDetails} />);
    fireEvent.click(screen.getByRole("button", { name: "Unlock Front door…" }));
    fireEvent.click(screen.getByRole("button", { name: /^Front door: Locked/ }));
    expect(onUnlock).not.toHaveBeenCalled();
    expect(onOpenDetails).toHaveBeenCalledWith("unlock");
  });

  it("confirms an unlock in the sheet, Cancel focused, ignoring a press that comes too soon, and keeps the question when it fails", async () => {
    vi.useFakeTimers();
    let answer!: (outcome: "failed" | "done") => void;
    const onUnlock = vi.fn(() => new Promise<"failed" | "done">((resolve) => { answer = resolve; }));
    render(<LockCard entity={locked} variant="sheet" action="unlock" onLock={() => {}} onUnlock={onUnlock} />);
    // The sheet's dialog focuses [data-autofocus] as it opens: Cancel, never the action.
    expect(screen.getByRole("button", { name: "Cancel" }).hasAttribute("data-autofocus")).toBe(true);
    expect(screen.getByRole("button", { name: "Unlock" }).hasAttribute("data-autofocus")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    expect(onUnlock).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(SETTLE_MS); });
    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    expect(onUnlock).toHaveBeenCalledWith(undefined);
    expect(screen.getByRole("status").textContent).toBe(`${LOCK_WAITING}…`);
    await act(async () => { answer("failed"); });
    expect(screen.getByRole("status").textContent).toBe(`${ACTION_FAILED}.`);
    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    await act(async () => { answer("done"); });
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("takes the code on its keypad when the lock asks for one", async () => {
    const onUnlock = vi.fn(async (code?: string) => (code === "1234" ? "done" as const : "wrong_code" as const));
    render(<LockCard entity={{ ...locked, codeFormat: "number", codePattern: "^\\d{4}$" }} variant="sheet" action="unlock" onLock={() => {}} onUnlock={onUnlock} />);
    for (const d of ["9", "9", "9", "9"]) fireEvent.click(screen.getByRole("button", { name: d }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Enter code" })); });
    expect(screen.getByText("Wrong code. Try again.")).toBeTruthy();
    for (const d of ["1", "2", "3", "4"]) fireEvent.click(screen.getByRole("button", { name: d }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Enter code" })); });
    expect(onUnlock).toHaveBeenLastCalledWith("1234");
    expect(screen.queryByRole("button", { name: "Enter code" })).toBeNull();
  });

  it("offers Open door in the sheet only where the lock can, behind the same confirmation", () => {
    const { unmount } = render(<LockCard entity={locked} variant="sheet" onLock={() => {}} onUnlock={() => {}} onOpenDoor={() => {}} />);
    expect(screen.getAllByText(/Locked/)).toHaveLength(1);
    expect(screen.queryByText("No code")).toBeNull();
    expect(screen.getByRole("button", { name: "Unlock…" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Open door/ }));
    expect(screen.queryByRole("button", { name: /Unlock/ })).toBeNull();
    expect(screen.getByText(`Open ${locked.name}?`), "the question names the lock, as every other one does").toBeTruthy();
    unmount();
    render(<LockCard entity={{ ...locked, supportsOpen: false }} variant="sheet" onLock={() => {}} onUnlock={() => {}} onOpenDoor={() => {}} />);
    expect(screen.queryByRole("button", { name: /Open door/ })).toBeNull();
  });

  it("has nothing to press where it is view only, on the card or in the sheet, and says who locked it", () => {
    for (const variant of ["card", "sheet"] as const) {
      const { container, unmount } = render(<LockCard entity={locked} variant={variant} readOnly onLock={() => {}} onUnlock={() => {}} onOpenDoor={() => {}} />);
      expect(screen.queryAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(variant === "sheet" ? ["Close Front door"] : []);
      if (variant === "card") expect(container.querySelector(".lk-st")?.textContent).toBe("Locked by Keypad");
      unmount();
    }
  });

  it("shuts its padlock only while locked, locking or unavailable", () => {
    const shackle = (state: LockEntity["state"]) => {
      const { container, unmount } = render(<LockCard entity={{ ...locked, state }} onLock={() => {}} onUnlock={() => {}} />);
      const drawn = container.querySelector(".hd-orb path")?.getAttribute("d");
      unmount();
      return drawn;
    };
    const states: LockEntity["state"][] = ["locked", "locking", "unavailable", "unlocked", "unlocking", "jammed", "open", "opening"];
    expect(states.filter((state) => shackle(state) === shackle("locked"))).toEqual(["locked", "locking", "unavailable"]);
  });

  it("says a low battery beside the state in the sheet, and its level on a featured card", () => {
    const low = { ...locked, battery: 12 };
    expect(render(<LockCard entity={low} variant="sheet" onLock={() => {}} onUnlock={() => {}} />).container.querySelector(".hd-area")?.textContent).toBe("Battery 12% · Locked");
    const level = (battery: number) => render(<LockCard entity={{ ...locked, battery }} footprint="featured" onLock={() => {}} onUnlock={() => {}} />).container.querySelector(".lk-last")?.textContent;
    expect([level(64), level(12)]).toEqual(["Battery64%", "Battery12% · replace soon"]);
  });

  it("marks a jam on the status line, saying what it means, and offers to lock again", () => {
    const onLock = vi.fn();
    const { container } = render(<LockCard entity={{ ...locked, state: "jammed" }} onLock={onLock} onUnlock={() => {}} />);
    expect(screen.getByRole("img", { name: /Warning: Front door: jammed/ })).toBeTruthy();
    expect(container.querySelector(".hd-area .hd-warn")?.textContent).toBe("Jammed · may not be locked");
    fireEvent.click(screen.getByRole("button", { name: /Lock again/ }));
    expect(onLock).toHaveBeenCalledTimes(1);
  });

  it("presses nothing while it turns, and says Unavailable while unavailable", () => {
    const onLock = vi.fn();
    const { rerender } = render(<LockCard entity={{ ...unlocked, state: "locking" }} onLock={onLock} onUnlock={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Front door: Locking…" }));
    expect(onLock).not.toHaveBeenCalled();
    rerender(<LockCard entity={{ ...locked, state: "unavailable", lastSeen: "08:20" }} onLock={onLock} onUnlock={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Front door: Unavailable" }));
    expect(onLock).not.toHaveBeenCalled();
    expect(screen.getByText("Last seen 08:20")).toBeTruthy();
  });

  it("keeps one state cue in the compact row", () => {
    const { container } = render(<LockCard entity={unlocked} footprint="compact" onLock={() => {}} onUnlock={() => {}} />);
    expect(container.querySelector(".hd-sub")?.textContent).toBe("Unlocked");
  });
});
