import type { Severity } from "../severity";
import type { OwletAlert } from "./types";

/** Most urgent first: the order alerts lead the card in. */
export const ALERT_ORDER: OwletAlert[] = [
  "critical_oxygen", "low_oxygen", "low_heart_rate", "high_heart_rate", "high_oxygen",
  "sock_disconnected", "sock_off", "lost_power", "critical_battery", "low_battery",
];

/** Alerts about the baby, not the device: the alarm going off. */
export const VITAL_ALERTS = new Set<OwletAlert>(["critical_oxygen", "low_oxygen", "high_oxygen", "low_heart_rate", "high_heart_rate"]);

/** Problems that stop the monitoring: the sock off or out of reach, the base without power, a battery about to die. */
export const URGENT_PROBLEMS = new Set<OwletAlert>(["sock_off", "sock_disconnected", "lost_power", "critical_battery"]);

/** The active alerts, most urgent first, split into the alarm (vitals) and device problems. */
export function rankAlerts(alerts: readonly OwletAlert[] = []) {
  const active = ALERT_ORDER.filter((a) => alerts.includes(a));
  return { vitals: active.filter((a) => VITAL_ALERTS.has(a)), problems: active.filter((a) => !VITAL_ALERTS.has(a)) };
}

/**
 * How much the sock's state may claim (`../severity.ts`): a vitals alert is the alarm going off; a problem that stops
 * the monitoring, or readings that stopped, is urgent; any other problem (a low battery) is advisory.
 */
export function owletSeverity(alerts: readonly OwletAlert[] = [], stale = false): Severity | undefined {
  const { vitals, problems } = rankAlerts(alerts);
  if (vitals.length) return "alarm";
  if (stale || problems.some((p) => URGENT_PROBLEMS.has(p))) return "urgent";
  return problems.length ? "advisory" : undefined;
}
