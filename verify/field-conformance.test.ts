/**
 * Every field card is built the same way and registered in the same places. `npm run new-card -- <name> --skin field`
 * produces a card that passes all of this; a hand-built one fails here with what is missing. Its stories are held to
 * the shared set in verify/storybook.test.ts.
 *
 * A card's `LIVE` line (FieldDashboard.tsx) must name its `<Ha<Name>Module` within its first two lines, as the check
 * below reads it. A module that needs a dashboard-wide setting reads it from a context there with the context's
 * `Consumer` inline, as the camera's does with `Stills` (`stills`, `quiet`): a hook would need a component of its own,
 * which moves `<HaCameraModule` out of the line's reach. Do the same rather than loosen the check.
 */
import { describe, expect, it } from "vitest";
import { cardFolders, checkCards } from "@dashhaus/core/lovelace/conformance";
import { exists, object, optionalProps, read, reachesHa, sharedCodes, uncomment, undrawnProps } from "./conformance";

const SKIN = "src/skins/field";

/** Classes the shared module system styles or sets; a card may use them as they are. */
const SHARED = new Set([
  ...["module.css", "panel.css"].flatMap((f) => [...uncomment(read(`${SKIN}/shared/${f}`)).matchAll(/\.(fd-[\w-]+)/g)].map((m) => m[1])),
  ...[...read(`${SKIN}/shared/ui.tsx`).matchAll(/className="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)),
]);

/** A Storybook section's list for one of its groups in .storybook/preview.tsx, e.g. Field → Cards. */
function sorted(section: string, group: string) {
  const source = read(".storybook/preview.tsx");
  const from = source.indexOf(`"${section}", [`);
  return source.slice(from).match(new RegExp(`"${group}", \\[([^\\]]*)\\]`))?.[1] ?? "";
}

/** The generic checks, declared for field: its module files, its story section and its fd-<code> class prefixes. */
const CHECKS = {
  skin: SKIN,
  storyPrefix: "Field/Cards",
  component: (Name: string) => `${Name}Module.tsx`,
  stories: (Name: string) => `${Name}Module.stories.tsx`,
  code: (source: string) => source.match(/<ModuleFrame\s+kind="fd-([a-z]{2})"/)?.[1],
  allowedClass: (cls: string, { code }: { code?: string }) =>
    code != null && (cls === `fd-${code}` || cls.startsWith(`fd-${code}-`) || SHARED.has(cls)),
  forbiddenImport: reachesHa,
};

const cards = cardFolders(SKIN)
  .map((name) => {
    const Name = name[0].toUpperCase() + name.slice(1);
    const dir = `${SKIN}/cards/${name}`;
    const moduleFile = `${dir}/${Name}Module.tsx`;
    const source = exists(moduleFile) ? read(moduleFile) : "";
    const words = name.replace(/([A-Z])/g, " $1").toLowerCase();
    return { name, Name, dir, moduleFile, code: CHECKS.code(source), words };
  });

describe("the generic card checks", () => {
  it("pass for every card", () => {
    expect(checkCards(CHECKS), "@dashhaus/core/lovelace/conformance").toEqual([]);
  });

  it("give every module a class code of its own", () => {
    expect(sharedCodes(cards), 'pick another two letters for its <ModuleFrame kind="fd-<code>"> and CSS classes').toEqual([]);
  });
});

describe.each(cards)("field $name card", ({ name, Name, dir, moduleFile, code, words }) => {
  it("has the standard files", () => {
    const missing = [moduleFile, `${dir}/${Name}Module.css`, `${dir}/${Name}Module.stories.tsx`, `${dir}/${Name}Module.test.tsx`, `${dir}/icons.tsx`, `packages/core/src/seeds/${name}.ts`, `packages/core/src/entities/${name}/types.ts`].filter((p) => !exists(p));
    expect(missing, "create each file; npm run new-card -- <name> --skin field writes them all").toEqual([]);
  });

  it("draws its stories from the domain's seeds in @dashhaus/core, never a copy of its own", () => {
    expect(exists(`${dir}/demo`), `${dir}/demo: the seeds are @dashhaus/core/seeds/${name}, shared by every skin`).toBe(false);
    expect(read(`${dir}/${Name}Module.stories.tsx`)).toContain(`"@dashhaus/core/seeds/${name}"`);
  });

  it("is drawn in the shared frame, with its details in its panel", () => {
    expect(code, `${moduleFile}: draw it in <ModuleFrame kind="fd-<code>" …>, which opens its details in a panel`).toBeDefined();
  });

  it("uses one shared time in the panel and one definition per repeated control or reading", () => {
    const source = uncomment(read(moduleFile));
    expect(source, moduleFile).toMatch(/\b(?:changeTime|reportTime)\(e[,)]/);
    expect(read(`${dir}/${Name}Module.stories.tsx`), "Show both sizes together for Studio").toContain("<FootprintPair");
    expect(source, "Use PowerChoices for explicit on and off").not.toContain("EITHER_WAY.map");
    expect(source, "Use controlRow for one primary key and its optional fader").not.toMatch(/lead=\{\s*\(?\s*<Key\b/);
    expect(source, "Use readingRow for a glyph and its companion").not.toMatch(/<ModuleRow[^>]*>\s*\{glyph\}/);
  });

  it("is exported from the field skin's entry", () => {
    const index = read("src/skins/field/index.ts");
    const missing = [`${Name}Module`, `${Name}ModuleProps`, `Ha${Name}Module`, `Ha${Name}ModuleProps`].filter((n) => !new RegExp(`\\b${n}\\b`).test(index));
    expect(missing, "export the module, its connected module and their prop types from src/skins/field/index.ts").toEqual([]);
  });

  it("connects to Home Assistant through the shared hook", () => {
    const missing = [`${SKIN}/ha/Ha${Name}Module.tsx`, `${SKIN}/ha/Ha${Name}Module.test.tsx`, `${SKIN}/ha/Ha${Name}Module.stories.tsx`].filter((p) => !exists(p));
    expect(missing, `create its connected module, on the shared useHa${Name} hook, with its test and its story`).toEqual([]);
    expect(exists(`${SKIN}/ha/Ha${Name}Module.tsx`) && read(`${SKIN}/ha/Ha${Name}Module.tsx`), `call useHa${Name}, and only adapt what it returns`).toMatch(new RegExp(`\\buseHa${Name}\\(`));
  });

  it("is documented", () => {
    expect(read("spec/field.md"), "spec/field.md: a section for the card").toMatch(new RegExp(`^## ${name[0].toUpperCase()}${words.slice(1)}$`, "m"));
    if (name !== "light") expect(read("spec/cards.md"), "spec/cards.md: a field subsection under the card").toContain(`### Field ${words} module`);
  });

  it("is in Storybook's order and on the Design rules page", () => {
    expect(sorted("Field", "Cards"), ".storybook/preview.tsx: list it under Field → Cards").toContain(`"${Name}"`);
    expect(sorted("Field", "Connected"), ".storybook/preview.tsx: list it under Field → Connected").toContain(`"${Name}"`);
    expect(read(`${SKIN}/stories/DesignRules.mdx`), `${SKIN}/stories/DesignRules.mdx: show its stories after its section`).toContain(`../cards/${name}/${Name}Module.stories`);
  });

  it("is a module on the Lovelace card", () => {
    expect(object(read(`${SKIN}/lovelace/config.ts`), "FIELD_KINDS"), `give it its domains in FIELD_KINDS (${SKIN}/lovelace/config.ts)`).toMatch(new RegExp(`^\\s*${name}: \\{ domains:`, "m"));
    expect(object(read(`${SKIN}/lovelace/FieldDashboard.tsx`), "LIVE"), `draw it in LIVE (${SKIN}/lovelace/FieldDashboard.tsx)`).toMatch(new RegExp(`^\\s*${name}: [^\\n]*(\\n[^\\n]*)?<Ha${Name}Module\\b`, "m"));
  });
});

describe("the shared parts", () => {
  // spec/skins.md → Rules every skin keeps → A card extends a shared part only generically.
  it("draw in Foundations → Parts every optional prop of theirs that only one module passes", () => {
    expect(optionalProps(`${SKIN}/shared/ui.tsx`).get("ModuleFrame")).toContain("body");
    expect(undrawnProps(SKIN), `draw it in its part's states in ${SKIN}/stories/Parts.stories.tsx (the frame's in Module frame), or, named for the module, make it generic or the module's own`).toEqual([]);
  });
});
