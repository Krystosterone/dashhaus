#!/usr/bin/env node
/* global document */
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { preview } from "vite";
import { chromium } from "playwright";
import { chromiumLaunchOptions } from "../chromium.js";
import { decisions, reconcile, reviewTasks } from "../../design/studio.js";
import { inspectDesign } from "../../design/geometry.js";
import { storyUrl } from "../../design/catalog.js";
import { pinFonts } from "../../docs/scripts/pin-fonts.js";
import { load, settings } from "./review.js";
import { loadPatterns } from "./patterns.js";
import { plan } from "./plan.js";

const help = `npm run studio                          Start the local workspace and MCP server
npm run studio -- inspect orb/lock/jammed
npm run studio -- compare orb/shared/Stepper --matrix
npm run studio -- compare orb/cover orb/climate --matrix
npm run studio -- audit orb --pattern warning
npm run studio -- impact orb/shared/Stepper
npm run studio -- review --against HEAD
npm run studio -- reconcile report.json first.json second.json
Use npm run --silent studio -- … for JSON. Renders rebuild Storybook unless you pass --built.
inspect, compare, audit: --state <slug>  --size compact|standard|featured  --width 160..640 or --matrix
All renders: --theme light|dark (default both). Review compares saved captures at their original size.`;

const json = async file => JSON.parse(await readFile(file,"utf8"));
const git = (...args) => execFileSync("git",args,{maxBuffer:16*1024*1024});
function npm(args) {
  const result = spawnSync(process.execPath,[process.env.npm_execpath,...args],{stdio:["inherit",2,2]});
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("npm " + args.join(" ") + " failed");
}

// Read only data from the target revision. Never check it out or execute code from it.
function baseline(revision, references) {
  if (!revision) return {references, image:file => readFile("design/references/" + file)};
  const sha = git("rev-parse","--verify","--end-of-options",revision + "^{commit}").toString().trim();
  const paths = git("diff","--name-only","-z",sha,"--","src/skins","design","packages/core/src").toString().split("\0").filter(Boolean);
  const hasRefs = git("ls-tree","--name-only",sha,"--","design/references.json").length > 0;
  const saved = hasRefs ? JSON.parse(git("show",sha + ":design/references.json")) : [];
  return {sha,paths,references:saved,image:file => git("show",sha + ":design/references/" + file)};
}

async function render(queue, patterns, entries, against, out) {
  const server = await preview({configFile:false,build:{outDir:"storybook-static"},preview:{host:"127.0.0.1",port:0},logLevel:"error"});
  const results = [];
  let browser;
  try {
    browser = await chromium.launch(chromiumLaunchOptions());
    const base = "http://127.0.0.1:" + server.httpServer.address().port + "/";
    const pending = queue.slice();
    async function worker() {
      const page = await browser.newPage(settings);
      await page.clock.setFixedTime(Date.UTC(2026,9,17,11,54));
      const outside = await pinFonts(page);
      while (pending.length) {
        const row = pending.shift();
        const {story,theme,width,size} = row;
        row.url = storyUrl(story,theme,width,size);
        row.source = entries[story].importPath;
        row.issues = [];
        results.push(row);
        try {
          await load(page,base,story,theme,width,size);
          if (outside.length) throw new Error("Unpinned requests " + outside.splice(0).join(", "));
          const root = await page.evaluateHandle(() => document);
          row.issues = await root.evaluate(inspectDesign,patterns);
          const measured = await root.evaluate((doc,contracts) => {
            const drawn = el => el.checkVisibility({visibilityProperty:true,opacityProperty:true});
            const cards = [...doc.querySelectorAll("dialog[open],.hd,.fd-module")].filter(drawn);
            return {
              matches:contracts.filter(p => [...doc.querySelectorAll(p.selector)].some(drawn)).map(p => p.id),
              surfaces:cards.map(el => {
                const {width,height} = el.getBoundingClientRect();
                return { width, height, level:el.dataset.level, text:el.innerText };
              })
            };
          },patterns);
          Object.assign(row,measured);
          for (const p of patterns) {
            if (p.examples.includes(story) && !row.matches.includes(p.id)) row.issues.push({rule:p.id,message:"Expected example missing"});
          }
          const name = [story,theme,width,size].filter(Boolean).join("-") + ".png";
          row.file = out + "/" + name;
          const shot = await page.screenshot({path:row.file,animations:"disabled",fullPage:!!width});
          if (against) {
            const ref = against.references.find(r => r.story === story && r.theme === theme);
            row.baseline = "missing";
            if (ref) {
              if (ref.file !== name) throw new Error("Unexpected reference filename");
              const before = await against.image(name);
              row.baseline = shot.equals(before) ? "matched" : "changed";
              row.revision = ref.revision;
              row.before = out + "/before-" + name;
              await writeFile(row.before,before);
            }
          }
        } catch (error) {
          row.issues.push({rule:"render",message:error.message});
        }
      }
    }
    await Promise.all(Array.from({length:Math.min(queue.length,3)},worker));
  } finally {
    await browser?.close();
    await server.close();
  }
  return results.sort((a,b) => a.url.localeCompare(b.url));
}

