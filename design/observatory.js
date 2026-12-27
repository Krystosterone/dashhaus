/* global document, location, Option, history, MutationObserver, requestAnimationFrame */
import { catalog, storyUrl } from "./catalog.js";
import { overlay } from "./overlay.js";
import { inspectDesign } from "./geometry.js";

const get = selector => document.querySelector(selector);
const settings = get("form");
const fields = settings.elements;
const matrix = get("#matrix");
const query = new URLSearchParams(location.search);
let paired = query.get("paired") === "1";
const picks = new Map([...query].filter(([k]) => k.startsWith("pick.")));
const descriptions = {
  axes:"Vertical lines mark left edges. Horizontal lines mark centres.",
  base:"A line marks each estimated text baseline.",
  targets:"Outlines include stretched hit areas. Overlapping controls can take part of that area.",
  repeat:"Matching visible words share an outline. Repetition can be intentional.",
  type:"Labels show font size and weight.",
  space:"Shading shows padding in CSS pixels.",
  attention:"Labels identify severity or type size.",
  pattern:"Outlines mark elements using this pattern.",
  surfaces:"Labels distinguish raised surfaces, insets and flat surfaces."
};
const json = async path => {
  const response = await fetch(path);
  if (!response.ok) throw new Error("Cannot load " + path);
  return response.json();
};

