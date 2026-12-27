/**
 * `npm run check` leaves a slow suite out only when a branch changes nothing that suite tests (scripts/check-tests.js),
 * and CI leaves none out: verify/projects.test.ts holds the generator suites to its shards.
 */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { projects } from "../config/vitest.projects";
import { SLOW, leftOut } from "../scripts/check-tests.js";

const names = (changed?: string[]) => leftOut(changed).map(({ name }) => name);

describe("npm run check", () => {
  it("names suites that exist, and leaves them out of nothing but itself", () => {
    expect(SLOW.flatMap(({ files }) => files).filter((file) => !existsSync(file))).toEqual([]);
    const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
    expect(scripts.check).toBe("npm run typecheck && npm run lint && node scripts/check-tests.js");
    expect(readFileSync(".github/workflows/ci.yml", "utf8")).not.toMatch(/check-tests|npm run check\b/);
  });

  it("can leave them out: a project with an `exclude` of its own ignores the command line's", () => {
    expect(projects.filter(({ test }) => "exclude" in test).map(({ test }) => test.name)).toEqual([]);
  });

  it.each([
    ["a card and its spec", ["src/skins/orb/cards/lock/LockCard.tsx", "spec/cards.md"], ["generators", "packed conformance"]],
    ["a generator's template", ["scripts/new-card/templates/orb/x.tsx"], ["packed conformance"]],
    ["the scaffolder", ["packages/create-dashhaus-skin/src/card.js"], ["packed conformance"]],
    ["the public conformance preset", ["packages/core/src/lovelace/conformance.ts"], ["generators"]],
    ["a dependency", ["package-lock.json"], []],
    ["a package's manifest", ["packages/core/package.json"], []],
    ["the test config", ["config/vitest.projects.ts"], []],
    ["no answer from git", undefined, []],
  ])("after a change to %s, leaves out what it doesn't touch", (_, changed, expected) => {
    expect(names(changed)).toEqual(expected);
  });
});
