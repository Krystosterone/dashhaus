import { readFileSync, readdirSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import evidence from "../design/patterns.json";
import refs from "../design/references.json";
import { catalog, storyUrl } from "../design/catalog.js";
import { GEOMETRY_RULES } from "../design/geometry.js";
import { decisionsIn, signsIn, withRules } from "../design/rules.js";
import { score } from "../scripts/design/benchmark.js";
import { mutations } from "../scripts/design/mutations.js";

const specs = { orb: readFileSync("spec/orb.md", "utf8"), field: readFileSync("spec/field.md", "utf8") };
const patterns = withRules(evidence, specs);

describe("Design Observatory", () => {
  it("takes each Orb rule from the spec, which alone writes it", () => {
    const decided = [...decisionsIn(specs.orb).keys()];
    expect(decided.sort(), "spec/orb.md: every tagged rule has its evidence in design/patterns.json, and every pattern its rule")
      .toEqual(evidence.filter(p => p.skin === "orb").map(p => p.decision).sort());
    for (const p of evidence.filter(p => p.skin === "orb")) {
      expect(Object.keys(p), p.id + ": its rule and meaning belong in spec/orb.md").not.toEqual(expect.arrayContaining([expect.stringMatching(/^(rule|meaning)$/)]));
    }
  });

  it("reads a decision from its bullet and never from a mention of its ID", () => {
    const rules = decisionsIn("- **One `verb`.** (ORB-D01) Only it is **raised** ([why](skins.md)).\n  - Its detail (ORB-D02).\nSee **this** and (ORB-D03) too.");
    expect([...rules]).toEqual([["ORB-D01", { meaning: "One verb.", rule: "Only it is raised (why)." }]]);
    expect(() => decisionsIn("- **A.** (ORB-D01) B.\n- **C.** (ORB-D01) D.")).toThrow("ORB-D01");
    expect(() => withRules([{ skin: "orb", decision: "ORB-D01" }], { orb: "" })).toThrow("spec/orb.md");
  });

  it("sends an agent only to skills that are here", () => {
    const steps = readFileSync(".agents/skills/design/SKILL.md", "utf8").match(/^## Skills by step\n([\s\S]*?)^## /m)![1].split("\n").filter(l => l.startsWith("| ")).slice(2);
    // Each row's skills are its second cell's code, but for a skill's own commands, in brackets.
    const named = steps.flatMap(l => [...l.split(" | ")[1].replace(/\([^)]*\)/g, "").matchAll(/`([a-z-]+)`/g)].map(m => m[1]));
    expect(named).toContain("attention-budget");
    expect(named.filter(name => !existsSync(".claude/skills/" + name + "/SKILL.md"))).toEqual([]);
  });

  it("gives the site Orb's table of signs, whole", () => {
    expect(signsIn(specs.orb).map(s => s.sign)).toEqual(expect.arrayContaining(["Glow", "Dashed circle"]));
    expect(() => signsIn("## What you see, what it means\n")).toThrow();
    expect(() => signsIn("## What you see, what it means\n\n| A | B | C |\n| --- | --- | --- |\n| Glow | Energy |")).toThrow();
  });

  it("cites only decisions that exist", () => {
    const known = new Set(evidence.map(p => p.decision));
    const files = ["AGENTS.md", ...["spec", "design", "scripts", "src/skins", ".agents/skills", ".storybook", "docs/src"].flatMap(dir =>
      readdirSync(dir, { recursive: true, encoding: "utf8" })
        .filter(f => /\.(md|mdx|js|tsx?|css|astro)$/.test(f) && !/(^|\/)(node_modules|dist)\//.test(f)).map(f => dir + "/" + f))];
    const unknown = files.flatMap(f => (readFileSync(f, "utf8").match(/\b(?:ORB|FIELD)-D\d{2}\b/g) ?? []).filter(id => !known.has(id)).map(id => f + ": " + id));
    expect(unknown).toEqual([]);
  });

  it("keeps the decision register, consumers and live examples together", () => {
    for (const key of ["decision", "id"] as const) {
      expect(new Set(patterns.map(p => p[key])).size).toBe(patterns.length);
    }
    for (const p of patterns) {
      expect(p.id).toMatch(new RegExp("^" + p.skin + "-[a-z-]+$"));
      // Field's decisions are still a table of their own; spec/orb.md tags its rules, held above.
      if (p.skin === "field") expect(readFileSync("design/field.md", "utf8")).toContain("| " + p.decision + " | `" + p.id + "` |");
      for (const value of [p.rule,p.meaning,p.reference,p.counterexample,p.selector]) expect(value.trim()).toBeTruthy();
      expect(p.examples.length).toBeGreaterThanOrEqual(2);
      for (const id of p.examples) expect(id.startsWith(p.skin + "-")).toBe(true);
      expect(p.consumers.length).toBeGreaterThan(0);
      for (const card of p.consumers) expect(existsSync("src/skins/" + p.skin + "/cards/" + card),p.id + " / " + card).toBe(true);
    }
  });

  it("counts false alarms and misses without accepting incomplete blind reviews", () => {
    const key = { clean:{fault:null,rule:null}, broken:{fault:"shift",rule:"alignment"} };
    expect(() => score(key,{clean:""})).toThrow("Complete every case");
    expect(score(key,{clean:"",broken:"alignment"})).toMatchObject({detected:1,falsePositives:0});
    expect(score(key,{clean:"alignment",broken:"colour"})).toMatchObject({detected:0,falsePositives:1,missed:["shift"]});
  });

  it("keeps a named failure for every measurement", () => {
    expect(new Set(mutations.map(m => m.id)).size).toBe(mutations.length);
    expect(new Set(mutations.map(m => m.rule))).toEqual(new Set(GEOMETRY_RULES));
  });

  it("pairs every decision with a local review capture from a named revision", () => {
    for (const p of patterns) {
      const candidates = refs.filter(r => p.examples.includes(r.story));
      for (const theme of ["light","dark"]) expect(candidates.some(r => r.theme === theme),p.id).toBe(true);
    }
    for (const r of refs) {
      expect(r.file).toBe(r.story + "-" + r.theme + ".png");
      expect(r.revision).toMatch(/^[0-9a-f]{8,40}$/);
      expect(["Candidate","Approved"]).toContain(r.status);
      expect(readFileSync("design/references/" + r.file).subarray(1,4).toString()).toBe("PNG");
    }
  });

  it("discovers new cards without mixing docs or skins", () => {
    const entries = ["orb-cards-x--a","orb-cards-x--b","orb-dashboards-examples--phone","field-cards-x--a"]
      .map(id => ({id,type:"story"}));
    const {cards,dashboards} = catalog([...entries,{id:"orb-cards-y--docs",type:"docs"}],"orb");
    expect([...cards.keys()]).toEqual(["orb-cards-x"]);
    expect(cards.get("orb-cards-x")).toEqual(entries.slice(0,2));
    expect(dashboards).toEqual([entries[2]]);
    const field = new URL(storyUrl("field-cards-x--a","dark",280,"Compact"),"http://localhost");
    expect(field.searchParams.get("args")).toBe("width:280;footprint:compact");
    expect(field.searchParams.get("globals")).toBe("finish:black");
    expect(storyUrl("orb-dashboards-examples--phone","light",280,"Compact")).not.toContain("args=");
  });
});
