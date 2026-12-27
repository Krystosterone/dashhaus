import type { DesignPattern } from "./geometry.js";
export function cardId(skin: string, name: string): string;
export function decisions<T extends DesignPattern & {consumers: string[]}>(patterns: T[], group: string): T[];
export function patternFor<T extends DesignPattern>(patterns: T[], skin: string, name: string): T;
export function canvasStories(cards: Map<string,{id:string}[]>, saved: string[]): string[];
type Task<T> = {run:string; role:string; task:string; stories:T[]; report:string; responses:unknown[]};
export function reviewTasks<T>(stories:T[], run:string): Task<T>[];
export function reconcile<T extends {url:string}>(report:{tasks:Task<T>[]; results:T[]}, replies:Task<T>[]): {examples:number; findings:unknown[]; skipped:unknown[]};
