/**
 * Core and the skins import in one direction. `MAY_IMPORT` names each folder and all it may import, and a folder may
 * name only folders above it, so no two folders can depend on each other. Files can still import each other in a loop
 * inside one folder, so the second check follows every import, types included.
 *
 * Every import is resolved as the typecheck resolves it, so `../..`, a package name and `import()` are all read. The
 * list holds which folder an import reaches. ESLint holds how it is written and a few bans on npm and Node, and
 * verify/boundaries.test.ts holds CSS `@import` between skins.
 */
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { join, posix, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/** What anything a skin draws may take from core: no store, no transport, no Home Assistant. */
const HEADLESS = ["core/entities", "core/primitives", "core/hooks", "core/lovelace/card"];

/**
 * Each folder, or file beside the folders, and what it may import besides itself: `core/` is packages/core/src/, `skin/`
 * is any one skin. An entry covers all that is inside it. A new folder goes below every folder it imports.
 */
const MAY_IMPORT: Record<string, string[]> = {
  "core/perf": [],
  "core/entities": [],
  "core/primitives": [],
  "core/hooks": ["core/entities"],
  "core/ha": ["core/perf", "core/entities", "core/hooks"],
  "core/index": ["core/ha"],
  "core/websocket": ["core/ha"],
  "core/testing": ["core/ha"],
  "core/seeds": ["core/entities", "core/hooks"],
  "core/demo": ["core/entities", "core/ha", "core/seeds"],
  // The frame every card draws on, so what it reaches, every card reaches.
  "core/lovelace/card": ["core/perf", "core/primitives"],
  "core/lovelace": ["core/perf", "core/entities", "core/primitives", "core/hooks", "core/ha", "core/index", "core/websocket"],

  "skin/resource": [],
  "skin/styles": [],
  "skin/shared": [...HEADLESS, "skin/styles"],
  "skin/cards": [...HEADLESS, "skin/shared"],
  "skin/bundles": [...HEADLESS, "skin/shared"],
  "skin/dashboards": [...HEADLESS, "skin/shared"],
  "skin/ha": ["core/entities", "core/index", "core/websocket", "skin/shared", "skin/cards"],
  "skin/index": ["core/index", "core/websocket", "skin/styles", "skin/shared", "skin/cards", "skin/bundles", "skin/dashboards", "skin/ha"],
  "skin/lovelace": [
    "core/perf", "core/entities", "core/index", "core/websocket",
    "core/lovelace/index", "core/lovelace/card", "core/lovelace/skin", "core/lovelace/schema", "core/lovelace/layout",
    "skin/styles", "skin/shared", "skin/cards", "skin/bundles", "skin/dashboards", "skin/ha",
  ],
  "skin/storybook": ["skin/styles", "skin/shared"],
  "skin/stories": [...HEADLESS, "skin/shared", "skin/cards", "skin/bundles", "skin/dashboards"],
};

/** What a folder's tests, stories and demos may import as well. Nothing that ships imports them, so they close no loop. */
const TESTS_MAY_IMPORT: Record<string, string[]> = {
  "core/ha": ["core/index", "core/testing", "core/demo", "core/lovelace"],
  "core/demo": ["core/lovelace"],
  "skin/styles": ["skin/shared"],
  "skin/shared": ["core/seeds", "skin/cards", "skin/dashboards"],
  "skin/cards": ["core/seeds", "skin/stories"],
  "skin/bundles": ["core/seeds", "skin/cards"],
  "skin/dashboards": ["core/seeds", "skin/cards", "skin/bundles"],
  "skin/ha": ["core/seeds", "core/hooks", "core/testing", "core/demo", "core/ha/fixtures"],
  "skin/lovelace": ["core/seeds", "core/testing", "core/demo"],
  "skin/stories": ["core/seeds", ".storybook/blocks"],
};

const root = realpathSync(process.cwd());
const CORE = "packages/core/src";
const SKINS = "src/skins";

/** Tests, stories, and what only they use: a skin's `stories/` and `demo/` folders and core's recorded fixtures. */
const isTest = (file: string) => /\.(test|stories)\.tsx?$|\/fixtures\/|^src\/skins\/[^/]+\/(?:stories|.+\/demo)\//.test(file);

/** A file by the list's names: `packages/core/src/ha/util.ts` is `core/ha/util`, any skin's `index.ts` `skin/index`. */
const named = (file: string) => file
  .replace(/^packages\/core\/src\//, "core/")
  .replace(/^src\/skins\/[^/]+\//, "skin/")
  .replace(/(?:\.(?:test|stories|d))?\.[jt]sx?$/, "");
const within = (name: string, entry: string) => name === entry || name.startsWith(`${entry}/`);
const folderOf = (name: string) => Object.keys(MAY_IMPORT).find((folder) => within(name, folder));
const skinOf = (file: string) => /^src\/skins\/([^/]+)\//.exec(file)?.[1];
const cardOf = (file: string) => /^src\/skins\/[^/]+\/cards\/([^/]+)/.exec(file)?.[1];

/** Every import in a source file, types, re-exports and `import()` included. `undefined` is a glob, or a path worked out at run time. */
function specifiers(file: string, source: string): (string | undefined)[] {
  const found: (string | undefined)[] = [];
  const literal = (node?: ts.Node) => { found.push(node && ts.isStringLiteralLike(node) ? node.text : undefined); };
  const visit = (node: ts.Node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) literal(node.moduleSpecifier);
    else if (ts.isExternalModuleReference(node)) literal(node.expression);
    else if (ts.isImportTypeNode(node)) literal(ts.isLiteralTypeNode(node.argument) ? node.argument.literal : undefined);
    else if (ts.isCallExpression(node)) {
      const { expression: called } = node;
      if (called.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(called) && called.text === "require")) literal(node.arguments[0]);
      else if (ts.isPropertyAccessExpression(called) && ts.isMetaProperty(called.expression) && called.name.text === "glob") literal();
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest));
  return found;
}

const { options } = ts.parseJsonConfigFileContent(ts.readConfigFile(join(root, "config/tsconfig.base.json"), ts.sys.readFile).config, ts.sys, join(root, "config"));
const cache = ts.createModuleResolutionCache(root, (name) => name, options);

/** The workspace file an import names, `"npm"` for a package or a Node builtin, or `undefined` when nothing is there. */
function resolve(specifier: string, file: string): string | undefined {
  const path = specifier.split("?")[0];
  const found = ts.resolveModuleName(path, join(root, file), options, ts.sys, cache).resolvedModule?.resolvedFileName;
  if (found) return found.includes("/node_modules/") ? "npm" : relative(root, found);
  if (!path.startsWith(".")) return path.startsWith("@dashhaus/") ? undefined : "npm";
  // A stylesheet or a picture, which TypeScript doesn't resolve.
  const asset = posix.join(posix.dirname(file), path);
  return existsSync(join(root, asset)) ? asset : undefined;
}

/** What is wrong with one file's imports, and the workspace files it imports. */
function check(file: string, source: string): { problems: string[]; imports: string[] } {
  const problems: string[] = [];
  const imports: string[] = [];
  const folder = folderOf(named(file));
  if (!folder) return { problems: [`${file} is in no folder that MAY_IMPORT names: add its folder there, below every folder it imports`], imports };
  const allowed = [folder, ...MAY_IMPORT[folder], ...(isTest(file) ? TESTS_MAY_IMPORT[folder] ?? [] : [])];
  for (const specifier of specifiers(file, source)) {
    const target = specifier === undefined ? undefined : resolve(specifier, file);
    const problem = (why: string) => problems.push(`${file} → ${specifier ?? "a glob, or a path worked out at run time"}: ${why}`);
    if (!target) problem("this check can't follow it");
    if (!target || target === "npm") continue;
    imports.push(target);
    // A test beside the card folders covers them all.
    const card = isTest(file) && posix.dirname(file).endsWith("/cards") ? undefined : cardOf(file);
    if (skinOf(file) && skinOf(target) && skinOf(file) !== skinOf(target)) problem("a skin never imports another skin");
    else if (!allowed.some((entry) => within(named(target), entry))) problem(`${folder} may not import ${named(target)}`);
    else if (card && cardOf(target) && card !== cardOf(target)) problem("a card never imports another card: what two share goes in shared/");
    else if (!isTest(file) && isTest(target)) problem("what ships never imports a test, a story or a demo");
  }
  return { problems, imports };
}

/** The loops in an import graph, each as the files on it, one at least for every group of files that import each other. */
function loops(graph: Map<string, string[]>): string[] {
  const found: string[] = [];
  const done = new Set<string>();
  const path: string[] = [];
  const visit = (file: string) => {
    if (path.includes(file)) found.push([...path.slice(path.indexOf(file)), file].join(" → "));
    if (path.includes(file) || done.has(file)) return;
    path.push(file);
    graph.get(file)?.forEach(visit);
    path.pop();
    done.add(file);
  };
  [...graph.keys()].forEach(visit);
  return found;
}

const present = [CORE, SKINS].flatMap((dir) => readdirSync(join(root, dir), { recursive: true, encoding: "utf8" })
  .map((file) => posix.join(dir, file))
  .filter((file) => !/\/(?:dist|node_modules)\//.test(file)));
const files = present.filter((file) => /\.[jt]sx?$/.test(file));

describe("core and the skins", () => {
  const checked = new Map(files.map((file) => [file, check(file, readFileSync(join(root, file), "utf8"))]));

  it("import only what their folder may", () => {
    expect([...checked.values()].flatMap(({ problems }) => problems)).toEqual([]);
  });

  it("have no files that import each other in a loop", () => {
    expect(loops(new Map([...checked].map(([file, { imports }]) => [file, imports])))).toEqual([]);
  });
});

describe("the list", () => {
  const folders = Object.keys(MAY_IMPORT);

  it("lets a folder import only folders above it, so it can hold no loop", () => {
    const upward = Object.entries(MAY_IMPORT).flatMap(([folder, entries]) => entries
      .filter((entry) => !folderOf(entry) || folders.indexOf(folderOf(entry)!) >= folders.indexOf(folder))
      .map((entry) => `${folder} → ${entry}`));
    expect(upward).toEqual([]);
  });

  it("names only folders that are there", () => {
    const names = present.map(named);
    expect([...folders, ...Object.keys(TESTS_MAY_IMPORT)].filter((folder) => !names.some((name) => within(name, folder)))).toEqual([]);
  });
});

describe("the import check", () => {
  const LIGHT = "packages/core/src/entities/light/types.ts";
  const CARD = "src/skins/orb/cards/light/LightCard.tsx";
  const planted = (file: string, source: string) => check(file, source).problems;

  it.each([
    ["an entity model into the Home Assistant layer", LIGHT, 'import { x } from "../../ha/util";'],
    ["a type alone", LIGHT, 'import type { X } from "../../ha/types";'],
    ["an inline type", LIGHT, 'type X = import("../../ha/types").HassEntity;'],
    ["a re-export", LIGHT, 'export * from "../../hooks";'],
    ["an import()", LIGHT, 'const x = () => import("../../seeds/light");'],
    ["a hook into a primitive", "packages/core/src/hooks/useNow.ts", 'import { x } from "../primitives/press";'],
    ["a mapper, two folders deep, into a primitive", "packages/core/src/ha/mappers/light.ts", 'import { x } from "../../primitives/press";'],
    ["the Home Assistant layer into the demo", "packages/core/src/ha/util.ts", 'import { x } from "../demo";'],
    ["a seed into the demo", "packages/core/src/seeds/light.ts", 'import { x } from "../demo/house";'],
    ["the card frame into the store", "packages/core/src/lovelace/card.tsx", 'import { x } from "../index";'],
    ["the card frame into a file beside it", "packages/core/src/lovelace/card.tsx", 'import { x } from "./element";'],
    ["core into a skin, by its package name", "packages/core/src/ha/util.ts", 'import { x } from "@dashhaus/orb";'],
    ["a primitive's test into the Home Assistant layer", "packages/core/src/primitives/press.test.tsx", 'import { x } from "../ha/util";'],
    ["a shared part into a card", "src/skins/orb/shared/ui.tsx", 'import { x } from "../cards/light/LightCard";'],
    ["a shared part into a card's stylesheet", "src/skins/orb/shared/ui.tsx", 'import "../cards/light/LightCard.css";'],
    ["a card's second file into its connected container", "src/skins/orb/cards/light/parts.tsx", 'import { x } from "../../ha/HaLightTile";'],
    ["a card into its skin's entry", CARD, 'import { x } from "../..";'],
    ["a card into its own package", CARD, 'import { x } from "@dashhaus/orb";'],
    ["a card into core's store", CARD, 'import { x } from "@dashhaus/core";'],
    ["a card into the conformance preset", CARD, 'import { x } from "@dashhaus/core/lovelace/conformance";'],
    ["a card into another card", CARD, 'import { x } from "../climate/ClimateCard";'],
    ["a card's story into another card", "src/skins/orb/cards/light/Light.stories.tsx", 'import { x } from "../climate/ClimateCard";'],
    ["a card into its own story", CARD, 'import { x } from "./Light.stories";'],
    ["a skin into another skin", CARD, 'import { x } from "../../../field/shared/ui";'],
    ["a skin into a repo script", CARD, 'import { x } from "../../../../../scripts/domains.js";'],
    ["a path worked out at run time", CARD, "const x = (name: string) => import(`./${name}`);"],
    ["a glob", CARD, 'const x = import.meta.glob("../*/*.tsx");'],
    ["a file that isn't there", CARD, 'import { x } from "./Nowhere";'],
    ["a folder the list doesn't name", "packages/core/src/extras/x.ts", "export const x = 1;"],
  ])("catches %s", (_, file, source) => {
    expect(planted(file, source)).toHaveLength(1);
  });

  it.each([
    ["a package and a Node builtin", CARD, 'import { useState } from "react";\nimport "node:fs";'],
    ["core's headless entries and the skin's shared parts", CARD, 'import { x } from "@dashhaus/core/entities/light/types";\nimport { y } from "../../shared/ui";\nimport "./LightCard.css";'],
    ["a card's story on its seeds", "src/skins/orb/cards/light/Light.stories.tsx", 'import { x } from "@dashhaus/core/seeds/light";'],
    ["a skin's style rules on its shared parts", "src/skins/orb/styles/rules.test.ts", 'import { x } from "../shared/ui";'],
    ["a container on core's store and its card", "src/skins/orb/ha/HaLightTile.tsx", 'import { x } from "@dashhaus/core";\nimport { y } from "../cards/light/LightTile";'],
    ["an import that is only a string or a comment", CARD, '// import { x } from "../climate/ClimateCard";\nconst x = \'import { x } from "../climate/ClimateCard"\';'],
  ])("leaves alone %s", (_, file, source) => {
    expect(planted(file, source)).toEqual([]);
  });

  it("finds a loop, however long, and no loop where two files share an import", () => {
    expect(loops(new Map([["a", ["b"]], ["b", ["c"]], ["c", ["a"]]]))).toEqual(["a → b → c → a"]);
    expect(loops(new Map([["a", ["a"]]]))).toEqual(["a → a"]);
    expect(loops(new Map([["a", ["b", "c"]], ["b", ["d"]], ["c", ["d"]]]))).toEqual([]);
  });
});
