import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LockModule } from "./LockModule";
import { LOCK_SEEDS, LOCK_WORST_CASE } from "@dashhaus/core/seeds/lock";
import { ACTION_FAILED } from "@dashhaus/core/entities/guard";
import { LOCK_WAITING } from "@dashhaus/core/entities/lock/words";
import { SETTLE_MS } from "@dashhaus/core/hooks";
import type { LockEntity } from "@dashhaus/core/entities/lock/types";

const draw = (entity: LockEntity, props: Partial<Parameters<typeof LockModule>[0]> = {}) => {
  const handlers = { onLock: vi.fn(async () => "done" as const), onUnlock: vi.fn(async () => "done" as const), onOpenDoor: vi.fn(async () => "done" as const) };
  const view = render(<LockModule entity={entity} {...handlers} {...props} />);
  return { ...view, ...handlers, keys: () => [...view.container.querySelectorAll<HTMLButtonElement>(".fd-module .fd-key")] };
};

afterEach(() => { vi.useRealTimers(); });

describe("LockModule", () => {
  it("prints the last contact once in Details and once on the closed module", () => {
    const { container } = draw(LOCK_SEEDS.unavailable.entity, { defaultOpen: true });
    for (const surface of [container.querySelector(".fd-module")!, screen.getByRole("dialog")]) {
      expect(surface.textContent?.match(/Last seen/g)).toHaveLength(1);
    }
  });

  it("locks an unlocked lock on a press, its key saying Lock and its LED dark", () => {
    const { keys, onLock, container } = draw(LOCK_SEEDS.unlocked.entity);
    const [key] = keys();
    expect(key.getAttribute("aria-label")).toBe("Lock Back door");
    expect(key.querySelector(".fd-led")?.getAttribute("data-lit")).toBe("false");
    fireEvent.click(key);
    expect(onLock).toHaveBeenCalledTimes(1);
    expect(container.querySelector(".fd-read-fig")?.textContent).toContain("OPEN");
  });

  it("never unlocks on a press: the panel opens on the question, Cancel focused, Unlock waiting a moment, and stands when it fails", async () => {
    vi.useFakeTimers();
    let answer!: (outcome: "failed" | "done") => void;
    const onUnlock = vi.fn(() => new Promise<"failed" | "done">((resolve) => { answer = resolve; }));
    const { keys } = draw(LOCK_SEEDS.locked.entity, { onUnlock });
    const [key] = keys();
    expect(key.querySelector(".fd-led")?.getAttribute("data-lit")).toBe("true");
    fireEvent.click(key);
    expect(onUnlock).not.toHaveBeenCalled();
    expect(screen.getByText("Unlock Front door?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Unlock, Front door", hidden: true }));
    expect(onUnlock).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(SETTLE_MS); });
    fireEvent.click(screen.getByRole("button", { name: "Unlock, Front door", hidden: true }));
    expect(onUnlock).toHaveBeenCalledTimes(1);
    expect(screen.getByText(LOCK_WAITING)).toBeTruthy();
    await act(async () => { answer("failed"); });
    expect(screen.getByText("Unlock Front door?")).toBeTruthy();
    expect(screen.getByRole("dialog", { hidden: true }).textContent).toContain(ACTION_FAILED);
  });

  it("takes the code on its keypad when the lock asks for one", async () => {
    const onUnlock = vi.fn(async (code?: string) => (code === "1234" ? "done" as const : "wrong_code" as const));
    draw(LOCK_SEEDS.code.entity, { onUnlock, defaultAction: "unlock" });
    for (const d of ["1", "2", "3", "4"]) fireEvent.click(screen.getByRole("button", { name: d, hidden: true }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Enter code", hidden: true })); });
    expect(onUnlock).toHaveBeenCalledWith("1234");
  });

  it("locks a lock that wants a code from its key: the panel opens on the keypad", async () => {
    const onLock = vi.fn(async (code?: string) => (code === "1234" ? "done" as const : "wrong_code" as const));
    const { keys } = draw({ ...LOCK_SEEDS.code.entity, state: "unlocked" }, { onLock });
    fireEvent.click(keys()[0]);
    expect(onLock).not.toHaveBeenCalled();
    for (const d of ["1", "2", "3", "4"]) fireEvent.click(screen.getByRole("button", { name: d, hidden: true }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Enter code", hidden: true })); });
    expect(onLock).toHaveBeenCalledWith("1234");
  });

  it("offers Open door in the panel only where the lock can", () => {
    const { unmount } = draw(LOCK_SEEDS.locked.entity, { defaultOpen: true });
    expect(screen.getByRole("button", { name: "Open door, Front door: asks first", hidden: true })).toBeTruthy();
    unmount();
    draw({ ...LOCK_SEEDS.locked.entity, supportsOpen: false }, { defaultOpen: true });
    expect(screen.queryByRole("button", { name: /Open door/, hidden: true })).toBeNull();
  });

  it("shuts its key's padlock only while locked, locking or unavailable, and lights the screen's only while locked", () => {
    const look = (state: LockEntity["state"]) => {
      const { container, unmount } = draw({ ...LOCK_SEEDS.locked.entity, state });
      const drawn = { shackle: container.querySelector(".fd-module .fd-key svg path")?.getAttribute("d"), lit: container.querySelector(".fd-module .fd-pict")?.getAttribute("data-lit") };
      unmount();
      return drawn;
    };
    const states: LockEntity["state"][] = ["locked", "locking", "unavailable", "unlocked", "unlocking", "jammed", "open", "opening"];
    expect(states.filter((state) => look(state).shackle === look("locked").shackle)).toEqual(["locked", "locking", "unavailable"]);
    expect(states.filter((state) => look(state).lit === "true")).toEqual(["locked"]);
  });

  it("is urgent while jammed, says what it means, and its key locks again", () => {
    const { container, keys, onLock } = draw(LOCK_SEEDS.jammed.entity);
    expect(container.querySelector(".fd-warn[data-block]")?.textContent).toContain("Jammed");
    expect(container.querySelector(".fd-module .fd-meta")?.textContent).toContain("May not be locked");
    // Its name holds what the key prints, whole, for voice control.
    expect(keys()[0].getAttribute("aria-label")).toBe("Lock again, Garage side door");
    fireEvent.click(keys()[0]);
    expect(onLock).toHaveBeenCalledTimes(1);
  });

  it("offers nothing to press where it is view only: its key says the state, its LED that it's locked", () => {
    const { keys } = draw(LOCK_SEEDS.locked.entity, { readOnly: true });
    expect(keys()[0].getAttribute("aria-label")).toBe("Front door, locked");
    expect(keys()[0].getAttribute("aria-disabled")).toBe("true");
    expect(keys()[0].querySelector(".fd-led")?.getAttribute("data-lit")).toBe("true");
  });

  it("keeps the keyboard in the panel: on the close key once a question or keypad goes, on Enter while it checks", async () => {
    const close = (name: string) => screen.getByRole("button", { name: `Close ${name} details`, hidden: true });
    const { unmount } = draw(LOCK_SEEDS.locked.entity, { defaultAction: "unlock" });
    const cancel = screen.getByRole("button", { name: "Cancel", hidden: true });
    expect(document.activeElement).toBe(cancel);
    fireEvent.click(cancel);
    expect(document.activeElement).toBe(close("Front door"));
    unmount();

    let answer!: (outcome: "wrong_code") => void;
    draw(LOCK_SEEDS.code.entity, { defaultAction: "unlock", onUnlock: () => new Promise((resolve) => { answer = resolve; }) });
    fireEvent.click(screen.getByRole("button", { name: "1", hidden: true }));
    const enter = screen.getByRole<HTMLButtonElement>("button", { name: "Enter code", hidden: true });
    enter.focus();
    fireEvent.click(enter);
    expect([enter.disabled, enter.getAttribute("aria-disabled")]).toEqual([false, "true"]);
    await act(async () => { answer("wrong_code"); });
    expect(document.activeElement).toBe(enter);
  });

  it("prints a low battery on the plate in place of the area", () => {
    const { container } = draw(LOCK_SEEDS.code.entity);
    expect(container.querySelector(".fd-module .fd-area")?.textContent).toContain("Battery 12%");
  });

  it("blanks the screen while unavailable and lays its key flat, still focusable", () => {
    const { container, keys, onLock } = draw(LOCK_SEEDS.unavailable.entity, { defaultOpen: true });
    expect(screen.getByRole("dialog", { hidden: true }).textContent).not.toContain("Locking takes one press");
    expect(container.querySelector(".fd-digits")?.getAttribute("data-pad")).toBe("----");
    const [key] = keys();
    expect(key.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(key);
    expect(onLock).not.toHaveBeenCalled();
  });

  it("keeps its height's anatomy with the worst-case data", () => {
    for (const seed of LOCK_WORST_CASE) {
      const { container, unmount } = draw(seed.entity, { footprint: "compact" });
      expect(container.querySelector(".fd-module")?.getAttribute("data-footprint")).toBe("compact");
      unmount();
    }
  });
});
