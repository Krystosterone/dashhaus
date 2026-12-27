/**
 * A skin's design decisions, read from the spec that owns them (spec/<skin>.md). A decision is one bullet: its bold
 * lead, its ID, then its own paragraph; the bullets under it are detail for whoever edits the skin.
 */
const DECISION = /^ *- \*\*(.+?)\*\* \(([A-Z]+-D\d{2})\) (.+)$/;
const plain = text => text.replace(/\*\*|`/g,"").replace(/\[([^\]]+)\]\([^)]*\)/g,"$1").replace(/[.:]$/,"");

export function decisionsIn(markdown) {
  const rules = new Map();
  for (const line of markdown.split("\n")) {
    const [, lead, id, text] = line.match(DECISION) ?? [];
    if (!id) continue;
    if (rules.has(id)) throw new Error("Two rules are tagged " + id);
    rules.set(id,{meaning:plain(lead) + ".",rule:plain(text) + "."});
  }
  return rules;
}

/** The rows of the spec's "What you see, what it means" table, in its own markdown. The site draws them. */
export function signsIn(markdown) {
  const section = markdown.split(/^(?=## )/m).find(s => s.startsWith("## What you see, what it means\n")) ?? "";
  const rows = section.split("\n").filter(line => line.startsWith("| ")).slice(2)
    .map(line => line.slice(2,-2).split(" | "));
  if (!rows.length || rows.some(row => row.length !== 3)) throw new Error("The spec has no complete table of what each sign means.");
  return rows.map(([sign, meaning, example]) => ({sign,meaning,example}));
}

/** The patterns with their rules beside their evidence. `specs` holds each skin's markdown by name. */
export function withRules(patterns, specs) {
  const rules = Object.fromEntries(Object.entries(specs).map(([skin, markdown]) => [skin,decisionsIn(markdown)]));
  return patterns.map(p => {
    const owned = rules[p.skin]?.get(p.decision);
    // Field's rules move to spec/field.md next; until then its patterns carry their own.
    if (!owned && !p.rule) throw new Error(p.decision + " has no rule in spec/" + p.skin + ".md");
    return {...p,...owned};
  });
}
