import { HaActionError } from "../types";
import type { ActionOutcome, HaActionOptions, HaStore } from "../types";
import { providerDetails } from "../util";

export type ServiceCaller = Pick<HaStore, "callService">;

/**
 * What every action module needs for one entity: run a service on its domain, and report an action
 * that Home Assistant rejected or that never reached it. Rejections keep a provider `HaActionError`
 * and replace anything else with a sanitized one keeping only its string scalars (`providerDetails`: its
 * `translation_key` and `code`), so no raw provider error escapes and a wrong code still reads as one.
 */
export function serviceRunner(caller: ServiceCaller, domain: string, entity: { entityId: string; state: string }, onError?: (error: HaActionError) => void) {
  const { entityId } = entity;
  const unsupported = (message: string) => onError?.(new HaActionError("unsupported", message, { domain, entityId }));
  const sanitized = (service: string, cause: unknown) => (
    cause instanceof HaActionError
      ? cause
      : new HaActionError("service_failed", `Home Assistant rejected ${domain}.${service}`, { domain, service, entityId, ...providerDetails(cause) })
  );
  return {
    /** Run a service, report its error, and answer once Home Assistant has. Never rejects. */
    async run(service: string, data: Record<string, unknown> = {}): Promise<ActionOutcome> {
      try {
        await caller.callService(domain, service, { entity_id: entityId, ...data });
        return "done";
      } catch (cause) {
        onError?.(sanitized(service, cause));
        return "failed";
      }
    },
    /**
     * Run a service and answer when Home Assistant has: nothing once it took it, else the sanitized error. Never
     * rejects, and reports nothing itself, so the caller decides which answers are errors (a wrong code isn't). An
     * action that asks first passes `{ retry: false }`.
     */
    async attempt(service: string, data: Record<string, unknown> = {}, options?: HaActionOptions): Promise<HaActionError | undefined> {
      try {
        const target = { entity_id: entityId, ...data };
        await (options ? caller.callService(domain, service, target, options) : caller.callService(domain, service, target));
        return undefined;
      } catch (cause) {
        return sanitized(service, cause);
      }
    },
    /** Report an error `attempt` answered. */
    report: (error: HaActionError) => onError?.(error),
    unsupported,
    invalidInput: (message: string) => onError?.(new HaActionError("invalid_input", message, { domain, entityId })),
    /**
     * False, reported as unsupported, while the entity is unavailable: Home Assistant's own `unavailable`, or a missing
     * entity. A model that keeps `unknown` apart (a cover or a light on an assumed state) still acts while unknown.
     */
    actionable() {
      if (entity.state !== "unavailable") return true;
      unsupported(`${entityId} is unavailable`);
      return false;
    },
  };
}
