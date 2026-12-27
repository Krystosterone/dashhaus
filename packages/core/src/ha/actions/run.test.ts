import { describe, expect, it, vi } from "vitest";
import { serviceRunner } from "./run";
import { HaActionError } from "../types";

const entity = { entityId: "fan.bedroom", state: "on" };

describe("serviceRunner", () => {
  it("calls the service on the domain with the entity id", async () => {
    const callService = vi.fn(async () => undefined);
    serviceRunner({ callService }, "fan", entity).run("set_percentage", { percentage: 40 });
    await Promise.resolve();
    expect(callService).toHaveBeenCalledWith("fan", "set_percentage", { entity_id: "fan.bedroom", percentage: 40 });
  });

  it("answers a run once Home Assistant has, and never rejects", async () => {
    const taken = serviceRunner({ callService: vi.fn(async () => undefined) }, "fan", entity);
    const refused = serviceRunner({ callService: vi.fn(async () => { throw new Error("offline"); }) }, "fan", entity);
    await expect(taken.run("turn_on")).resolves.toBe("done");
    await expect(refused.run("turn_on")).resolves.toBe("failed");
  });

  it("replaces a raw rejection with a sanitized service_failed error", async () => {
    const onError = vi.fn();
    const callService = vi.fn(async () => { throw new Error("secret provider message"); });
    serviceRunner({ callService }, "fan", entity, onError).run("toggle");
    await vi.waitFor(() => expect(onError).toHaveBeenCalled());
    const error = onError.mock.calls[0][0] as HaActionError;
    expect(error).toMatchObject({ code: "service_failed", domain: "fan", service: "toggle", entityId: "fan.bedroom" });
    expect(error.message).not.toContain("secret");
  });

  it("keeps a raw rejection's translation key and code, and nothing else of it", async () => {
    const callService = vi.fn(async () => { throw { code: "service_validation_error", message: "Invalid code 9999", translation_key: "invalid_code", translation_placeholders: { code: "9999" } }; });
    const error = await serviceRunner({ callService }, "alarm_control_panel", entity).attempt("alarm_disarm", { code: "9999" });
    expect(error).toMatchObject({ code: "service_failed", translationKey: "invalid_code", providerCode: "service_validation_error" });
    expect(JSON.stringify(error) + error!.message).not.toContain("9999");
  });

  it("passes an HaActionError rejection through", async () => {
    const onError = vi.fn();
    const failure = new HaActionError("not_connected", "Not connected");
    serviceRunner({ callService: vi.fn(async () => { throw failure; }) }, "fan", entity, onError).run("toggle");
    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(failure));
  });

  it("reports unsupported and invalid input without calling the service", () => {
    const onError = vi.fn();
    const callService = vi.fn(async () => undefined);
    const runner = serviceRunner({ callService }, "fan", entity, onError);
    runner.unsupported("no oscillation");
    runner.invalidInput("speed must be finite");
    expect(callService).not.toHaveBeenCalled();
    expect(onError.mock.calls.map(([e]) => e.code)).toEqual(["unsupported", "invalid_input"]);
  });

  it("is actionable unless the entity is unavailable", () => {
    const onError = vi.fn();
    const caller = { callService: vi.fn(async () => undefined) };
    expect(serviceRunner(caller, "fan", entity, onError).actionable()).toBe(true);
    expect(serviceRunner(caller, "fan", { ...entity, state: "unavailable" }, onError).actionable()).toBe(false);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "unsupported", entityId: "fan.bedroom" }));
  });

  it("attempts a service and answers with the sanitized error, never rejecting or reporting it itself", async () => {
    const onError = vi.fn();
    const ok = serviceRunner({ callService: vi.fn(async () => undefined) }, "fan", entity, onError);
    await expect(ok.attempt("turn_on")).resolves.toBeUndefined();
    const failing = serviceRunner({ callService: vi.fn(async () => { throw new Error("raw provider detail"); }) }, "fan", entity, onError);
    const error = await failing.attempt("turn_on");
    expect(error).toMatchObject({ code: "service_failed", domain: "fan", service: "turn_on", entityId: "fan.bedroom" });
    expect(error?.message).not.toContain("raw provider detail");
    expect(onError).not.toHaveBeenCalled();
    failing.report(error!);
    expect(onError).toHaveBeenCalledWith(error);
  });
});