async function run() {
  const {values,positionals:[command,...targets]} = parseArgs({ allowPositionals:true, options:{
    ...Object.fromEntries(["theme","width","size","state","pattern","against"].map(k => [k,{type:"string"}])),
    help:{type:"boolean"}, built:{type:"boolean"}, matrix:{type:"boolean"}
  }});
  if (values.help) return console.log(help);
  if (!command) return npm(["run","design"]);
  if (command === "reconcile") {
    if (targets.length !== 3) throw new Error("Pass the report and two completed review files.");
    const [report,...reviews] = await Promise.all(targets.map(json));
    const combined = reconcile(report,reviews);
    console.log(JSON.stringify(combined,null,2));
    if (combined.findings.length || combined.skipped.length) process.exitCode = 1;
    return;
  }
  const patterns = await loadPatterns();
  if (command === "impact") {
    if (targets.length !== 1) throw new Error("Choose one shared part.");
    const {impact} = await import("./impact.js");
    const result = impact(targets[0]);
    console.log(JSON.stringify({...result,patterns:patterns.filter(p => p.skin === result.skin && p.consumers.some(c => result.consumers.includes(c))).map(p => p.id)},null,2));
    return;
  }
  const shared = command === "compare" ? targets.filter(t => t.split("/")[1] === "shared") : [];
  const impacts = [];
  if (shared.length) {
    const {impact} = await import("./impact.js");
    for (const target of shared) impacts.push(impact(target));
  }
  if (!values.built) npm(["run","build-storybook","--","--test","--quiet"]);
  const {entries} = await json("storybook-static/index.json");
  const refs = await json("design/references.json");
  const queue = plan(entries,patterns,refs,command,targets,values,impacts);
  const against = command === "review" ? baseline(values.against,refs) : null;
  const out = "dist/studio/" + command;
  await mkdir(out,{recursive:true});
  const results = await render(queue, patterns, entries, against, out);
  const contracts = new Set(results.flatMap(r => [...decisions(patterns,r.story.split("--")[0]).map(p => p.id), ...(r.matches ?? [])]));
  const stories = results.map(({story,theme,width,size,file,url}) => ({story,theme,width,size,file,url}));
  const tasks = reviewTasks(stories,randomUUID());
  for (const [i,task] of tasks.entries()) await writeFile(out + "/reviewer-" + (i+1) + ".json",JSON.stringify(task,null,2));
  const report = {command, impacts, ...against && {against:against.sha ?? "working tree",paths:against.paths}, tasks, contracts:patterns.filter(p => contracts.has(p.id)),results};
  const output = JSON.stringify(report,null,2);
  await writeFile(out + "/report.json",output);
  console.log(output);
  if (results.some(r => r.issues.length)) process.exitCode = 1;
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