async function start() {
  const [{entries}, patterns, references] = await Promise.all([json("../index.json"), json("patterns.json"), json("references.json")]);
  function restore(field) {
    const value = query.get(field.name);
    if ([...field.options].some(option => option.value === value)) field.value = value;
  }
  [...fields].filter(field => field.options).forEach(restore);
  const patternsFor = () => patterns.filter(p => p.skin === fields.skin.value);
  function options() {
    fields.pattern.replaceChildren(...patternsFor().map(p => new Option(p.title, p.id)),
      new Option("Every card", "all"), new Option("Dashboards", "dashboards"));
    const field = fields.skin.value === "field";
    fields.size.options[2].disabled = field;
    if (field && fields.size.selectedIndex === 2) fields.size.selectedIndex = 0;
    fields.theme.options[0].text = field ? "Black" : "Dark";
    fields.theme.options[1].text = field ? "Alloy" : "Light";
  }
  options();
  restore(fields.pattern);

  function save() {
    const params = new URLSearchParams([...fields].filter(f => f.name).map(f => [f.name, f.value]));
    if (paired) params.set("paired","1");
    for (const [k,v] of picks) params.set(k,v);
    history.replaceState(null,"","?" + params);
    get("#legend").textContent = descriptions[fields.layer.value] || "";
  }
  function render() {
    const values = Object.fromEntries([...fields].map(field => [field.name,field.value]));
    save();
    const {skin,pattern,state,width,size,theme:mainTheme} = values;
    document.documentElement.dataset.theme = mainTheme;
    get("#compare").textContent = paired ? "Single theme" : "Compare themes";
    get("#compare").setAttribute("aria-pressed",String(paired));
    const { cards, dashboards } = catalog(entries, skin);
    const current = patternsFor().find(p => p.id === pattern);
    const full = pattern === "dashboards";
    for (const field of [fields.width, fields.size, fields.state]) field.disabled = full;
    const ids = current?.examples ?? (full ? dashboards.map(d => d.id) : [...cards.values()].map(group => group[0].id));
    get("h1").textContent = current?.title ?? (full ? "Dashboards" : "Every card");
    get("#meaning").textContent = current?.meaning ?? (full ? "Inspect the complete dashboard at its native width." : "Compare the same state across the skin.");
    get("#rule").textContent = current?.rule ?? "Check identity, action and emphasis at a glance.";
    get("#brief details").hidden = !current;
    if (current) {
      get("#why").textContent = current.decision + " · " + current.reference;
      get("#avoid").textContent = "Avoid — " + current.counterexample;
      get("#spec").href = skin + ".md";
    }
    const samples = [...new Set(ids.map(id => state && id.includes("-cards-") ? id.split("--")[0] + "--" + state : id))];
    matrix.style.setProperty("--width", full ? "100%" : Number(width) + 36 + "px");
    matrix.replaceChildren();
    matrix.classList.toggle("paired",paired);
    function totals() {
      const n = matrix.querySelectorAll("article").length;
      const ready = matrix.querySelectorAll("[data-count]").length;
      const errors = [...matrix.querySelectorAll("[data-count]")].reduce((sum,el) => sum + Number(el.dataset.count),0);
      const text = ready + " of " + n + " examples measured · " + errors + (errors === 1 ? " finding" : " findings");
      if (get("#status").textContent !== text) get("#status").textContent = text;
    }
    const themes = paired ? [mainTheme, mainTheme === "light" ? "dark" : "light"] : [mainTheme];
    for (const id of samples) for (const theme of themes) {
      const item = get("#sample").content.firstElementChild.cloneNode(true);
      const choices = full ? dashboards : cards.get(id.split("--")[0]) ?? [entries[id]];
      const select = item.querySelector("select");
      const title = entries[id].title.split("/").at(-1);
      item.querySelector("span").textContent = title;
      select.setAttribute("aria-label", title + " story");
      select.replaceChildren(...choices.map(s => new Option(s.name,s.id)));
      const pick = "pick." + id + "." + theme;
      const selected = picks.get(pick) ?? picks.get("pick." + id);
      select.value = choices.some(s => s.id === selected) ? selected : id;
      if (paired) item.querySelector("span").textContent += " · " + [...fields.theme.options].find(o => o.value === theme).text;
      const frame = item.querySelector("iframe");
      frame.loading = "lazy";
      const output = item.querySelector(".metrics");
      function open() {
        const key = select.value;
        delete output.dataset.count;
        output.removeAttribute("data-error");
        frame.title = item.querySelector("span").textContent + " · " + entries[key].name + " · " + (samples.indexOf(id) + 1);
        item.querySelector(".frame").setAttribute("aria-label",frame.title);
        const large = !key.includes("-cards-") || /--(all-states|sizes|footprints|worst-case|details)/.test(key);
        frame.width = full ? (/wall/.test(key) ? 1500 : /tablet/.test(key) ? 1060 : 430) : Number(width) + 36;
        frame.height = full ? 820 : large ? 540 : ({Compact:125,Standard:196,Featured:330})[size];
        output.textContent = "Loading…";
        const ref = references.find(r => r.story === key && r.theme === theme);
        item.querySelector("details").hidden = !ref;
        if (ref) {
          item.querySelector("summary").textContent = ref.status + " · " + ref.revision + " · original story size";
          item.querySelector("img").src = "references/" + ref.file;
          item.querySelector("img").alt = frame.title + " reference";
        }
        frame.onload = () => {
          const doc = frame.contentDocument;
          const root = doc.querySelector("#storybook-root");
          if (!root) { output.textContent = "Story unavailable"; output.dataset.count = "1"; totals(); return; }
          let queued = false;
          const refresh = () => {
            queued = false;
            if (!item.isConnected || doc !== frame.contentDocument) return;
            if (!root.children.length) { output.textContent = "Waiting for the story…"; return; }
            const issues = inspectDesign(doc, patternsFor());
            watch.disconnect();
            overlay(doc, fields.layer.value, current?.selector);
            observe();
            const dialog = doc.querySelector("dialog[open]");
            const box = (dialog ?? doc.querySelector(".hd,.fd-module"))?.getBoundingClientRect();
            const metrics = box && !full ? (dialog ? "Details · " : "") + Math.round(box.width) + " × " + Math.round(box.height) + " px" : "Story";
            output.dataset.count = issues.length;
            totals();
            output.toggleAttribute("data-error", !!issues.length);
            output.textContent = [metrics, ...issues.map(i => i.message)].join("\n");
          };
          const update = () => {
            if (!queued) requestAnimationFrame(refresh);
            queued = true;
          };
          const watch = new MutationObserver(update);
          const observe = () => watch.observe(doc.body, {childList:true,subtree:true,attributes:true,characterData:true});
          observe();
          doc.defaultView.addEventListener("resize", update);
          doc.defaultView.addEventListener("scroll",update,true);
          doc.addEventListener("transitionend",update);
          doc.addEventListener("animationend",update);
          doc.fonts.ready.then(update);
          item.refresh = update;
          update();
        };
        frame.src = "../" + storyUrl(key, theme, width, size);
        item.querySelector("a").href = frame.src;
      }
      select.onchange = () => {
        picks.set(paired ? pick : "pick." + id, select.value);
        if (!paired) for (const suffix of [".light",".dark"]) picks.delete("pick." + id + suffix);
        save();
        open();
        totals();
      };
      open();
      matrix.append(item);
    }
    totals();
  }
  settings.onchange = event => {
    if ([fields.skin,fields.pattern,fields.state].includes(event.target)) picks.clear();
    if (event.target === fields.skin) options();
    if (event.target === fields.layer) {
      save();
      for (const item of matrix.children) item.refresh?.();
    } else render();
  };
  get("#filters").onclick = () => get("#filters").setAttribute("aria-expanded", String(settings.classList.toggle("expanded")));
  get("#compare").onclick = () => { paired = !paired; render(); };
  get("#reset").onclick = () => { picks.clear(); render(); };
  render();
}
start().catch(error => { get("#status").textContent = error.message; });
