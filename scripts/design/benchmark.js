import { randomUUID } from "node:crypto";
import { copyFile, mkdir, writeFile } from "node:fs/promises";

// Reviewers receive only the blind directory. A different order and opaque file names on each run
// prevent the injected fault or the clean control from being identified by its path.
export async function benchmark(out,results,probes) {
  const controls = new Map();
  const cases = [];
  for (const probe of probes) {
    if (!probe.applied || !probe.clean) continue;
    const control = results.find(r => r.story === probe.story && r.theme === "dark");
    if (!control?.file || control.issues.length) continue;
    controls.set(probe.story, control.file);
    cases.push({ file:probe.file, story:probe.story, fault:probe.id, rule:probe.rule });
  }
  for (const [story,file] of controls) cases.push({ story,file,fault:null,rule:null });
  const dir = out + "/blind";
  await mkdir(dir,{recursive:true});
  const key = {};
  const answers = {};
  const images = [];
  for (const sample of cases.map(c => ({...c,token:randomUUID()})).sort((a,b) => a.token.localeCompare(b.token))) {
    const id = sample.token;
    await copyFile(out + "/" + sample.file, dir + "/" + id + ".png");
    key[id] = {story:sample.story,fault:sample.fault,rule:sample.rule};
    answers[id] = null;
    images.push(`<figure><img src="${id}.png" alt="Case ${id}"><figcaption>${id}</figcaption></figure>`);
  }
  await writeFile(dir + "/index.html",`<!doctype html><html lang="en"><meta charset="utf-8"><title>Blind comparison</title>
    <style>body{font:16px/1.5 system-ui;margin:auto;max-width:900px}img{max-width:100%}figcaption{font:14px monospace}</style>
    <h1>Blind comparison</h1><p>Some samples have a visual defect. Record each case in answers.json. Use an empty string for a clean sample. Use the matching rule for a defect.</p>
    <p>${[...new Set(probes.map(p=>p.rule))].sort().join(" · ")}</p>${images.join("")}</html>`);
  await writeFile(dir + "/answers.json", JSON.stringify(answers,null,2));
  await writeFile(out + "/answer-key.json", JSON.stringify(key,null,2));
}

export function score(key, answers) {
  const ids = Object.keys(key);
  if (!ids.length || Object.keys(answers).length !== ids.length || ids.some(id => typeof answers[id] !== "string")) {
    throw new Error("Complete every case from the same run. Enter an empty string for a clean case.");
  }
  const result = { faults:0, detected:0, controls:0, falsePositives:0, missed:[] };
  for (const id of ids) {
    const sample = key[id];
    if (sample.fault) {
      result.faults++;
      if (sample.rule === answers[id]) result.detected++;
      else result.missed.push(sample.fault);
    } else {
      result.controls++;
      if (answers[id]) result.falsePositives++;
    }
  }
  return result;
}
