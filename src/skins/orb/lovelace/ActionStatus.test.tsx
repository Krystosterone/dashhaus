import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HaProvider } from "@dashhaus/core";
import { createHaStore } from "@dashhaus/core";
import type { HassEntities } from "@dashhaus/core";
import { ActionStatus } from "./ActionStatus";

const entities: HassEntities = {
  "light.kitchen": {
    entity_id: "light.kitchen",
    state: "on",
    attributes: { friendly_name: "Kitchen light", supported_color_modes: ["onoff"] },
  },
};

async function failedAction() {
  let fail = true;
  const callService = vi.fn(async () => {
    if (fail) throw new Error("rejected");
    return { ok: true };
  });
  const store = createHaStore({
    subscribeEntities(listener) { queueMicrotask(() => listener(entities)); return () => undefined; },
    callService,
  });
  render(<HaProvider store={store}><button>Light</button><button>Fan</button><ActionStatus /></HaProvider>);
  await waitFor(() => expect(store.getSnapshot().status).toBe("connected"));
  const toggle = () => store.callService("light", "toggle", { entity_id: "light.kitchen" });
  await act(async () => { await toggle().catch(() => undefined); });
  const button = (name: string) => screen.getByRole("button", { name });
  const control = button("Light");
  control.focus();
  return { control, retry: button("Retry"), dismiss: button("Dismiss"), other: button("Fan"), toggle, callService, succeed: () => { fail = false; } };
}

describe("ActionStatus", () => {
  it("names the rejected action and returns keyboard focus after a successful retry", async () => {
    const { control, retry, succeed, callService } = await failedAction();
    expect(screen.getByRole("alert").textContent).toContain("Kitchen light didn’t respond");
    expect(screen.getByRole("alert").querySelector("button")).toBeNull();
    retry.focus();
    succeed();
    fireEvent.click(retry);
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(document.activeElement).toBe(control);
    expect(callService).toHaveBeenCalledTimes(2);
  });

  it("keeps Retry focusable through another rejection and ignores repeat presses", async () => {
    const { retry, callService, control, dismiss } = await failedAction();
    let reject!: () => void;
    callService.mockImplementationOnce(() => new Promise((_, fail) => { reject = () => fail(new Error("rejected")); }));
    retry.focus();
    fireEvent.click(retry);
    expect(retry.hasAttribute("disabled")).toBe(false);
    expect(retry.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(retry);
    expect(callService).toHaveBeenCalledTimes(2);
    await act(async () => { reject(); });
    expect(document.activeElement).toBe(retry);
    expect(retry.hasAttribute("aria-disabled")).toBe(false);
    dismiss.focus();
    fireEvent.click(dismiss);
    expect(document.activeElement).toBe(control);
  });

  it("keeps the original return point while tabbing between the buttons", async () => {
    const { control, retry, dismiss } = await failedAction();
    retry.focus();
    dismiss.focus();
    fireEvent.click(dismiss);
    expect(document.activeElement).toBe(control);
  });

  it("does not scroll back to an old control when the user switches to a pointer", async () => {
    const { control, dismiss } = await failedAction();
    dismiss.focus();
    fireEvent.pointerDown(dismiss);
    fireEvent.click(dismiss);
    expect(document.activeElement).not.toBe(control);
  });

  it("does not take focus from a later action after the user leaves the error", async () => {
    const { retry, other, toggle, succeed } = await failedAction();
    retry.focus();
    retry.blur();
    other.focus();
    succeed();
    await act(async () => { await toggle(); });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement).toBe(other);
  });
});
