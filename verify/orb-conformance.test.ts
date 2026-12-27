/**
 * Every card is built the same way and registered in the same places. `npm run new-card`
 * produces a card that passes all of this; a hand-built one fails here with what is missing.
 * The steps are in AGENTS.md → Adding a card. Its stories are held to the shared set in verify/storybook.test.ts.
 */
import { describe, expect, it } from "vitest";
import * as core from "@dashhaus/core";
import { cardFolders, checkCards } from "@dashhaus/core/lovelace/conformance";
import { exists, object, optionalProps, read, reachesHa, undrawnProps } from "./conformance";

/** The skin these cards belong to; a card's logic lives outside it, in @dashhaus/core. */
const SKIN = "src/skins/orb";

/** The generic checks, declared for orb: its card files, its story section and its two-letter class codes. */
const CHECKS = {
  skin: SKIN,
  storyPrefix: "Orb/Cards",
  component: (Name: string) => `${Name}Card.tsx`,
  stories: (Name: string) => `${Name}.stories.tsx`,
  code: (source: string) => source.match(/useCard\("([a-z]+)"/)?.[1],
  allowedClass: (cls: string, { code }: { code?: string }) =>
    cls === "hd" || cls.startsWith("hd-") || (code != null && (cls === code || cls.startsWith(`${code}-`))),
  forbiddenImport: reachesHa,
};

/* Every folder in cards/ is one model's card. The dashboard's title row is type on the page, not a card: it lives
   in dashboards/ with the rest of the page. */
const cards = cardFolders(SKIN)
  .map((name) => {
    const Name = name[0].toUpperCase() + name.slice(1);
    const dir = `${SKIN}/cards/${name}`;
    const cardFile = `${dir}/${Name}Card.tsx`;
    const source = exists(cardFile) ? read(cardFile) : "";
    return { name, Name, dir, cardFile, source, code: CHECKS.code(source), words: name.replace(/([A-Z])/g, " $1").toLowerCase() };
  });

describe("the generic card checks", () => {
  it("pass for every card", () => {
    expect(checkCards(CHECKS), "@dashhaus/core/lovelace/conformance").toEqual([]);
  });
});

describe.each(cards)("$name card", ({ name, Name, dir, cardFile, source, code, words }) => {
  it("has the standard files", () => {
    const missing = [cardFile, `${dir}/${Name}Card.css`, `${dir}/${Name}Tile.tsx`, `packages/core/src/entities/${name}/types.ts`, `${dir}/demo/Demo${Name}Tile.tsx`, `${dir}/${Name}.stories.tsx`].filter((p) => !exists(p));
    expect(missing, "AGENTS.md → Adding a card, step 1").toEqual([]);
  });

  it("says its small print in core's words", () => {
    expect(source, `${cardFile}: its facts come from @dashhaus/core/entities/facts, when first (spec/cards.md → What every card says → Small print)`).toContain('"@dashhaus/core/entities/facts"');
  });

  it("is built from the shared card system", () => {
    expect(code, `${cardFile}: call useCard("<code>", …) and spread its \`article\` onto the <article>`).toBeDefined();
    expect(source, `${cardFile}: spread paint(role, glow, own, prop) onto the article`).toMatch(/\bpaint\(/);
    expect(source, `${cardFile}: draw it in <CardFrame>, which carries its head, slot, the sheet's close button and its facts`).toMatch(/<CardFrame\b/);
  });

  it("leaves title placement and the reading inset to the frame", () => {
    const css = read(`${dir}/${Name}Card.css`).replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/\.hd-title\b|\.hd-accessory\b|\.hd-slot[^{}]*\{[^{}]*padding-inline-start\s*:/);
    expect(read(`${SKIN}/stories/CompactRows.stories.tsx`)).toContain(`<${Name} `);
  });

  it("lists its class prefix in AGENTS.md", () => {
    expect(read("AGENTS.md"), "AGENTS.md → Hard rules: add it to the prefix list").toContain(`\`${code}-\``);
  });

  it("is exported from the orb skin's entry, its shared hook and headless component from @dashhaus/core", () => {
    const entry = read("src/skins/orb/index.ts");
    const missing = [`${Name}Card`, `${Name}Sheet`, `${Name}Tile`, `Ha${Name}Tile`].filter((n) => !new RegExp(`\\b${n}\\b`).test(entry));
    expect(missing, "AGENTS.md → Adding a card, step 3: export it from src/skins/orb/index.ts").toEqual([]);
    const shared = [`useHa${Name}`, `Ha${Name}`].filter((n) => !(n in core));
    expect(shared, "export the shared hook and headless component from @dashhaus/core").toEqual([]);
  });

  it("is documented in spec/cards.md", () => {
    expect(read("spec/cards.md")).toContain(`## Using the ${words} card`);
  });

  it("connects to Home Assistant", () => {
    const missing = [`packages/core/src/ha/hooks/${name}.ts`, `${SKIN}/ha/Ha${Name}Tile.tsx`, `${SKIN}/ha/Ha${Name}Tile.test.tsx`, `${SKIN}/ha/Ha${Name}Tile.stories.tsx`, `packages/core/src/ha/mappers/${name}.ts`, `packages/core/src/ha/mappers/${name}.test.ts`, `packages/core/src/ha/fixtures/${name}.json`].filter((p) => !exists(p));
    expect(missing, "home-assistant-integration skill → Adding a domain").toEqual([]);
    expect(read("packages/core/src/ha/mappers/fixtures.test.ts"), "register the fixture in packages/core/src/ha/mappers/fixtures.test.ts").toContain(`"../fixtures/${name}.json"`);
    expect(core, "give it a headless component in @dashhaus/core").toHaveProperty(`Ha${Name}`);
  });

  it("is a card on the Lovelace dashboard", () => {
    const step = "AGENTS.md → Adding a card, step 6";
    const config = read(`${SKIN}/lovelace/config.ts`);
    const picked = object(config, "DOMAIN_KIND").includes(`: "${name}",`) || new RegExp(`^\\s*${name}:`, "m").test(object(config, "SHARED_KINDS"));
    expect(picked, `${step}: give it its domain in DOMAIN_KIND, or list it in SHARED_KINDS (${SKIN}/lovelace/config.ts)`).toBe(true);
    expect(read(`${SKIN}/lovelace/ConfigDashboard.tsx`), `${step}: render it in tile() (${SKIN}/lovelace/ConfigDashboard.tsx)`).toMatch(new RegExp(`<Ha${Name}Tile\\b`));
    expect(read("spec/deploy.md"), `${step}: list its domain in spec/deploy.md`).toMatch(new RegExp(`^- \`.*\`: ${words}\\b`, "m"));
  });
});

describe("the shared parts", () => {
  // spec/skins.md → Rules every skin keeps → A card extends a shared part only generically.
  it("draw in Foundations → Parts every optional prop of theirs that only one card passes", () => {
    expect(optionalProps(`${SKIN}/shared/ui.tsx`).get("CardFrame")).toContain("openHint");
    expect(undrawnProps(SKIN), `draw it in its part's states in ${SKIN}/stories/Parts.stories.tsx (the card frame's in Card frame), or, named for the card, make it generic or the card's own`).toEqual([]);
  });
});
