import type { HaActionError, HassEntity } from "../index";

export interface ActionMessage { title: string; detail: string }

// Use only the service identifier. Provider text and service data may contain private values.
function commandName(service?: string): string {
  if (!service || !/^[a-z][a-z0-9_]*$/.test(service)) return "Command";
  switch (service) {
    case "toggle": return "Toggle power";
    case "set_hvac_mode": return "Set climate mode";
    case "set_percentage": return "Set fan speed";
    case "volume_set": return "Set volume";
    case "media_play": return "Play";
    case "media_pause": return "Pause";
    case "media_stop": return "Stop";
    default: return service[0].toUpperCase() + service.slice(1).replaceAll("_", " ");
  }
}

/**
 * What to tell a person about the latest rejected action, in either UI's recovery row: who didn't respond and
 * what to do. Null when there is nothing to show, or when a wrong alarm code already has its recovery in the
 * open keypad.
 */
export function actionMessage(error: HaActionError | undefined, entity: HassEntity | undefined, canRetry: boolean): ActionMessage | null {
  if (!error || error.translationKey === "invalid_code") return null;

  const rawName = error.entityId?.split(".", 2)[1]?.replaceAll("_", " ") ?? "device";
  const fallbackName = rawName.charAt(0).toUpperCase() + rawName.slice(1);
  const name = typeof entity?.attributes.friendly_name === "string" ? entity.attributes.friendly_name : fallbackName;

  if (error.code === "not_connected") return { title: "Home Assistant is not connected", detail: "The command was not sent. Wait for the connection to return." };
  if (error.code === "transport_unknown") return { title: `${name} may not have changed`, detail: "Check its current state before sending another command." };
  if (error.code === "unsupported" || error.code === "invalid_input") return { title: `${name} can’t do that`, detail: "Open the device in Home Assistant for details." };
  const command = commandName(error.service);
  const failure = error.retryCount ? `${command} failed on retry ${error.retryCount}.` : `${command} failed.`;
  const next = canRetry && !error.retryCount ? "Retry or check Home Assistant." : "Check Home Assistant.";
  return { title: `${name} didn’t respond`, detail: `${failure} ${next}` };
}
