import { readFile } from "node:fs/promises";
import { withRules } from "../../design/rules.js";

/** The design patterns with their rules, read from the spec of the skin that owns each. */
export async function loadPatterns() {
  const [patterns, orb, field] = await Promise.all(["design/patterns.json","spec/orb.md","spec/field.md"].map(path => readFile(path,"utf8")));
  return withRules(JSON.parse(patterns),{orb,field});
}
