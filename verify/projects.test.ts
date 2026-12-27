/**
 * Every public package owns its typecheck and its Vitest project. A package dropped from either list would still let
 * `npm run check` pass while its tests stopped running, so the root config, the package tsconfigs and the typecheck
 * script are pinned here.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { projects } from "../config/vitest.projects";

const root = process.cwd();
const read = (path: string) => JSON.parse(readFileSync(join(root, path), "utf8"));
const packages = ["core", "deploy", "fake-home-assistant"];

/** A Vitest project as the root config writes it. */
type Project = { test?: { name?: string; include?: string[]; exclude?: string[]; environment?: string; testTimeout?: number } };

const project = (name: string) => (projects as Project[]).find((entry) => entry.test?.name === name)?.test;

describe("workspace projects", () => {
  it("gives every package that owns a program its own tsconfig, rooted at the shared base", () => {
    expect(read("tsconfig.json").extends).toBe("./config/tsconfig.base.json");
    expect(read("tsconfig.json").include).not.toContain("packages/*/src");
    for (const name of packages) {
      const tsconfig = read(`packages/${name}/tsconfig.json`);
      expect(tsconfig.extends, `${name} extends the shared base`).toBe("../../config/tsconfig.base.json");
      expect(tsconfig.include, `${name} owns its src`).toEqual(["src"]);
      const build = `packages/${name}/tsconfig.build.json`;
      if (existsSync(join(root, build))) expect(read(build).extends, `${name} builds from its package config`).toBe("./tsconfig.json");
    }
  });

  it("runs one Vitest project per package beside the root app", () => {
    expect(Object.fromEntries(projects.map((entry) => [entry.test?.name, entry.test?.environment]))).toEqual({
      root: "jsdom",
      checks: "node",
      generators: "node",
      core: "jsdom",
      deploy: "node",
      "fake-home-assistant": "node",
    });
    expect(project("core")?.include, "core's tests are in its project").toEqual(["packages/core/src/**/*.test.{ts,tsx}"]);
    expect(project("deploy")?.include, "deploy's tests are in its project").toEqual(["packages/deploy/src/**/*.test.ts"]);
    expect(project("fake-home-assistant")?.include, "the fake Home Assistant's tests run in Node").toEqual(["packages/fake-home-assistant/src/**/*.test.ts"]);
    expect(project("root")?.include, "the root project holds the skins, the checks that need a DOM and the docs' example tests").toEqual([
      "src/**/*.test.{ts,tsx}",
      "verify/tokens.test.ts",
      "verify/guarded-actions.test.tsx",
      "verify/card-figures.test.tsx",
      "verify/generated-skins.test.tsx",
      "verify/every-card.test.tsx",
      "verify/connected-controls.test.tsx",
      "docs/examples/**/*.test.{ts,tsx}",
    ]);
    expect(project("checks")?.include, "the other repo checks read the repo, no DOM").toEqual(["verify/**/*.test.{ts,tsx}"]);
    expect((projects as Project[]).find((entry) => entry.test?.name === "checks")?.test?.exclude, "the checks that need a DOM run with the app, once")
      .toEqual(project("root")?.include?.filter((path) => path.startsWith("verify/")));
    expect(project("generators")?.include, "the generators are Node-only, in their own project").toEqual(["scripts/*/*.test.ts"]);
    // jsdom loads once per worker, not once per file; the generators spawn the repo's tools and keep plain forks.
    expect(Object.fromEntries((projects as { test: { name: string; pool?: string } }[]).map(({ test }) => [test.name, test.pool]))).toEqual({
      root: "vmForks",
      checks: "vmForks",
      generators: "forks",
      core: "vmForks",
      deploy: "vmForks",
      "fake-home-assistant": "vmForks",
    });
    // A hosted runner ran this suite 4.7× slower than a sibling run of the same tree (55.6s → 259.9s) and timed out
    // the slowest files at Vitest's 5s default; every project allows 20s, the checks that pack the workspace more.
    expect(projects.filter((entry) => entry.test?.testTimeout !== 20_000).map((entry) => entry.test?.name), "every project allows a slow runner 20s").toEqual([]);
  });

  it("runs every generator suite in exactly one CI shard", () => {
    const suites = readdirSync(join(root, "scripts"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .flatMap((dir) => readdirSync(join(root, "scripts", dir.name)).filter((file) => file.endsWith(".test.ts")).map((file) => `scripts/${dir.name}/${file}`))
      .sort();
    const shards = [...readFileSync(join(root, ".github/workflows/ci.yml"), "utf8").matchAll(/^\s+files: (.+)$/gm)].map(([, files]) => files.trim().split(/\s+/));
    expect(shards.length, "the generators run in shards").toBeGreaterThan(1);
    expect(shards.flat().sort(), "each suite on disk is in one shard, and each shard names a suite on disk").toEqual(suites);
  });

  it("typechecks the root and every package from the one command", () => {
    expect(read("package.json").scripts.typecheck, "npm run typecheck runs the program list").toBe("node scripts/typecheck.js");
    const typecheck = readFileSync(join(root, "scripts/typecheck.js"), "utf8");
    for (const name of packages) expect(typecheck, `${name} is in npm run typecheck`).toContain(`packages/${name}/tsconfig.json`);
    expect(typecheck, "each package program is passed with -p").toContain('"-p"');
    expect(typecheck).toContain("node_modules/.cache/tsc/root.tsbuildinfo");
    expect(typecheck, "the documentation site's code samples are a program of their own").toContain("docs/examples/tsconfig.json");
  });
});
