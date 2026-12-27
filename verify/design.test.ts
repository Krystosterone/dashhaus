import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import patterns from "../design/patterns.json";
import refs from "../design/references.json";
import { catalog, storyUrl } from "../design/catalog.js";
import { GEOMETRY_RULES } from "../design/geometry.js";
import { score } from "../scripts/design/benchmark.js";
import { mutations } from "../scripts/design/mutations.js";

describe("Design Observatory", () => {
  it("keeps the decision register, consumers and live examples together", () => {
    for (const key of ["decision", "id"] as const) {
      expect(new Set(patterns.map(p => p[key])).size).toBe(patterns.length);
    }
    for (const p of patterns) {
      expect(p.id).toMatch(new RegExp("^" + p.skin + "-[a-z-]+$"));
      expect(readFileSync("design/" + p.skin + ".md", "utf8")).toContain("| " + p.decision + " | `" + p.id + "` |");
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
