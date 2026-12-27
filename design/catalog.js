/** One inventory for the live board, review report and browser checks. */
export function catalog(entries, skin) {
  const cards = new Map();
  const dashboards = [];
  for (const entry of Object.values(entries)) {
    if (entry.type !== "story") continue;
    if (entry.id.startsWith(skin + "-dashboards-examples--")) dashboards.push(entry);
    if (!entry.id.startsWith(skin + "-cards-")) continue;
    const group = entry.id.split("--")[0];
    if (!cards.has(group)) cards.set(group, []);
    cards.get(group).push(entry);
  }
  return { cards, dashboards };
}

export function storyUrl(id, theme, width, size) {
  const skin = id.split("-")[0];
  const globals = skin === "orb" ? "theme:" + theme : "finish:" + (theme === "light" ? "alloy" : "black");
  const params = new URLSearchParams({ id, viewMode: "story", globals });
  if (width && id.includes("-cards-")) params.set("args", "width:" + width + ";footprint:" + size.toLowerCase());
  return "iframe.html?" + params;
}
