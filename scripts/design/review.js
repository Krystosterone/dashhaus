/* global document */
import { readFile, mkdir, copyFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { preview } from "vite";
import { pinFonts } from "../../docs/scripts/pin-fonts.js";
import { catalog, storyUrl } from "../../design/catalog.js";
import { inspectDesign } from "../../design/geometry.js";
import { mutations } from "./mutations.js";
import { loadPatterns } from "./patterns.js";
import { benchmark } from "./benchmark.js";
import { checkBoard } from "./board.js";
import { report } from "./report.js";

const json = async path => JSON.parse(await readFile(path, "utf8"));
const out = "dist/design-review";
export const settings = { locale:"en-US", timezoneId:"UTC", reducedMotion:"reduce" };
const themes = ["dark","light"];

export async function load(page, base, story, theme, cardWidth, size) {
  const width = story.includes("-dashboards-") ? 1600 : story.includes("-foundations-") ? 1280 : cardWidth ? Math.max(360, cardWidth + 36) : 520;
  // Compact collections can place the two tap modes side by side. Keep explicit width probes narrow.
  const paired = !cardWidth && story.startsWith("orb-cards-") && story.endsWith("--compact");
  await page.setViewportSize({width:paired ? 820 : width, height:story.includes("-cards-") && !/--(details|sizes|compact|footprints|all-states|worst-case)/.test(story) ? size === "featured" ? 420 : 320 : 940});
  await page.goto(base + storyUrl(story,theme,cardWidth,size));
  await page.locator("#storybook-root > *").first().waitFor({timeout:10000});
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (const animation of document.getAnimations()) {
      if (animation.effect?.getComputedTiming().iterations !== Infinity) animation.finish();
    }
  });
  // Some stories show a permanent loading state deliberately. Wait only for pictures with a source.
  await page.evaluate(() => Promise.all([...document.querySelectorAll(".hd-pic-img, .fd-pic-img")].map(img => img.decode())));
}

export async function review(browser) {
  const start = Date.now();
  const { entries } = await json("storybook-static/index.json");
  const patterns = await loadPatterns();
  const refs = await json("design/references.json");
  const stories = new Set(patterns.flatMap(p => p.examples));
  const snapshots = new Set(stories);
  // The first story of each kind, its standard collection and its real Details.
  for (const skin of ["orb","field"]) {
    const { cards, dashboards } = catalog(entries,skin);
    for (const [group, examples] of cards) {
      snapshots.add(examples[0].id);
      stories.add(examples[0].id);
      for (const suffix of ["details","details-unavailable","all-states","footprints","worst-case","compact","sizes"]) stories.add(group + "--" + suffix);
    }
    for (const {id} of dashboards) { stories.add(id); snapshots.add(id); }
    stories.add(skin + "-foundations-worst-case--all-cards");
  }
  for (const m of mutations) { stories.add(m.story); snapshots.add(m.story); }
  for (const story of stories) if (!entries[story]) throw new Error("Missing design story " + story);
  const queue = [...stories].flatMap(story => (snapshots.has(story) ? themes : ["dark"]).map(theme => ({story,theme})));
  const results = [], probes = [];
  const server = await preview({ configFile:false, build:{ outDir:"storybook-static" }, preview:{ host:"127.0.0.1",port:0 }, logLevel:"error" });
  const base = "http://127.0.0.1:" + server.httpServer.address().port + "/";
  try {
    await mkdir(out, {recursive:true});
    async function worker() {
      const page = await browser.newPage(settings);
      await page.clock.setFixedTime(Date.UTC(2026,9,17,11,54));
      const outside = await pinFonts(page);
      while (queue.length) {
        const {story,theme} = queue.shift();
        const row = { story,theme,issues:[], matched:[] };
        results.push(row);
        try {
          await load(page,base,story,theme);
          if (outside.length) throw new Error("Unpinned requests " + outside.splice(0).join(", "));
          const root = await page.evaluateHandle(() => document);
          row.issues = await root.evaluate(inspectDesign, patterns);
          row.matched = await root.evaluate((doc,rules) => rules.filter(p =>
            [...doc.querySelectorAll(p.selector)].some(el => el.checkVisibility({ visibilityProperty:true, opacityProperty:true }))
          ).map(p => p.id),patterns);
          for (const p of patterns.filter(p => p.examples.includes(story))) {
            if (!row.matched.includes(p.id)) row.issues.push({rule:p.id,message:"Example does not render " + p.selector});
          }
          const ref = refs.find(r => r.story === story && r.theme === theme);
          if (snapshots.has(story) || row.issues.length) {
            row.file = story + "-" + theme + ".png";
            const shot = await page.screenshot({path:out + "/" + row.file,animations:"disabled"});
            if (ref) {
              row.before = "before-" + row.file;
              const file = "design/references/" + ref.file;
              await copyFile(file,out + "/" + row.before);
              row.changed = !shot.equals(await readFile(file));
            }
          }
          for (const mutation of mutations.filter(m => m.story === story && theme === "dark")) {
            // Always measure the clean case first. A pre-existing failure can never kill a mutation.
            await load(page,base,story,theme);
            const fresh = await page.evaluateHandle(() => document.body);
            const applied = await fresh.evaluate(mutation.inject);
            const detected = await fresh.evaluate(inspectDesign,patterns);
            const hits = detected.filter(i => i.rule === mutation.rule);
            const clean = !row.issues.some(i => i.rule === mutation.rule);
            const file = "fault-" + mutation.id + ".png";
            await page.screenshot({path:out + "/" + file,animations:"disabled"});
            probes.push({id:mutation.id,story,rule:mutation.rule,file,clean,applied,hit:!!applied && clean && hits.length > 0,detected});
          }
        } catch(error) {
          row.issues.push({rule:"render",message:error.message});
        }
      }
      await page.close();
    }
    await Promise.all(Array.from({length:3},worker));
    const failures = results.filter(r => r.issues.length);
    const missing = mutations.filter(m => !probes.some(p => p.id === m.id && p.hit));
    const order = (a,b) => (a.story + a.theme).localeCompare(b.story + b.theme);
    const data = { results:results.sort(order), probes:probes.sort(order), elapsedMs:Date.now()-start, expected:mutations.length };
    await writeFile(out + "/report.json",JSON.stringify(data,null,2));
    await report(out,data,patterns);
    await benchmark(out,results,probes);
    await checkBoard(browser,base,out);
    for (const r of failures) console.error(r.story,r.theme,r.issues.slice(0,3));
    for (const m of missing) console.error("Missed fault",m.id);
    if (failures.length || missing.length || !existsSync(out + "/index.html")) throw new Error("Design checks failed. See " + out);
  } finally {
    await server.close();
  }
}
