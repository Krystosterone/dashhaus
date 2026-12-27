/** Holds scripts/design/impact.js: which cards a shared part or stylesheet reaches, on a small skin and on Orb and Field. */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { impact } from "../scripts/design/impact.js";

const FILES: Record<string, string> = {
  "shared/ui.tsx": `
    import "./card.css";
    export interface KnobProps { size: number }
    export function Knob() { return <i />; }
    const Row = () => <Knob />;
    export const Frame = () => <Row />;
    export const Plain = () => <b title="Knob" />;`,
  "shared/more.ts": `export { Knob as Grip } from "./ui"; export * from "./ui";`,
  "shared/card.css": `@import "./base.css"; /* .ghost */ .xx-row { color: red; }`,
  "shared/base.css": `.xx-base { color: red; }`,
  "shared/lone.css": `.xx-lone { color: red; }`,
  "cards/direct/Card.tsx": `import { Knob } from "../../shared/ui"; export const Card = () => <Knob />;`,
  "cards/aliased/Card.tsx": `import { Knob as Turn } from "../../shared/ui"; export const Card = () => <Turn />;`,
  "cards/spaced/Card.tsx": `import * as UI from "../../shared/ui"; export const Card = () => <UI.Knob />;`,
  "cards/renamed/Card.tsx": `import { Grip } from "../../shared/more"; export const Card = () => <Grip />;`,
  "cards/starred/Card.tsx": `import { Knob } from "../../shared/more.js"; export const Card = () => <Knob />;`,
  "cards/framed/Card.tsx": `import { Frame } from "../../shared/ui"; export const Card = () => <Frame />;`,
  "cards/nested/Card.tsx": `import { Card as Inner } from "../direct/Card"; export const Card = () => <Inner />;`,
  "cards/plain/Card.tsx": `import { Plain } from "../../shared/ui"; export const Card = () => <Plain />;`,
  "cards/typed/Card.tsx": `import type { KnobProps } from "../../shared/ui"; export const size = (p: KnobProps) => p.size;`,
  "cards/typed/Card.test.tsx": `import { Knob } from "../../shared/ui"; export const t = <Knob />;`,
  "cards/typed/Card.stories.tsx": `import { Knob } from "../../shared/ui"; export const s = <Knob />;`,
  "cards/typed/demo/Demo.tsx": `import { Knob } from "../../../shared/ui"; export const d = <Knob />;`,
  "cards/classy/Card.tsx": `export const Card = () => <p className="xx-lone" />;`,
  "dashboards/Header.tsx": `import { Knob } from "../shared/ui"; export const Header = () => <Knob />;`,
};

let root: string;
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "studio-impact-"));
  for (const [file, text] of Object.entries(FILES)) {
    const path = join(root, "src/skins/mini", file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("impact on a small skin", () => {
  it("follows direct, aliased, namespace, re-exported and transitive uses, and nothing else", () => {
    expect(impact("mini/shared/Knob", root).consumers).toEqual(["aliased", "direct", "framed", "nested", "renamed", "spaced", "starred"]);
    expect(impact("mini/shared/Plain", root).consumers).toEqual(["plain"]);
  });

  it("says where each use is and the way to the part", () => {
    const { evidence } = impact("mini/shared/Knob", root);
    expect(evidence).toContainEqual({ consumer: "framed", kind: "uses", file: "src/skins/mini/cards/framed/Card.tsx", line: 1, via: ["Frame", "Row", "Knob"] });
    expect(evidence.filter(({ consumer }) => consumer === null).map(({ file }) => file)).toEqual(["src/skins/mini/dashboards/Header.tsx"]);
  });

  it("counts every card that loads a stylesheet or names its classes", () => {
    const loading = ["aliased", "direct", "framed", "nested", "plain", "renamed", "spaced", "starred"];
    expect(impact("mini/shared/card.css", root).consumers).toEqual(loading);
    expect(impact("mini/shared/base.css", root).consumers).toEqual(loading);
    expect(impact("mini/shared/lone.css", root).consumers).toEqual(["classy"]);
  });

  it("refuses what it can't find, saying what there is", () => {
    expect(() => impact("Knob", root)).toThrow("is not a shared part");
    expect(() => impact("../shared/Knob", root)).toThrow("is not a shared part");
    expect(() => impact("maxi/shared/Knob", root)).toThrow("No src/skins/maxi/shared");
    expect(() => impact("mini/shared/Knbo", root)).toThrow(/no shared part Knbo.*Frame, Grip, Knob, Plain/);
    expect(() => impact("mini/shared/KnobProps", root)).toThrow("no shared part KnobProps");
    expect(() => impact("mini/shared/none.css", root)).toThrow("base.css, card.css, lone.css");
  });
});

describe.each([["orb", "Stepper", "card.css"], ["field", "Key", "module.css"]])("impact on %s", (skin, part, css) => {
  const cards = join("src/skins", skin, "cards");
  const folders = readdirSync(cards, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name).sort();

  it(`finds every card that draws ${part}`, () => {
    const { consumers } = impact(`${skin}/shared/${part}`);
    const drawing = folders.filter((card) => readdirSync(join(cards, card)).some((file) =>
      /(?<!\.test|\.stories)\.tsx$/.test(file) && new RegExp(`<${part}[\\s>]`).test(readFileSync(join(cards, card, file), "utf8"))));
    expect(drawing).not.toHaveLength(0);
    expect(consumers).toEqual(expect.arrayContaining(drawing));
    expect(folders).toEqual(expect.arrayContaining(consumers));
  });

  it(`reaches every card from ${css}`, () => expect(impact(`${skin}/shared/${css}`).consumers).toEqual(folders));
});
