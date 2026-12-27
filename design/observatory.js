/* global document, location, Option, history, MutationObserver, requestAnimationFrame */
import { canvasStories, decisions, reviewTasks } from "./studio.js";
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
  const allCards = new Map([...catalog(entries,"orb").cards,...catalog(entries,"field").cards]);
  let canvas = canvasStories(allCards, query.getAll("item"));
  let cleared;
  let started = false;
  const skinOf = id => id.startsWith("orb-") ? "Orb" : "Field";
  const fittedWidth = () => [360,320,280,260,200,174].find(w => w <= document.documentElement.clientWidth - 64) ?? 174;
  let fit = fittedWidth();
  globalThis.addEventListener("resize",() => {
    if (fit === fittedWidth()) return;
    fit = fittedWidth();
    if (fields.width.value === "auto") render();
  });
  // Canvas edits and navigation are recoverable with Back, including on shared links.
  globalThis.addEventListener("popstate",() => location.reload());
  const titleOf = id => entries[id].title.split("/").at(-1).replace(/([a-z])([A-Z])/g,"$1 $2");
  const button = (text, action) => {
    const node = document.createElement("button");
    node.textContent = text;
    node.onclick = action;
    return node;
  };
  const library = get("#items");
  const search = get("#lookup input");
  function options() {
    const {cards} = catalog(entries, fields.skin.value);
    fields.pattern.replaceChildren(...patternsFor().map(p => new Option(p.title, p.id)),
      new Option("Every card", "all"), new Option("Dashboards", "dashboards"), new Option("Canvas","canvas"),
      new Option("Review", "review"), ...[...cards].map(([id,group]) => new Option(titleOf(group[0].id),id)));
    get("#add").replaceChildren(...[...cards.values()].map(group => new Option(titleOf(group[0].id),group[0].id)));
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
    for (const id of canvas) params.append("item",id);
    for (const [k,v] of picks) params.set(k,v);
    if (started && String(params) !== location.search.slice(1)) history.pushState(null,"","?" + params);
    else history.replaceState(null,"","?" + params);
    started = true;
    get("#legend").textContent = descriptions[fields.layer.value] || "";
  }
  function navigate(mode) {
    fields.pattern.value = mode;
    fields.state.value = "";
    search.value = "";
    picks.clear();
    render();
    get("h1").focus({preventScroll:true});
    globalThis.scrollTo(0,0);
  }
  function add(...ids) {
    if (canvas.length + ids.length > 12) return;
    canvas.push(...ids);
    cleared = null;
    navigate("canvas");
    matrix.lastElementChild.querySelector("select").focus();
  }
  get("#insert").onclick = () => add(get("#add").value);
  get("#clear").onclick = () => {
    if (canvas.length) { cleared = canvas; canvas = []; }
    else if (cleared) { canvas = cleared; cleared = null; }
    navigate("canvas");
    get("#add").focus();
  };
  search.oninput = () => {
    for (const item of library.children) item.hidden = !item.textContent.toLowerCase().includes(search.value.toLowerCase());
    get("#empty").hidden = [...library.children].some(item => !item.hidden);
  };
  for (const tab of document.querySelectorAll("nav button")) {
    tab.onclick = () => navigate(tab.value === "patterns" ? patternsFor()[0].id : tab.value);
  }

  function render() {
    const {skin,pattern,state,theme:mainTheme} = Object.fromEntries([...fields].map(f => [f.name,f.value]));
    const width = fields.width.value === "auto" ? fit : Number(fields.width.value);
    const { cards, dashboards } = catalog(entries, skin);
    const current = patternsFor().find(p => p.id === pattern);
    const single = cards.get(pattern);
    const full = pattern === "dashboards";
    const custom = pattern === "canvas";
    const review = pattern === "review";
    const mode = current ? "patterns" : single ? "all" : pattern;
    const refs = references.filter(r => r.story.startsWith(skin + "-") && r.theme === mainTheme);
    for (const tab of document.querySelectorAll("nav button")) {
      if (tab.value === mode) tab.setAttribute("aria-current","page");
      else tab.removeAttribute("aria-current");
      if (tab.value === "canvas") tab.textContent = "Canvas" + (canvas.length ? " (" + canvas.length + ")" : "");
    }
    get("#editor").hidden = !custom;
    get("#insert").disabled = canvas.length >= 12;
    get("#clear").disabled = !canvas.length && !cleared;
    get("#clear").textContent = !canvas.length && cleared ? "Restore canvas" : "Clear canvas";
    get("#reset").hidden = custom || review;
    fields.size.options[2].disabled = skin === "field" || (custom && canvas.some(id => id.startsWith("field-")));
    if (fields.size.options[2].disabled && fields.size.selectedIndex === 2) fields.size.selectedIndex = 0;
    const size = fields.size.value;
    get("#insert").textContent = canvas.length >= 12 ? "Canvas full" : "Add";
    get("#choose").firstChild.textContent = current ? "Pattern" : "View";
    get("#lookup").hidden = !!current;
    library.replaceChildren();
    const entry = (title,key,count) => {
      const b = button(title,() => navigate(key));
      if (pattern === key) b.setAttribute("aria-current","true");
      const small = document.createElement("small");
      small.textContent = count;
      b.append(small);
      library.append(b);
    };
    if (current) {
      for (const p of patternsFor()) entry(p.title,p.id,p.examples.length);
    } else {
      entry("Every card","all",cards.size);
      for (const [id,group] of cards) entry(titleOf(group[0].id),id,group.length);
    }
    search.oninput();
    for (const field of [fields.width, fields.size]) field.disabled = full || review;
    fields.state.disabled = full || custom || review || !!single;
    fields.layer.querySelector('[value="pattern"]').disabled = !current;
    if (!current && fields.layer.value === "pattern") fields.layer.value = "";
    save();
    document.documentElement.dataset.theme = mainTheme;
    get("#compare").textContent = paired ? "Single theme" : "Compare themes";
    get("#compare").setAttribute("aria-pressed",String(paired));
    const ids = current?.examples ?? (full ? dashboards.map(d => d.id) : custom ? canvas : review ? refs.map(r => r.story)
      : single ? single.map(s => s.id) : [...cards.values()].map(group => group[0].id));
    const heading = current?.title ?? (single ? titleOf(single[0].id) : full ? "Dashboards" : custom ? "Canvas" : review ? "Reference review" : "Every card");
    document.title = heading + " · Dashhaus Studio";
    get("h1").textContent = heading;
    get("#meaning").textContent = current?.meaning ?? (full ? "Inspect each dashboard at its native width."
      : custom ? "Arrange up to 12 live examples. Share the URL to restore their starting states."
      : review ? "Compare live stories with saved captures. The live clock and fonts can differ. Use the design check for exact comparisons."
      : single ? single.length + " stories. Add any state to the canvas to compare it with another card."
      : "Compare the same state across the skin.");
    get("#brief details").hidden = !current;
    if (current) {
      get("#rule").textContent = current.rule;
      get("#why").textContent = current.decision + " · " + current.reference;
      get("#avoid").textContent = "Avoid — " + current.counterexample;
      get("#spec").href = skin + ".md";
    }
    const related = get("#related");
    related.replaceChildren();
    if (single) {
      for (const p of decisions(patterns,pattern)) related.append(button(p.title, () => navigate(p.id)));
    }
    if (current) {
      const consumers = current.consumers.map(c => cards.get(skin + "-cards-" + c.toLowerCase())?.[0]).filter(Boolean);
      const list = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = consumers.length + " cards use this pattern";
      list.append(summary);
      for (const c of consumers) list.append(button(titleOf(c.id), () => navigate(c.id.split("--")[0])));
      related.append(list);
    }
    const samples = custom ? ids : [...new Set(ids.map(id => !fields.state.disabled && state && cards.has(id.split("--")[0]) ? id.split("--")[0] + "--" + state : id))];
    // Keep the multi-size collections after the live, single-card examples.
    if (current) samples.sort((a,b) => Number(a.endsWith("--sizes")) - Number(b.endsWith("--sizes")));
    matrix.style.setProperty("--width", full ? "100%" : review ? "520px" : Number(width) + 36 + "px");
    matrix.replaceChildren();
    matrix.classList.toggle("paired",paired);
    const runs = [];
    const exportButton = get("#export");
    get("#notice").textContent = "";
    let exporting = false;
    exportButton.textContent = "Export review";
    exportButton.disabled = !samples.length;
    get("#export").onclick = () => {
      if (runs.some(r => r.status === "unmeasured")) {
        exporting = true;
        exportButton.disabled = true;
        exportButton.textContent = "Measuring…";
        for (const frame of matrix.querySelectorAll("iframe")) frame.loading = "eager";
        return;
      }
      const tasks = reviewTasks(runs.map(({story, theme, url}) => ({story, theme, url})),String(Date.now()));
      const payload = { workspace:location.href, tasks, results:runs };
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}));
      link.download = "dashhaus-" + pattern + ".json";
      link.click();
      get("#notice").textContent = "Exported " + link.download + " with measurements and two review tasks.";
      setTimeout(() => URL.revokeObjectURL(link.href),1000);
    };
    function totals() {
      const n = matrix.querySelectorAll("article").length;
      const ready = matrix.querySelectorAll("[data-count]").length;
      const errors = [...matrix.querySelectorAll("[data-count]")].reduce((sum,el) => sum + Number(el.dataset.count),0);
      if (exporting && ready === n) {
        exporting = false;
        exportButton.disabled = false;
        exportButton.textContent = "Export review";
        exportButton.click();
      }
      const text = !n ? "Add a card to start a comparison." : ready < n ? "Measured " + ready + " of " + n + " examples" : n + " examples checked · " + errors + (errors === 1 ? " finding" : " findings");
      if (get("#status").textContent !== text) get("#status").textContent = text;
    }
    const themes = paired ? [mainTheme, mainTheme === "light" ? "dark" : "light"] : [mainTheme];
    for (const [index,id] of samples.entries()) for (const theme of themes) {
      const item = get("#sample").content.firstElementChild.cloneNode(true);
      const choices = full ? dashboards : allCards.get(id.split("--")[0]) ?? [entries[id]];
      const select = item.querySelector("select");
      const title = (custom ? skinOf(id) + " · " : "") + titleOf(id);
      item.querySelector("span").textContent = title;
      select.setAttribute("aria-label", title + " story");
      select.replaceChildren(...choices.map(s => new Option(s.name,s.id)));
      const pick = "pick." + id + "." + theme;
      select.disabled = review;
      const actions = item.querySelector(".actions");
      if (custom) {
        const move = (offset) => {
          const other = index + offset;
          [canvas[index],canvas[other]] = [canvas[other],canvas[index]];
          render();
          matrix.children[other * themes.length + themes.indexOf(theme)].querySelector("select").focus();
        };
        const earlier = button("Earlier",() => move(-1));
        const later = button("Later",() => move(1));
        earlier.disabled = index === 0;
        later.disabled = index === samples.length - 1;
        const duplicate = button("Duplicate",() => add(select.value));
        duplicate.disabled = canvas.length >= 12;
        actions.append(earlier,later,duplicate,button("Remove",() => {
          canvas.splice(index,1);
          render();
          (matrix.querySelector("select") ?? get("#add")).focus();
        }));
      } else if (cards.has(id.split("--")[0])) {
        const pin = button(canvas.length >= 12 ? "Canvas full" : "Add to canvas",() => add(select.value));
        pin.disabled = canvas.length >= 12;
        actions.append(pin);
        const other = button("Compare skins",() => add(select.value,counterpart()));
        const counterpart = () => select.value.replace(/^(orb|field)-/, skin === "orb" ? "field-" : "orb-");
        item.updateComparison = () => {
          other.hidden = !entries[counterpart()];
          other.disabled = canvas.length > 10;
        };
        actions.append(other);
      }
      const run = {};
      runs.push(run);
      const selected = picks.get(pick) ?? picks.get("pick." + id);
      select.value = !custom && !review && choices.some(s => s.id === selected) ? selected : id;
      if (paired) {
        const names = skinOf(id) === "Orb" ? ["Light","Dark"] : ["Alloy","Black"];
        item.querySelector("span").textContent += " · " + names[theme === "light" ? 0 : 1];
      }
      const frame = item.querySelector("iframe");
      frame.loading = "lazy";
      const output = item.querySelector(".metrics");
      function open() {
        const key = select.value;
        item.updateComparison?.();
        frame.style.opacity = "0";
        Object.assign(run,{story:key,theme,status:"unmeasured",issues:null,metrics:null});
        delete output.dataset.count;
        output.removeAttribute("data-error");
        frame.title = item.querySelector("span").textContent + " · " + entries[key].name + " · " + (index + 1);
        item.querySelector(".frame").setAttribute("aria-label",frame.title);
        const large = !key.includes("-cards-") || /--(all-states|sizes|footprints|worst-case|details|compact)/.test(key);
        frame.width = review ? 520 : full ? (/wall/.test(key) ? 1500 : /tablet/.test(key) ? 1060 : 430) : Number(width) + 36;
        if (!review && key.endsWith("--sizes")) frame.width = 512;
        frame.height = review ? (large || key.endsWith("--compact") ? 940 : 320) : full ? 820 : large ? 540 : ({Compact:125,Standard:196,Featured:330})[size];
        output.textContent = "Loading…";
        const ref = references.find(r => r.story === key && r.theme === theme);
        item.querySelector("details").hidden = !ref;
        item.querySelector("details").open = review && !!ref;
        run.reference = ref ?? null;
        if (ref) {
          item.querySelector("summary").textContent = ref.status + " · " + ref.revision + " · original story size";
          item.querySelector("img").src = "references/" + ref.file;
          item.querySelector("img").alt = frame.title + " reference";
        }
        frame.onload = () => {
          const doc = frame.contentDocument;
          const root = doc.querySelector("#storybook-root");
          function unavailable() {
            run.status = "failed";
            run.issues = [{rule:"render",message:"Story unavailable"}];
            output.textContent = "Story unavailable. Open Inspect to see the error.";
            output.dataset.count = "1";
            output.setAttribute("data-error","");
            totals();
          }
          if (!root) { unavailable(); return; }
          const timer = setTimeout(() => {
            if (item.isConnected && doc === frame.contentDocument && run.status === "unmeasured") unavailable();
          },20000);
          let queued = false;
          const refresh = () => {
            queued = false;
            if (!item.isConnected || doc !== frame.contentDocument) return;
            if (doc.body.matches(".sb-show-errordisplay,.sb-show-nopreview")) { unavailable(); return; }
            if (!root.children.length) { output.textContent = "Waiting for the story…"; return; }
            clearTimeout(timer);
            frame.style.opacity = "1";
            const issues = inspectDesign(doc, custom ? patterns : patternsFor());
            watch.disconnect();
            overlay(doc, fields.layer.value, current?.selector);
            observe();
            const dialog = doc.querySelector("dialog[open]");
            const box = (dialog ?? doc.querySelector(".hd,.fd-module"))?.getBoundingClientRect();
            const count = doc.querySelectorAll(".hd,.fd-module").length;
            const metrics = !dialog && count > 1 ? count + " cards" : box && !full ? (dialog ? "Details · " : "") + Math.round(box.width) + " × " + Math.round(box.height) + " px" : "Story";
            Object.assign(run,{status:"measured",issues,metrics});
            output.dataset.count = issues.length;
            totals();
            output.toggleAttribute("data-error", !!issues.length);
            const clipped = frame.clientWidth > frame.parentElement.clientWidth;
            output.textContent = [metrics + (clipped ? " · Scroll horizontally for full width" : ""), ...issues.map(i => i.message)].join("\n");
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
        frame.src = "../" + storyUrl(key, theme, review ? undefined : width, size);
        run.url = new URL(frame.getAttribute("src"),location.href).href;
        item.querySelector("a").href = frame.src;
      }
      select.onchange = () => {
        if (custom) {
          canvas[index] = select.value;
          render();
          matrix.children[index * themes.length + themes.indexOf(theme)].querySelector("select").focus();
          return;
        }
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
  function change(event) {
    if ([fields.skin,fields.pattern,fields.state].includes(event.target)) picks.clear();
    if (event.target === fields.skin) {
      const mode = fields.pattern.value;
      // The skin selects the catalogue. A canvas can contain cards from both skins.
      search.value = "";
      options();
      if (["all","dashboards","review","canvas"].includes(mode)) fields.pattern.value = mode;
    }
    if (event.target === fields.pattern) {
      search.value = "";
      fields.state.value = "";
    }
    if (event.target === fields.layer) {
      save();
      for (const item of matrix.children) item.refresh?.();
    } else render();
  }
  settings.onchange = fields.skin.onchange = fields.pattern.onchange = change;
  get("#filters").onclick = () => get("#filters").setAttribute("aria-expanded", String(settings.classList.toggle("expanded")));
  get("#compare").onclick = () => { paired = !paired; render(); };
  get("#reset").onclick = () => { picks.clear(); fields.state.value = ""; render(); };
  render();
}
start().catch(error => { get("#status").textContent = error.message + ". Reload Studio to try again."; });
