import { catalog } from "../../design/catalog.js";
import { cardId, patternFor } from "../../design/studio.js";

export function plan(entries, patterns, references, command, targets, flags, impacts = []) {
  const {pattern, state, width, size, theme, matrix, against} = flags;
  const review = command === "review";
  const audit = command === "audit";
  const valid = {inspect:1, compare:2, audit:1, review:0};
  if (!Object.hasOwn(valid,command) || (command === "compare" ? targets.length < (impacts.length ? 1 : 2) : targets.length !== valid[command])) {
    throw new Error("Invalid command or target count. Run npm run studio -- --help.");
  }
  if (pattern && !audit) throw new Error("--pattern requires audit");
  if (against && !review) throw new Error("--against requires review");
  if (review && (state || width || size || matrix)) throw new Error("Review uses each reference's original layout.");
  if (width && (matrix || !/^\d+$/.test(width) || +width < 160 || +width > 640)) throw new Error("Choose --width 160 to 640 or --matrix.");
  if (theme && !["light","dark"].includes(theme)) throw new Error("Choose light or dark.");
  if (size && !["compact","standard","featured"].includes(size)) throw new Error("Unknown footprint.");
  const ids = new Set();
  const skinCards = skin => {
    if (!["orb","field"].includes(skin)) throw new Error("Choose orb or field.");
    if (skin === "field" && size === "featured") throw new Error("Field has no featured footprint.");
    return catalog(entries,skin).cards;
  };
  if (review) {
    for (const r of references) if (!theme || r.theme === theme) ids.add(r.story);
  } else if (audit) {
    const skin = targets[0];
    const cards = skinCards(skin);
    const contract = pattern && patternFor(patterns,skin,pattern);
    if (contract && !state) for (const id of contract.examples) ids.add(id);
    const groups = contract ? contract.consumers.map(name => cardId(skin,name)) : cards.keys();
    for (const group of groups) {
      if (!cards.has(group)) throw new Error("Missing card " + group);
      if (state) ids.add(group + "--" + state);
      else if (contract) {
        if (!contract.examples.some(id => id.startsWith(group + "--"))) ids.add(cards.get(group)[0].id);
      } else {
        for (const entry of cards.get(group)) ids.add(entry.id);
      }
    }
  } else {
    const addCard = target => {
      const [skin, name, example, ...rest] = target.split("/");
      const group = cardId(skin,name ?? "");
      const stories = skinCards(skin).get(group);
      if (!stories || rest.length || (example && state)) throw new Error("Use skin/card[/state] or skin/card --state name. Unknown target " + target);
      ids.add(state || example ? group + "--" + (state || example) : stories[0].id);
    };
    for (const target of targets) {
      const shared = impacts.find(row => target === row.skin + "/shared/" + row.part);
      if (!shared) { addCard(target); continue; }
      const {skin, consumers, evidence} = shared;
      const cards = skinCards(skin);
      for (const name of consumers) {
        addCard(skin + "/" + name);
        // A conditional part can live only in a detail variant, as with Dyson's heat target.
        if (!state) for (const story of cards.get(cardId(skin,name))) {
          if (/--(all-states$|details(?:-|$))/.test(story.id)) ids.add(story.id);
        }
      }
      // The library has no card for page furniture. Exercise the corresponding compositions.
      const groups = new Set(evidence.filter(row => !row.consumer).map(row => row.file.split("/")[3]));
      const prefixes = [];
      if (groups.has("bundles")) prefixes.push(skin + "-bundles--");
      if (groups.has("dashboards")) prefixes.push(skin + "-dashboards-examples--");
      if (groups.has("lovelace")) prefixes.push(skin + "-dashboards-lovelace-card--");
      for (const prefix of prefixes) {
        const examples = Object.values(entries).filter(e => e.type === "story" && e.id.startsWith(prefix));
        if (!examples.length) throw new Error("Missing stories for " + prefix);
        for (const e of examples) ids.add(e.id);
      }
      if (!consumers.length && !prefixes.length) throw new Error("No examples for " + target + ". Inspect its impact evidence.");
    }
  }
  if (!ids.size) throw new Error("No matching examples.");
  const queue = [];
  for (const story of ids) {
    if (entries[story]?.type !== "story" || !/^[a-z0-9-]+$/.test(story)) throw new Error("Missing story " + story);
    for (const look of theme ? [theme] : ["dark","light"]) {
      if (review && !references.some(r => r.story === story && r.theme === look)) continue;
      const fixed = review || !story.includes("-cards-") || /--(details|sizes|footprints|compact|all-states|worst-case)/.test(story);
      const widths = fixed ? [undefined] : matrix ? [200,260,320,360,400,464] : [Number(width ?? 360)];
      for (const w of widths) queue.push({story, theme:look, width:w, size:w ? size ?? "standard" : undefined});
    }
  }
  return queue;
}
