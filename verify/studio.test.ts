import { describe, expect, it } from "vitest";
import patterns from "../design/patterns.json";
import references from "../design/references.json";
import { canvasStories, decisions, patternFor, reconcile, reviewTasks } from "../design/studio.js";
import { impact } from "../scripts/design/impact.js";
import { plan } from "../scripts/design/plan.js";

const ids = ["orb-cards-lock--locked","orb-cards-lock--jammed","field-cards-lock--locked","orb-cards-lock--sizes"];
const entries = Object.fromEntries(ids.map(id => [id,{id,type:"story"}]));
const queue = (command: string, targets: string[], flags: Record<string,string | boolean> = {}) =>
  plan(entries,patterns,references,command,targets,flags);

describe("Dashhaus Studio", () => {
  it("preserves duplicates and order across skins but never treats a shared link as a frame URL", () => {
    const cards = new Map([["locks",Object.values(entries)]]);
    expect(canvasStories(cards,[ids[2],ids[0],"https://invalid.example",ids[2]])).toEqual([ids[2],ids[0],ids[2]]);
    expect(canvasStories(cards,Array(20).fill(ids[0]))).toHaveLength(12);
  });

  it("finds a pattern and its consumers within a skin, including mixed case names", () => {
    const warning = patternFor(patterns,"orb","warning");
    expect(warning.id).toBe("orb-warning-marker");
    expect(decisions(patterns,"orb-cards-binarysensor")).toContain(warning);
    expect(decisions(patterns,"field-cards-binarysensor")).not.toContain(warning);
    expect(() => patternFor(patterns,"orb","unknown")).toThrow(/Choose a pattern/);
  });

  it("compares exact states under the same conditions", () => {
    const rows = queue("compare",["orb/lock/jammed","field/lock"],{matrix:true});
    expect(rows).toHaveLength(24);
    expect(rows[0]).toEqual({story:ids[1],theme:"dark",size:"standard",width:200});
    expect(rows.at(-1)).toEqual({story:ids[2],theme:"light",size:"standard",width:464});
    expect(queue("inspect",["orb/lock"],{state:"jammed",width:"358",theme:"dark",size:"compact"}))
      .toEqual([{story:ids[1],theme:"dark",size:"compact",width:358}]);
  });

  it("respects layouts owned by the story and the original reference", () => {
    expect(queue("inspect",["orb/lock/sizes"],{matrix:true})).toHaveLength(2);
    const rows = plan(entries,patterns,references.slice(0,2),"review",[],{theme:"light"});
    expect(rows).toHaveLength(1);
    expect(rows[0].width).toBeUndefined();
    expect(rows[0].size).toBeUndefined();
  });

  it("keeps the documented cases and includes consumers without a matching example", () => {
    const contract = {...patterns[0], examples:[ids[1]], consumers:["lock","cover"]};
    const cover = "orb-cards-cover--curtains";
    const rows = plan({...entries,[cover]:{id:cover,type:"story"}},[contract],references,"audit",["orb"],{pattern:contract.id,theme:"dark"});
    expect(rows.map(r => r.story)).toEqual([ids[1],cover]);
  });

  it("compares every consumer of a part and includes page-only examples", () => {
    const target = "orb/shared/Stepper";
    const affected = impact(target);
    const examples = ["climate","dyson","humidifier"].map(name => "orb-cards-" + name + "--heating");
    const page = "field-dashboards-examples--phone-alarm";
    const detail = "orb-cards-dyson--details-heating";
    const index = Object.fromEntries([...examples,page,detail].map(id => [id,{id,type:"story"}]));
    const rows = plan(index,patterns,references,"compare",[target],{matrix:true},[affected]);
    expect(rows).toHaveLength(38);
    expect(rows.filter(r => r.story === detail).every(r => !r.width)).toBe(true);
    expect([...new Set(rows.map(r => r.story))]).toEqual([examples[0],examples[1],detail,examples[2]]);
    const alert = "field/shared/AlertLine";
    expect(plan(index,patterns,references,"compare",[alert],{matrix:true},[impact(alert)]).map(r => r.story)).toEqual([page,page]);
    expect(() => plan(entries,patterns,references,"compare",[alert],{},[impact(alert)])).toThrow(/Missing stories/);
  });

  it("refuses invalid requests instead of silently testing a default", () => {
    expect(() => queue("inspect",["orb/lock/typo"])).toThrow(/Missing story/);
    expect(() => queue("inspect",["field/lock"],{size:"featured"})).toThrow(/no featured/);
    expect(() => queue("compare",["orb/lock"])).toThrow(/target count/);
    expect(() => queue("audit",["orb"],{width:"2"})).toThrow(/width/);
    expect(() => queue("review",[],{matrix:true})).toThrow(/original layout/);
  });

  it("gives the same examples to reviewers with independent questions", () => {
    const [a,b] = reviewTasks([{story:ids[0]}],"review");
    expect(a.stories).toEqual(b.stories);
    expect(a.task).not.toBe(b.task);
  });
  it("requires independent answers from the same run and preserves skipped work and conflicts", () => {
    const results = [{url:"iframe.html?id=lock",issues:[]}];
    const tasks = reviewTasks(results,"current");
    const report = {tasks,results};
    const clean = {...tasks[0],responses:[[]]};
    const skip = {...tasks[1],responses:[{skipped:"Needs touch"}]};
    const issue = {...tasks[1],responses:[[{severity:"P1",observation:"Cut",steps:"Open the sheet"}]]};
    expect(() => reconcile(report,[clean,clean])).toThrow(/mismatched/);
    expect(() => reconcile(report,[clean,{...skip,run:"old"}])).toThrow(/mismatched/);
    expect(() => reconcile(report,[clean,tasks[1]])).toThrow(/Incomplete/);
    expect(() => reconcile({...report,tasks:[tasks[0],tasks[0]]},[clean,skip])).toThrow(/two reviews/);
    expect(() => reconcile({...report,results:[{...results[0],url:"other"}]},[clean,skip])).toThrow(/mismatched/);
    const pending = [{...results[0],status:"unmeasured"}];
    expect(() => reconcile({tasks,results:pending},[clean,skip])).toThrow(/Incomplete measurement/);
    expect(reconcile(report,[skip,clean]).skipped).toHaveLength(1);
    expect(reconcile(report,[clean,issue]).findings).toHaveLength(1);
  });
});
