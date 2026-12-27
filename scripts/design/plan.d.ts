import type { DesignPattern } from "../../design/geometry.js";

export function plan(
  entries: Record<string,{id:string; type:string}>,
  patterns: (DesignPattern & {consumers:string[]; examples:string[]})[],
  references: {story:string; theme:string}[],
  command: string,
  targets: string[],
  flags: Record<string,string | boolean>,
  impacts?: import("./impact.js").Impact[],
): {story:string; theme:string; width?:number; size?:string}[];
