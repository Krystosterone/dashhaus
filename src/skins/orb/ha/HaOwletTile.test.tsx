import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SETTLE_MS } from "@dashhaus/core/hooks";
import { HaOwletTile } from "./HaOwletTile";
import type { HassEntities, HassEntity } from "@dashhaus/core";
import { renderConnected } from "@dashhaus/core/testing";

const sensor = (entity_id: string, state: string, friendly_name: string): HassEntity => ({
  entity_id,
  state,
  attributes: { friendly_name },
  last_changed: new Date().toISOString(),
  last_updated: new Date().toISOString(),
});

const BASE = "sensor.owlet_sock_ac0";
const raw: HassEntities = {
  [`${BASE}_sleep_state`]: sensor(`${BASE}_sleep_state`, "light_sleep", "Owlet Sock AC0 Sleep state"),
  [`${BASE}_heart_rate`]: sensor(`${BASE}_heart_rate`, "133", "Owlet Sock AC0 Heart rate"),
  [`${BASE}_o2_saturation`]: sensor(`${BASE}_o2_saturation`, "97", "Owlet Sock AC0 O2 saturation"),
  "sensor.nursery_bpm": sensor("sensor.nursery_bpm", "140", "Nursery bpm"),
  "binary_sensor.owlet_sock_ac0_low_oxygen_alert": sensor("binary_sensor.owlet_sock_ac0_low_oxygen_alert", "off", "Owlet Sock AC0 Low oxygen alert"),
  "binary_sensor.owlet_sock_ac0_sock_off": sensor("binary_sensor.owlet_sock_ac0_sock_off", "off", "Owlet Sock AC0 Sock off"),
  "binary_sensor.nursery_panic": sensor("binary_sensor.nursery_panic", "on", "Nursery panic"),
};


describe("HaOwletTile", () => {
  it("composes the sleep state with the integration's heart rate and oxygen sensors", async () => {
    renderConnected(<HaOwletTile entityId={`${BASE}_sleep_state`} name="Nova" />, raw);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Nova" })).toBeTruthy());
    expect(screen.getByRole("button", { name: "Nova: light sleep, live, heart rate 133 beats per minute, oxygen 97 percent. Open details" })).toBeTruthy();
  });

  it("is live with fresh readings, and warns once they are older than the stale window", async () => {
    const { container, unmount } = renderConnected(<HaOwletTile entityId={`${BASE}_sleep_state`} name="Nova" />, raw);
    await waitFor(() => expect(container.querySelector(".ow-heart[data-live]")).not.toBeNull());
    unmount();
    // A negative stale window: even a reading from this instant counts as old.
    const stale = renderConnected(<HaOwletTile entityId={`${BASE}_sleep_state`} name="Nova" staleAfterMinutes={-1} />, raw);
    await waitFor(() => expect(stale.container.querySelector("article")?.getAttribute("data-level")).toBe("urgent"));
  });

  it("sounds the integration's alerts beside the sleep sensor", async () => {
    const on = { ...raw["binary_sensor.owlet_sock_ac0_low_oxygen_alert"], state: "on" };
    renderConnected(<HaOwletTile entityId={`${BASE}_sleep_state`} name="Nova" />, { ...raw, [on.entity_id]: on });
    await waitFor(() => expect(screen.getByRole("alert").querySelector(".hd-sr")?.textContent).toContain("Low oxygen, 97 percent"));
  });

  it("asks before turning off during an alert, guards double taps and lets the user cancel", async () => {
    const base = "switch.owlet_sock_ac0_base_station_on";
    const alert = "binary_sensor.owlet_sock_ac0_low_oxygen_alert";
    const fake = renderConnected(<HaOwletTile entityId={`${BASE}_sleep_state`} defaultOpen loadHistory={false} />, {
      ...raw,
      [base]: sensor(base, "on", "Base station"),
      [alert]: { ...raw[alert], state: "on" },
    });
    await screen.findByRole("button", { name: /Base station: On/ });
    vi.useFakeTimers();
    try {
      const ask = () => fireEvent.click(screen.getByRole("button", { name: "Base station: On · Turn off…" }));
      const confirm = () => fireEvent.click(screen.getByRole("button", { name: "Turn off" }));
      ask();
      expect(screen.getByText(/stop sounding alarms/)).toBeTruthy();
      confirm();
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(fake.callService).not.toHaveBeenCalled();
      expect(document.activeElement?.getAttribute("aria-label")).toBe("Base station: On · Turn off…");
      ask();
      vi.advanceTimersByTime(SETTLE_MS);
      await act(async () => { confirm(); });
      expect(fake.calls).toEqual([{ domain: "switch", service: "turn_off", data: { entity_id: base } }]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses an explicit alert sensor, and stays silent while every alert is off", async () => {
    const view = renderConnected(<HaOwletTile entityId={`${BASE}_sleep_state`} name="Nova" />, raw);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Nova" })).toBeTruthy());
    expect(screen.queryByRole("alert")).toBeNull();
    view.unmount();
    renderConnected(<HaOwletTile entityId={`${BASE}_sleep_state`} name="Nova" alertEntityIds={{ high_heart_rate: "binary_sensor.nursery_panic" }} />, raw);
    // spec/cards.md → a warning's words fit a row: 13 characters at most.
    await waitFor(() => expect(screen.getByRole("alert").querySelector(".hd-sr")?.textContent).toContain("High heart rate, 133 beats per minute"));
  });

  it("says Charging from the charging sensor", async () => {
    const charging = { [`binary_sensor.owlet_sock_ac0_charging`]: sensor("binary_sensor.owlet_sock_ac0_charging", "on", "Charging") };
    const offline = Object.fromEntries([`${BASE}_sleep_state`, `${BASE}_heart_rate`, `${BASE}_o2_saturation`].map((id) => [id, { ...raw[id], state: "unavailable" }]));
    renderConnected(<HaOwletTile entityId={`${BASE}_sleep_state`} name="Nova" />, { ...raw, ...offline, ...charging });
    await waitFor(() => expect(screen.getAllByText("Charging").length).toBeGreaterThan(0));
    expect(screen.queryByText("Unavailable")).toBeNull();
  });

  it("names the sock after its device by default", async () => {
    renderConnected(<HaOwletTile entityId={`${BASE}_sleep_state`} />, raw);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Owlet Sock AC0" })).toBeTruthy());
  });

  it("uses explicit companion ids over the derived ones", async () => {
    renderConnected(<HaOwletTile entityId={`${BASE}_sleep_state`} name="Nova" heartRateEntityId="sensor.nursery_bpm" />, raw);
    await waitFor(() => expect(screen.getByRole("button", { name: /heart rate 140 beats per minute, oxygen 97 percent/ })).toBeTruthy());
  });

  it("shows a missing sock as unavailable", async () => {
    renderConnected(<HaOwletTile entityId="sensor.owlet_sock_gone_sleep_state" name="Nova" />, raw);
    await waitFor(() => expect(screen.getAllByText("Unavailable").length).toBeGreaterThan(0));
  });
});
