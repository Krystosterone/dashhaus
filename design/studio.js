// Both Studio surfaces use Storybook's IDs. Never derive them from display names.
export function cardId(skin, name) {
  return skin + "-cards-" + name.toLowerCase();
}

export function decisions(patterns, group) {
  return patterns.filter(p => p.consumers.some(name => cardId(p.skin, name) === group));
}

export function patternFor(patterns, skin, name) {
  const choices = patterns.filter(p => p.skin === skin);
  const exact = choices.find(p => p.id === name || p.id === skin + "-" + name);
  if (exact) return exact;
  const matches = choices.filter(p => p.id.startsWith(skin + "-" + name + "-"));
  if (matches.length === 1) return matches[0];
  throw new Error("Choose a pattern from " + choices.map(p => p.id).join(", "));
}

// A shared link only selects known card stories. Never load arbitrary paths in frames.
export function canvasStories(cards, saved) {
  const stories = new Set([...cards.values()].flat().map(s => s.id));
  return saved.filter(id => stories.has(id)).slice(0,12);
}

export function reviewTasks(stories, run) {
  const roles = [
    ["Visual review", "Compare hierarchy, alignment, repeated facts and the prominence of each action. Inspect both themes before reading measurements."],
    ["Interaction and accessibility", "Check accessible names, keyboard control, focus return, cancellation and failure. Inspect the narrowest width and unavailable state."]
  ];
  return roles.map(([role, task]) => ({
    run, role, task, stories,
    responses: stories.map(() => null),
    report: "Work independently. Fill responses in story order. Use an empty array for a checked example without findings, an array of findings with severity, observation and steps, or {skipped: reason}. Return the completed JSON."
  }));
}

// Do not convert missing work into a clean review or let one reviewer speak for both.
export function reconcile({tasks,results}, replies) {
  if (!results.length || tasks.length !== 2 || replies.length !== 2 || !tasks[0].run ||
      tasks[0].role === tasks[1].role || tasks[0].run !== tasks[1].run) throw new Error("Expected a report and two reviews.");
  const complete = tasks.map(task => {
    const response = replies.find(r => r.role === task.role && r.run === task.run);
    if (!response || !Array.isArray(response.responses) || response.responses.length !== results.length ||
      response.stories?.length !== results.length || task.stories.length !== results.length ||
      results.some((s,i) => !s.url || s.url !== task.stories[i]?.url || s.url !== response.stories[i]?.url)) {
      throw new Error("Missing or mismatched review from " + task.role);
    }
    return response;
  });
  const findings = [], skipped = [];
  const text = value => typeof value === "string" && value.trim();
  for (const [index,result] of results.entries()) {
    const example = {index,url:result.url};
    if (result.status === "unmeasured") throw new Error("Incomplete measurement at example " + (index + 1));
    if (result.issues?.length || result.status === "failed") findings.push({...example,role:"Studio",issues:result.issues});
    for (const {role,responses} of complete) {
      const answer = responses[index];
      if (text(answer?.skipped)) skipped.push({...example,role,reason:answer.skipped});
      else if (Array.isArray(answer) && answer.every(f => text(f?.severity) && text(f.observation) && text(f.steps))) {
        if (answer.length) findings.push({...example,role,issues:answer});
      } else throw new Error("Incomplete review from " + role + " at example " + (index + 1));
    }
  }
  return {examples:results.length,findings,skipped};
}
