import { appendFile, writeFile } from "node:fs/promises";

const roles = {
  "Art direction":"Where do rhythm, balance or emphasis break at a glance?",
  "Design systems":"Which equivalent controls use a different surface or state cue?",
  Interaction:"Trace each action into Details. Can the user cancel, retry and recover?",
  Information:"Which facts compete, repeat or disappear when space runs out?",
  Accessibility:"Check labels, focus, touch targets, contrast and announcements in the live story.",
  "Adversarial review":"Try long content, missing readings and rapid state changes on the narrowest card."
};

const escape = value => String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const image = (file,alt) => `<a href="${escape(file)}"><img loading="lazy" src="${escape(file)}" alt="${escape(alt)}"></a>`;
const heading = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dashhaus design review</title><style>
body{margin:auto;max-width:1180px;padding:4vw;background:#141617;color:#f4f4ee;font:16px/1.5 system-ui}
h1,h2{letter-spacing:-.03em}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,335px),1fr));gap:24px}
figure{margin:0}img{width:100%;height:auto}figcaption,p{margin:8px 0;color:#ccc}a,summary{color:#bcf7c2;cursor:pointer}
summary{padding:12px 0}li{margin-bottom:8px}small{font:14px monospace}details{border-top:1px solid #555;margin:10px 0}
</style>`;

export async function report(out,{results,probes,elapsedMs,expected},patterns) {
  const count = results.filter(r => r.issues.length).length;
  const changed = results.filter(r => r.changed);
  const summary = [
    results.length + " renders in " + (elapsedMs/1000).toFixed(1) + " s",
    count + " renders with findings",
    probes.filter(p => p.hit).length + "/" + expected + " faults detected",
    probes.filter(p => !p.clean).length + " failing clean controls",
    changed.length + " changed reference images"
  ].join(" · ");
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, "## Design review\n" + summary + "\n\nDownload the design-review artifact and open index.html.\n");
  const gallery = rows => "<section>" + rows.filter(r => r.file).map(r => `<figure><figcaption>${escape(r.story)} · ${r.theme}</figcaption>${image(r.file,r.story)}</figure>`).join("") + "</section>";
  const evidence = results.filter(r => r.file);
  const brief = Object.entries(roles).map(([role,q]) => `<li><b>${role}</b> — ${q}</li>`).join("");
  await writeFile(out + "/jury.html",heading + `<h1>Independent review</h1><ul>${brief}</ul>
    <p>Record the role, story, severity, observable symptom, impact and reproduction steps for each finding. Specify any untested interactions.</p>
    ${gallery(evidence)}</html>`);
  const pairs = changed.map(r => `<h3>${escape(r.story)} · ${r.theme}</h3><section><figure>Reference${image(r.before,"Reference")}</figure><figure>Current${image(r.file,"Current")}</figure></section>`).join("");
  const issues = results.flatMap(r => r.issues.map(i => `<li>${escape(r.story)} · ${r.theme} — ${escape(i.rule)} — ${escape(i.message)}</li>`)).join("");
  const families = patterns.map(p => `<details><summary>${escape(p.skin + " / " + p.title)} · ${escape(p.decision)}</summary>
    <p>${escape(p.rule)}</p>${gallery(evidence.filter(r => p.examples.includes(r.story)))}</details>`).join("");
  const faults = probes.map(p => `<details><summary>${p.hit ? "Detected" : "Missed"} · ${escape(p.id)}</summary>
    <p>${escape(p.rule)} · ${escape(p.story)}</p><section>${image(results.find(r => r.story===p.story && r.theme==="dark")?.file || p.file,"Control")}${image(p.file,"Injected failure")}</section></details>`).join("");
  await writeFile(out + "/index.html",heading + `<h1>Design review</h1><p>${summary}</p>
    <a href="jury.html">Independent review packet</a> · <a href="blind/index.html">Blind comparison</a> · <a href="report.json">Measurements</a>
    <p>Visual review is separate. A changed image requires inspection. Text, geometry and fault results below come from Chromium.</p>
    ${issues ? "<h2>Findings</h2><ul>" + issues + "</ul>" : ""}
    ${pairs ? "<h2>Changed references</h2>" + pairs : ""}
    <h2>Patterns</h2>${families}<h2>Dashboards</h2>${gallery(evidence.filter(r => r.story.includes("-dashboards-")))}
    <h2>Fault injection</h2>${faults}</html>`);
}
