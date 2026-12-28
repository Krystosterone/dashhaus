/**
 * Measures drawn cards against the geometry their skin's spec and shared CSS already promise, and reports each miss.
 * `inspectDesign` runs in a page: it only reads, so a MutationObserver may call it, and it uses nothing outside itself,
 * so Playwright can send it as source (`page.locator("#storybook-root").evaluate(inspectDesign, patterns)`).
 * Let entrances settle and fonts load first: a sheet still scaling in measures as it is drawn at that moment.
 */

/** Every rule the inspector can report. mutations.js seeds each one with at least one fault. */
export const GEOMETRY_RULES = [
  "orb-caption-clipping",
  "orb-reading-hierarchy",
  "orb-name-alignment",
  "orb-state-type",
  "orb-function-tone",
  "orb-warning-alignment",
  "orb-warning-shape",
  "orb-compact-warning",
  "orb-readout-target",
  "orb-accessory-centring",
  "orb-stepper-alignment",
  "orb-control-centring",
  "orb-action-present",
  "orb-disabled-treatment",
  "orb-unavailable-treatment",
  "orb-alarm-timer-alignment",
  "orb-details-state-once",
  "field-row-size",
  "field-primary-key",
  "field-warning-alignment",
  "field-legend-clearance",
  "field-figure-axis",
  "field-whole-figure",
  "field-alert-copy",
  "field-blank-reason",
  "field-pictogram-centring",
  "field-key-centring",
  "field-action-present",
  "field-disabled-treatment",
];

/**
 * @param root the element, shadow root or document to inspect; it may belong to another frame.
 * @param patterns contract records `{ id, skin, selector }`. Their skins choose which checks run (none given: all), and
 *   the first record of that skin whose selector holds the element is the issue's `contract`. They never switch a
 *   single rule off, so a renamed record can't silence a check.
 * @returns `{ rule, message, selector, actual, expected, contract }[]`, empty when everything drawn keeps its rules.
 */
export function inspectDesign(root, patterns = []) {
  const doc = root.ownerDocument ?? root;
  const view = doc.defaultView;
  /** Chromium snaps boxes to device pixels, so half a pixel is alignment and anything past it is not. */
  const TOLERANCE = 0.5;
  const issues = [];

  /* ---------- Reading the page ---------- */

  // A deployed Lovelace card draws in a shadow root, which querySelectorAll doesn't enter.
  const scopes = [root];
  for (let i = 0; i < scopes.length; i++) {
    for (const el of scopes[i].querySelectorAll("*")) if (el.shadowRoot) scopes.push(el.shadowRoot);
  }
  const all = (selector) => scopes.flatMap((scope) => [...scope.querySelectorAll(selector)]);
  const css = (el, pseudo) => view.getComputedStyle(el, pseudo);
  const box = (el) => {
    const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
    return { left, right, top, bottom, width, height, x: (left + right) / 2, y: (top + bottom) / 2 };
  };
  /** Drawn for the eye: not hidden here or above, and not the 1 px box of a screen reader's own words. */
  const shown = (el) => {
    if (!el?.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
    const { width, height } = el.getBoundingClientRect();
    return width > 1 && height > 1;
  };
  const drawn = (selector) => all(selector).filter(shown);
  /** The extent of what an element draws inside itself, which its own box (a grid column) may be wider than. */
  const content = (el) => {
    const range = doc.createRange();
    range.selectNodeContents(el);
    const outer = box(el);
    const inner = range.getBoundingClientRect();
    const left = Math.max(outer.left, inner.left);
    const right = Math.min(outer.right, inner.right);
    return { left, right, x: (left + right) / 2 };
  };
  /** What an element says to the eye: words it holds for another width, or for a screen reader, don't count. */
  const words = (el) => {
    const walker = doc.createTreeWalker(el, view.NodeFilter.SHOW_TEXT);
    let said = "";
    for (let node = walker.nextNode(); node; node = walker.nextNode()) if (shown(node.parentElement)) said += node.data;
    return said.replace(/\s+/g, " ").trim();
  };
  const px = (n) => `${+n.toFixed(2)}px`;
  const off = (n, by = TOLERANCE) => Math.abs(n) > by + 0.01;
  const alpha = (color) => {
    if (color === "transparent") return 0;
    const value = color.match(/\/\s*([\d.]+%?)\s*\)$/)?.[1] ?? color.match(/^rgba\((?:[^,]+,){3}\s*([\d.]+)\)$/)?.[1];
    return value == null ? 1 : parseFloat(value) / (value.endsWith("%") ? 100 : 1);
  };
  const filled = (style) => alpha(style.backgroundColor) > 0;
  /** A box-shadow's layers: commas inside a colour's brackets don't part them. */
  const shadows = (style) => (style.boxShadow === "none" ? [] : style.boxShadow.split(/,(?![^(]*\))/));
  const raised = (style) => shadows(style).some((layer) => !layer.includes("inset"));
  const isDisabled = (el) => el.disabled === true || el.getAttribute("aria-disabled") === "true";

  /* ---------- Saying what is wrong ---------- */

  const CARD = ".hd, .fd-module, .fd-panel";
  const where = (el) => {
    const card = el.closest(CARD);
    if (!card) return "Outside a card";
    const name = card.querySelector(".hd-name [id], .fd-open-t, .fd-name");
    const size = card.matches(".hd--sheet, .fd-panel") ? "details"
      : card.getAttribute("data-footprint") ?? card.className.match(/hd--(compact|featured)/)?.[1] ?? "standard";
    return `${name ? words(name) : "Unnamed"} (${size}, ${Math.round(card.getBoundingClientRect().width)}px)`;
  };
  const path = (el) => {
    const steps = [];
    for (let at = el; at && at !== root && at !== doc.body; at = at.parentElement) {
      if (at.id && /^[a-z][\w-]*$/i.test(at.id)) { steps.unshift(`#${at.id}`); break; }
      const tag = at.localName;
      const twins = [...(at.parentNode?.children ?? [])].filter((other) => other.localName === tag);
      const first = [...at.classList].find((name) => /^[a-z][\w-]*$/i.test(name));
      steps.unshift(tag + (first ? `.${first}` : "") + (twins.length > 1 ? `:nth-of-type(${twins.indexOf(at) + 1})` : ""));
    }
    return steps.join(" > ");
  };
  const report = (rule, el, message, actual, expected) => {
    const skin = rule.split("-")[0];
    const pattern = patterns.find((p) => p.skin === skin && p.selector && (el.closest(p.selector) || el.querySelector(p.selector)));
    issues.push({ rule, message: `${where(el)}: ${message}`, selector: path(el), actual, expected, contract: pattern?.id ?? null });
  };
  /** Two centres on one axis. */
  const level = (rule, el, what, at, line, axis = "y") => {
    const by = at - line;
    if (off(by)) report(rule, el, `${what} sits ${px(Math.abs(by))} ${axis === "y" ? (by < 0 ? "high" : "low") : by < 0 ? "left" : "right"}`, px(by), `0px ± ${TOLERANCE}px`);
  };

  /* ---------- Shared by both skins ---------- */

  /** A press reaches the button: it is drawn, whole, and nothing else on its card takes the press at its centre. */
  const reachable = (rule, button) => {
    const what = `"${button.getAttribute("aria-label") ?? words(button)}"`;
    if (!shown(button)) return report(rule, button, `${what} isn't drawn`, "hidden", "a visible button");
    const b = box(button);
    const card = button.closest(CARD);
    // A details dialog scrolls, so only a card's own edge and the boxes inside it can cut a button for good.
    for (let at = button.parentElement; at && card?.contains(at); at = at.parentElement) {
      const edge = at === card && !card.matches(".hd--sheet, .fd-panel");
      if (!edge && !/hidden|clip/.test(css(at).overflow)) continue;
      if (at.matches("dialog")) break;
      const c = box(at);
      const cut = Math.max(c.left - b.left, b.right - c.right, c.top - b.top, b.bottom - c.bottom);
      if (cut > TOLERANCE) return report(rule, button, `${what} is cut ${px(cut)} by ${edge ? "its card" : "the box around it"}`, `${px(cut)} outside`, "the whole button inside");
    }
    if (b.x < 0 || b.y < 0 || b.x >= view.innerWidth || b.y >= view.innerHeight) return;
    // Only this card's own parts count: a dialog over the page, a docked nav or an inspector's guides are not its fault.
    const hit = button.getRootNode().elementFromPoint(b.x, b.y);
    if (hit && !button.contains(hit) && card?.contains(hit)) {
      report(rule, button, `a press on ${what} lands on ${path(hit).split(" > ").at(-1)}`, path(hit), "the button itself");
    }
  };
  /** A drawn group keeps every button it is made of. */
  const keeps = (rule, group, buttons, count, what) => {
    if (buttons.length < count) report(rule, group, `${what} is missing a button`, `${buttons.length} buttons`, `${count} buttons`);
    for (const button of buttons) reachable(rule, button);
  };

  /* ---------- Orb ---------- */

  const orb = {
    // Ellipsis clips vertically too. Compare the actual ink with the clip, including the tails of y and g.
    "orb-caption-clipping"(rule) {
      const pen = doc.createElement("canvas").getContext("2d");
      for (const label of drawn(".ow-label, .cm-f:not([data-own]), .bs-f")) {
        const style = css(label);
        if (!/hidden|clip/.test(style.overflowY)) continue;
        const caption = words(label);
        pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const ink = pen.measureText(caption);
        const range = doc.createRange();
        range.selectNodeContents(label);
        const baseline = range.getBoundingClientRect().top + ink.fontBoundingBoxAscent;
        const edge = box(label);
        const cut = Math.max(edge.top - baseline + ink.actualBoundingBoxAscent, baseline + ink.actualBoundingBoxDescent - edge.bottom);
        if (cut > TOLERANCE) report(rule, label, `"${caption}" loses ${px(cut)} of its letters`, px(cut), "the entire caption inside its line");
      }
    },

    // Wall captions can grow, but never overtake the reading that they describe.
    "orb-reading-hierarchy"(rule) {
      for (const label of drawn(":is(.hd-metric--sub, .ow-metric) > .hd-label")) {
        const value = label.nextElementSibling;
        if (!shown(value)) continue;
        const caption = css(label).fontSize;
        const figure = css(value).fontSize;
        if (parseFloat(caption) >= parseFloat(figure)) {
          report(rule, label, `"${words(label)}" (${caption}) competes with its reading (${figure})`, caption, "smaller than " + figure);
        }
      }
    },

    // Wide controls share the same name column. Bare shields use the narrower reading column.
    "orb-name-alignment"(rule) {
      for (const card of drawn(".hd--compact, .al:not(.hd--compact)")) {
        const name = card.querySelector(".hd-name");
        if (!shown(name)) continue;
        if (card.matches(".hd--compact")) {
          if (box(card).width >= 400) level(rule, name, "the compact name", box(name).left, box(card).left + 72, "x");
        } else if (!card.matches('[data-state="triggered"], [data-state="unavailable"]')) {
          const shield = card.querySelector(".hd-orb--static");
          if (!shown(shield)) continue;
          const width = parseFloat(css(card).getPropertyValue("--read-icon"));
          if (off(box(shield).width - width)) report(rule, shield, "the bare shield reserves a full disc", px(box(shield).width), px(width));
          const mode = [...card.querySelectorAll(".al-st:not(.al-st--open) :is(.al-st-l, .al-st-s)")].find(shown);
          if (mode) level(rule, mode, "the mode", box(mode).left, box(name).left, "x");
        }
      }
    },

    "orb-state-type"(rule) {
      for (const card of drawn(".hd:not(.hd--compact, .hd--sheet)")) {
        const checkSize = (selector, token) => {
          const expected = css(card).getPropertyValue(token).trim();
          for (const el of card.querySelectorAll(selector)) {
            if (!shown(el) || css(el).fontSize === expected) continue;
            report(rule, el, `"${words(el)}" should use ${token}`, css(el).fontSize, expected);
          }
        };
        if (card.matches('[data-state="off"], [data-state="idle"]')) checkSize(".hd-metric-w", "--type-resting");
        if (box(card).width >= 260) checkSize(".hd-oc-v, .hd-pos > .hd-level-value, .hd-action .hd-pill-w, .hd-pill[data-switch] .hd-pill-w, .al-st:not(.al-st--open)", "--type-state");
      }
    },

    "orb-function-tone"(rule) {
      const tones = {
        warm: '.lw, :is(.cw, .dy)[data-action="heating"]',
        air: '.fn, .hu, .dy, .cw[data-action="cooling"]',
        sound: '.sn, .mp, .tw:is([data-icon="volume-off"], [data-icon="waves"])',
        sleep: '.ow, .tw[data-icon="moon"]',
        security: ".al, .lk",
      };
      for (const card of drawn(".hd")) {
        const role = Object.keys(tones).find(key => card.matches(tones[key])) ?? "neutral";
        const tone = css(card).getPropertyValue("--tone").trim();
        const expected = css(card).getPropertyValue("--tone-" + role).trim();
        if (!expected || tone !== expected) report(rule, card, `the active tint should use --tone-${role}`, tone, expected);
      }
    },

    // The same warning can open Details itself or be part of the whole row.
    // Measure against the card, so a shifted slot cannot make its contents look correct.
    "orb-compact-warning"(rule) {
      for (const warning of drawn(".hd--compact .hd-slot .hd-warning")) {
        const card = warning.closest(".hd--compact");
        const marker = warning.querySelector(".hd-alert-cue");
        if (!shown(marker)) continue; // orb-warning-alignment reports a missing marker.
        const style = css(card);
        const inset = parseFloat(style.paddingInlineEnd) + parseFloat(style.getPropertyValue("--pad-in"));
        const edge = style.direction === "rtl" ? box(marker).left - box(card).left : box(card).right - box(marker).right;
        if (off(edge - inset)) report(rule, marker, "the warning must end at the reading inset", px(edge), px(inset));
        level(rule, marker, "the compact warning", box(marker).y, box(card).y);
        const text = warning.querySelector(".hd-warn");
        if (css(text).fontSize !== "14px") report(rule, text, "the warning must use compact value type", css(text).fontSize, "14px");
      }
    },

    "orb-readout-target"(rule) {
      for (const button of drawn(".hd--compact button.hd-read")) {
        const { height, width } = box(button);
        if (Math.min(height, width) < 44 - TOLERANCE) report(rule, button, "the reading has a small touch target", px(width) + " × " + px(height), "at least 44px × 44px");
      }
    },

    "orb-accessory-centring"(rule) {
      for (const item of drawn(".hd--compact :is(.hd-accessory > *, .ow-base-off)")) {
        level(rule, item, "the title accessory", box(item).y, box(item.closest(".hd--compact")).y);
      }
    },

    // ORB-D04 (spec/orb.md): a warning starts on the name's text axis, its marker trailing the words.
    // card.css .hd-warning: centred on them, 5px after.
    "orb-warning-alignment"(rule) {
      for (const warning of drawn(".hd-warning")) {
        const text = warning.querySelector(".hd-warn");
        const cue = warning.querySelector(".hd-alert-cue");
        if (!shown(cue)) { report(rule, warning, `"${words(warning)}" has lost its marker`, "no marker", "a trailing marker"); continue; }
        const t = box(text);
        const c = box(cue);
        level(rule, cue, "the warning marker", c.y, t.y);
        const gap = c.left - t.right;
        if (off(gap - 5)) report(rule, cue, gap < 0 ? "the warning marker doesn't follow its words" : `the warning marker is ${px(gap)} after its words`, px(gap), "5px");
        // The axis is the name's only where the warning leads a line under it; the state may follow, never lead.
        const line = warning.closest(".hd-area, .hd-sub");
        const name = line?.closest(".hd-title")?.querySelector(".hd-name");
        if (!name) continue;
        const before = doc.createRange();
        before.setStart(line, 0);
        before.setEndBefore(warning);
        if (!before.toString().trim()) level(rule, warning, "the warning's first letter", t.left, box(name).left, "x");
      }
    },

    // ORB-D04 (spec/orb.md): urgent is drawn apart from advisory by shape: solid, where every other is outlined.
    "orb-warning-shape"(rule) {
      for (const cue of drawn(".hd-alert-cue")) {
        const solid = css(cue.querySelector("circle")).fill !== "none";
        const urgent = ["urgent", "alarm"].includes(cue.getAttribute("data-level"));
        if (solid !== urgent) report(rule, cue, `${urgent ? "an urgent" : "a"} warning's marker is ${solid ? "solid" : "outlined"}`, solid ? "solid" : "outlined", urgent ? "solid" : "outlined");
      }
    },

    // ORB-D08 (spec/orb.md): the value between the buttons, or left of both on the right, 6px apart
    // (card.css .hd-step: two columns of the slot's height + 6px; .hd-oc: gap 6px where no word is left to say).
    "orb-stepper-alignment"(rule) {
      for (const step of drawn(".hd-step")) {
        const buttons = [...step.querySelectorAll(".hd-step-b")].filter(shown);
        if (buttons.length !== 2) continue; // orb-action-present says so
        for (const button of buttons) {
          const b = box(button);
          for (const [part, el] of [["face", button.firstElementChild], ["icon", button.querySelector("svg")]]) {
            const at = box(el);
            level(rule, el, `a step's ${part}`, at.y, b.y);
            level(rule, el, `a step's ${part}`, at.x, b.x, "x");
          }
        }
        const [a, b] = buttons.map(box);
        level(rule, buttons[1], "one step beside the other", b.y, a.y);
        const value = [...step.querySelectorAll(".hd-step-v, .hd-oc-v, .hd-oc-stop")].find(shown);
        if (value) level(rule, value, "the value beside its steps", box(value).y, a.y);
        if (value?.matches(".hd-oc-stop")) {
          const stop = box(value).height;
          const face = box(buttons[0].firstElementChild).height;
          if (off(stop - face)) report(rule, value, `Stop is ${px(stop)} tall beside steps of ${px(face)}`, px(stop), px(face));
          const hit = css(value, "::after");
          const target = hit.content === "none" ? stop : stop - parseFloat(hit.top) - parseFloat(hit.bottom);
          if (off(target - a.height)) report(rule, value, `Stop takes a press over ${px(target)} of its row's ${px(a.height)}`, px(target), px(a.height));
        }
        if (value && box(value).x > a.x) level(rule, value, "the value between its steps", content(value).x, (a.x + b.x) / 2, "x");
        else if (off(b.left - a.right - 6)) report(rule, step, `the two steps are ${px(b.left - a.right)} apart, with no value between them`, px(b.left - a.right), "6px");
      }
    },

    // card.css: .hd-orb, .hd-circ, .hd-key and .cw-fine-b centre their icon; a level's handle rides its rail; a switch
    // sits on its row's centre line.
    "orb-control-centring"(rule) {
      for (const button of drawn(".hd-orb, .hd-circ, .hd-key, .cw-fine-b")) {
        const icon = button.querySelector("svg");
        if (!icon || !shown(icon)) continue;
        const what = button.matches(".hd-orb--static") ? "the card's icon" : "a button's icon";
        level(rule, icon, what, box(icon).y, box(button).y);
        level(rule, icon, what, box(icon).x, box(button).x, "x");
      }
      for (const handle of drawn(".hd-level-at > span")) level(rule, handle, "the level's handle", box(handle).y, box(handle.closest(".hd-level-rail")).y);
      for (const toggle of drawn(".hd-switch")) level(rule, toggle, "the switch", box(toggle).y, box(toggle.closest(".hd-pill")).y);
    },

    // ORB-D01, ORB-D04 and ORB-D11 (spec/orb.md): a control keeps what to do about it.
    "orb-action-present"(rule) {
      const groups = [
        [".hd-action", ":scope > button", 1, "a state with an action"],
        [".hd-step", ".hd-step-b", 2, "a stepper"],
        [".hd-alarm[data-action]", "button", 1, "a sounding alarm"],
        [".hd-cf-b", "button", 2, "a question"],
        [".hd-kp", "button", 13, "the keypad"],
        [".hd--sheet > .hd-head", ".hd-circ", 1, "the details header"],
      ];
      for (const [selector, button, count, what] of groups) {
        for (const group of drawn(selector)) keeps(rule, group, [...group.querySelectorAll(button)], count, what);
      }
      for (const modes of drawn(".al-sw")) keeps(rule, modes, [...modes.querySelectorAll(".al-seg")], Number(modes.style.getPropertyValue("--n")), "the mode switch");
      for (const delay of drawn(".al-cd")) {
        const buttons = [...delay.querySelectorAll("button")];
        // "Disarm now" asks for a press; a view-only alarm says "Entry delay". While the code is asked for, the keypad acts.
        const asks = /disarm now/i.test(delay.textContent) && !delay.closest(".hd").querySelector(".hd-kp");
        keeps(rule, delay, buttons, asks ? 1 : 0, "the entry delay");
      }
      for (const slot of drawn(".hd-slot")) {
        // A card may hold two forms of one control and draw the one that fits (the alarm's modes or its way to them, a
        // range's track or its value as a button).
        const controls = [...slot.querySelectorAll("button, .hd-track")];
        if (controls.length && !controls.some(shown)) report(rule, slot, "the slot draws none of its controls", "0 visible", "1 or more");
      }
    },

    // spec/orb.md → Button: raised to tap; with nothing to do now it lies flat, no fill or raise, its words in --ink-3,
    // and a disabled step keeps a quiet outline. The guarded sheet dims its keys and its action in place instead.
    "orb-disabled-treatment"(rule) {
      for (const button of drawn(".hd .hd-btn")) {
        if (button.hasAttribute("data-switch")) continue; // a switch is its thumb: it has no raised face
        const step = button.matches(".hd-step-b");
        const face = css(step ? button.firstElementChild : button);
        const ink = css(button.closest(".hd")).color;
        const said = `"${button.getAttribute("aria-label") ?? words(button)}"`;
        if (!isDisabled(button)) {
          if (!filled(face) || !raised(face)) report(rule, button, `${said} can be pressed but lies flat`, "flat", "raised");
          continue;
        }
        if (filled(face) || raised(face)) report(rule, button, `${said} is disabled but looks raised`, filled(face) ? "filled" : "raised", "flat");
        if (face.color === ink) report(rule, button, `${said} is disabled in the full ink`, face.color, "--ink-3");
        if (step && !shadows(face).length) report(rule, button, `${said} is disabled without its outline`, "no outline", "a 1px outline");
      }
      for (const button of drawn(".hd-cf-ok:disabled, .hd-key:disabled")) {
        const style = css(button);
        if (!filled(style) || Number(style.opacity) >= 1) report(rule, button, `"${button.getAttribute("aria-label") ?? words(button)}" is disabled but not dimmed in place`, `opacity ${style.opacity}`, "its surface, dimmed");
      }
    },

    // ORB-D05 (spec/orb.md): a dashed outline is unavailable, and nothing else.
    "orb-unavailable-treatment"(rule) {
      for (const face of drawn(".hd-orb-i, .hd-pic-i, .hd-btn")) {
        const holder = face.parentElement;
        const gone = face.matches(".hd-orb-i") ? isDisabled(holder) : face.matches(".hd-pic-i") && holder.getAttribute("data-status") === "unavailable";
        const dashed = css(face).outlineStyle === "dashed";
        if (dashed !== gone) report(rule, face, gone ? "unavailable, yet its outline isn't dashed" : "a dashed outline on something available", css(face).outlineStyle, gone ? "dashed" : "not dashed");
        else if (gone && filled(css(face))) report(rule, face, "unavailable, yet its face is filled", "filled", "clear");
      }
    },

    // AlarmCard.css: .al-cd-t is trimmed to its digits so they stand on the pill's centre line, and .al-cd-b is inset
    // 4px (--inset) in its pill, the same while the delay runs and once the alarm sounds.
    "orb-alarm-timer-alignment"(rule) {
      const pen = doc.createElement("canvas").getContext("2d");
      for (const time of drawn(".al-cd-t")) {
        // A line box centres however its font sits in it, so measure the digits: their baseline less half their height.
        const style = css(time);
        pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const capital = pen.measureText("H");
        const range = doc.createRange();
        range.selectNodeContents(time);
        const middle = range.getBoundingClientRect().top + capital.fontBoundingBoxAscent - capital.actualBoundingBoxAscent / 2;
        level(rule, time, "the countdown", middle, box(time.closest(".al-cd")).y);
      }
      for (const button of drawn(".al-cd-b")) {
        const b = box(button);
        const pill = box(button.closest(".al-cd, .hd-alarm"));
        const insets = [b.top - pill.top, pill.right - b.right, pill.bottom - b.bottom];
        if (insets.some((inset) => off(inset - 4))) report(rule, button, `"${words(button)}" isn't inset evenly in its pill`, insets.map(px).join(" "), "4px 4px 4px");
      }
    },

    // spec/orb.md → One state vocabulary: a state word appears once in Details, and the footer gives the last contact
    // time once. Readings say Unavailable both on the status line and in place of the reading.
    "orb-details-state-once"(rule) {
      const parts = (el) => words(el).split(" · ").map((part) => part.toLowerCase().replace(/[.…]+$/, "").trim()).filter(Boolean);
      for (const sheet of drawn(".hd--sheet")) {
        const read = (selector) => [...sheet.querySelectorAll(selector)].filter(shown);
        const said = new Map();
        const places = [
          ["the header figure", ".hd-head .hd-num"],
          ["the status line", ".hd-head .hd-area"],
          ["the control", ".hd-slot :is(.hd-pill-w, .hd-st, .hd-unav > span, .hd-oc-v, .hd-level-value, .al-st-l)"],
        ];
        for (const [place, selector] of places) {
          for (const el of read(selector)) {
            for (const part of parts(el)) {
              const first = said.get(part);
              if (!first) said.set(part, place);
              else if (first !== place && !(part === "unavailable" && sheet.getAttribute("data-role") === "reading")) {
                report(rule, el, `Details say "${part}" on ${first} and again on ${place}`, "twice", "once");
              }
            }
          }
        }
        const contact = read(".hd-info > span").map(words).find((text) => text.startsWith("Last seen "))?.slice("Last seen ".length);
        if (!contact) continue;
        for (const el of read(".hd-area, .hd-unav > span, .hd-tl-v, .hd-blk-v")) {
          if (/\b(last seen|since)\b/i.test(words(el)) && words(el).endsWith(contact)) report(rule, el, `Details give the last contact time, ${contact}, here and in the footer`, words(el), "the footer alone");
        }
      }
    },
  };

  /* ---------- Field ---------- */

  const field = {
    // The spec fixes these dimensions independently of theme, device state and CSS token values.
    "field-row-size"(rule) {
      for (const card of drawn(".fd-module")) {
        const compact = card.dataset.footprint === "compact";
        const height = compact ? 64 : 160;
        if (off(box(card).height - height)) report(rule, card, "Wrong footprint height", px(box(card).height), px(height));
        for (const el of card.querySelectorAll(":scope > :is(.fd-key, .fd-glyph), .fd-row > :is(.fd-key, .fd-glyph, .fd-fader, .fd-today)")) {
          if (!shown(el)) continue;
          const { width, height } = box(el);
          if (off(height - 44)) report(rule, el, "Wrong control height", px(height), "44px");
          if (el.matches(".fd-glyph, .fd-key:not([data-wide])") && off(width - 44)) report(rule, el, "Wrong square width", px(width), "44px");
        }
      }
    },

    // Compare like states only. The first transport key is primary. Alarm modes have no single equivalent.
    "field-primary-key"(rule) {
      const signature = key => JSON.stringify({
        label: key.getAttribute("aria-label"), disabled: isDisabled(key),
        pressed: key.getAttribute("aria-pressed"), lit: key.querySelector(".fd-led")?.dataset.lit,
      });
      for (const pair of drawn("[data-field-pair]")) {
        const compact = pair.querySelector('.fd-module[data-footprint="compact"]');
        const standard = pair.querySelector('.fd-module[data-footprint="standard"]');
        if (!compact || !standard || compact.dataset.state !== standard.dataset.state) continue;
        const row = compact.querySelector(":scope > .fd-key");
        const key = standard.querySelector(":scope > .fd-key, :scope > .fd-row > .fd-key, :scope > .fd-keys > .fd-key:first-child");
        if (key && (!row || signature(row) !== signature(key))) {
          report(rule, row ?? compact, "Compact key differs from the standard action", row ? signature(row) : "missing", signature(key));
        }
      }
    },

    // module.css .fd-warn and panel.css .fd-notices: the triangle leads its words by 4px, on their first line's centre.
    "field-warning-alignment"(rule) {
      for (const warning of drawn(".fd-warn")) {
        const icon = warning.querySelector(":scope > svg");
        // An alarm's inverted block drops it on a narrow row, by design.
        if (!shown(icon)) {
          if (!warning.hasAttribute("data-block")) report(rule, warning, `"${words(warning)}" has lost its marker`, "no marker", "a leading marker");
          continue;
        }
        const text = warning.querySelector(".fd-warn-t");
        const t = box(text);
        level(rule, icon, "the warning marker", box(icon).y, t.top + parseFloat(css(text).lineHeight) / 2);
        const gap = t.left - box(icon).right;
        if (off(gap - 4)) report(rule, icon, `the warning marker is ${px(gap)} before its words`, px(gap), "4px");
      }
      // spec/field.md → Severity: an urgent block is as tall as the line it replaces, so nothing beside it moves.
      for (const block of drawn(".fd-warn[data-block]")) {
        const line = parseFloat(css(block.parentElement).lineHeight);
        const height = box(block).height;
        if (off(height - line)) report(rule, block, `the urgent block is ${px(height)} tall in a ${px(line)} line`, px(height), px(line));
      }
    },

    // module.css .fd-legend: a fader's printed legend ends over its thumb, which passes under it at every value.
    "field-legend-clearance"(rule) {
      for (const fader of drawn(".fd-fader")) {
        const legend = fader.querySelector(":scope > .fd-legend");
        if (!shown(legend)) continue;
        for (const thumb of fader.querySelectorAll(".fd-thumb")) {
          const gap = box(thumb).top - box(legend).bottom;
          if (shown(thumb) && gap < -TOLERANCE) report(rule, legend, `the legend "${words(legend)}" runs ${px(-gap)} into its thumb`, px(gap), "0px or more");
        }
      }
    },

    // spec/field.md → Footprints: figures start on one line down a column, past a pictogram's place, whatever stands in it.
    // Narrow modules and rows let the pictogram go, and their figure starts at the screen's inset.
    "field-figure-axis"(rule) {
      for (const module of drawn(".fd-module")) {
        const screen = module.querySelector(".fd-screen");
        const figure = screen?.querySelector(".fd-read-fig");
        // A camera's screen stands beside its still and stacks its words: no pictogram, one inset.
        if (!shown(figure) || screen.closest("[data-still]")) continue;
        const compact = module.getAttribute("data-footprint") === "compact";
        const { width } = box(module);
        const picture = [...figure.parentElement.querySelectorAll(".fd-pict, .fd-pic")].some(shown);
        // The widest a warning's word may ask the pictogram to go: 340 px for a row, 326 px for a module.
        if (!picture && width >= (compact ? 340 : 326)) { report(rule, screen, "the screen has room for its pictogram and draws none", "no pictogram", "a pictogram"); continue; }
        const inset = parseFloat(css(screen).paddingLeft) + (picture ? (compact ? 20 : 28) : 0);
        const at = box(figure).left - box(screen).left;
        if (off(at - inset)) report(rule, figure, `the figure "${words(figure)}" starts ${px(at)} into its screen`, px(at), px(inset));
      }
    },

    // spec/field.md → Type: a clip drops a figure whole, with its unit, or keeps it, never cuts it to another value.
    "field-whole-figure"(rule) {
      for (const line of drawn(":is(.fd-module, .fd-panel) :is(.fd-area, .fd-meta > span, .fd-warn-t, .fd-warn-d, .fd-legend-n, .fd-legend-v, .fd-lead-w)")) {
        if (line.scrollWidth <= line.clientWidth + 1) continue;
        const style = css(line);
        const pen = doc.createElement("canvas").getContext("2d");
        pen.font = style.font;
        const end = box(line).right - pen.measureText("…").width - (parseFloat(style.letterSpacing) || 0);
        const walker = doc.createTreeWalker(line, view.NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!shown(node.parentElement) || node.parentElement.closest(".fd-whole, .fd-lead-f, .fd-sr")) continue;
          // A figure that opens the line stays in its words: a browser clips a piece there with no ellipsis at all.
          for (const match of node.data.matchAll(/ [-+−]?\d[\d.,:–-]*/g)) {
            const range = doc.createRange();
            range.setStart(node, match.index);
            range.setEnd(node, match.index + match[0].length);
            const rects = [...range.getClientRects()];
            const left = Math.min(...rects.map((r) => r.left)), right = Math.max(...rects.map((r) => r.right));
            if (rects.length && left < end - 1 && right > end + 1) report(rule, line, `"${words(line)}" is cut inside its figure "${match[0].trim()}"`, px(right - end), "a whole figure or none");
          }
        }
      }
    },

    // A phone must keep the warning, its unit and location even when the name takes a separate line.
    "field-alert-copy"(rule) {
      for (const line of drawn(".fd-alerts-entry[data-level] .fd-alerts-what")) {
        const cut = Math.max(line.scrollWidth - line.clientWidth, line.scrollHeight - line.clientHeight);
        if (cut > 1) report(rule, line, "the alert clips its message", px(cut), "a complete warning");
      }
    },

    // spec/field.md → The screen speaks in fixed places: a row has no meta line, so over blank segments its plate says why.
    "field-blank-reason"(rule) {
      for (const blank of drawn('.fd-module[data-footprint="compact"] .fd-read .fd-digits[data-pad^="-"]')) {
        const line = blank.closest(".fd-module").querySelector(".fd-area");
        if (!shown(line)) report(rule, blank, "the screen is blank and nothing says why", "no line", "the reason in words");
        else if (line.getAttribute("data-line") === "area") report(rule, line, `the screen is blank and its line says only "${words(line)}"`, "the area", "the reason in words");
      }
    },

    // module.css .fd-pict: a pictogram stands on the figure's centre line, so its drawing is centred in its 20 × 26 box.
    "field-pictogram-centring"(rule) {
      const BY = 1.5;
      for (const drawing of drawn('.fd-module[data-footprint="standard"] .fd-pict-unlit')) {
        const boxes = [...drawing.querySelectorAll("path, circle, rect")].map(box);
        if (!boxes.length) continue;
        const by = (Math.min(...boxes.map((b) => b.top)) + Math.max(...boxes.map((b) => b.bottom))) / 2 - box(drawing).y;
        if (off(by, BY)) report(rule, drawing, `the pictogram is drawn ${px(Math.abs(by))} ${by < 0 ? "high" : "low"} in its box`, px(by), `0px ± ${BY}px`);
      }
    },

    // module.css .fd-key and .fd-key-in: a key's glyph and verb are centred on it as one; its LED is apart.
    // panel.css .fd-steps: a step's label and its two keys share a line.
    "field-key-centring"(rule) {
      for (const key of drawn(".fd-key")) {
        const k = box(key);
        // A verb that doesn't fit wraps to a line the key never shows.
        const printed = [...key.querySelectorAll(".fd-key-glyph, .fd-key-cap")].filter((el) => shown(el) && box(el).top < k.bottom - 1);
        if (!printed.length) continue;
        const boxes = printed.map(box);
        level(rule, key, "what a key prints", (Math.min(...boxes.map((b) => b.left)) + Math.max(...boxes.map((b) => b.right))) / 2, k.x, "x");
        for (const el of printed) level(rule, el, "what a key prints", box(el).y, k.y);
      }
      for (const steps of drawn(".fd-steps")) {
        const line = box(steps.querySelector(".fd-steps-label")).y;
        for (const key of steps.querySelectorAll(".fd-key")) if (shown(key)) level(rule, key, "a step's key", box(key).y, line);
      }
    },

    // spec/field.md → Keys and Details open in a panel: a row, a question, a keypad and a panel keep their keys.
    "field-action-present"(rule) {
      const groups = [
        [".fd-cf-keys", ".fd-key", 2, "a question"],
        [".fd-pad-keys", ".fd-key", 12, "the keypad"],
        [".fd-steps", ".fd-key", 2, "the exact steps"],
        [".fd-panel-head", ".fd-key--close", 1, "the panel's header"],
        [".fd-keys", ".fd-key", 1, "a row of keys"],
      ];
      for (const [selector, key, count, what] of groups) {
        for (const group of drawn(selector)) keeps(rule, group, [...group.querySelectorAll(key)], count, what);
      }
    },

    // module.css .fd-key: a key is lifted, or sunk while chosen; one with nothing to do lies flat in the dim ink.
    // spec/field.md → A lit LED says on: it follows the entity, not the press, so it is dark over a blank unavailable
    // screen and lit on a unit no press can switch off.
    "field-disabled-treatment"(rule) {
      for (const key of drawn(".fd-key")) {
        const style = css(key);
        const ink = css(key.closest(".fd-module, .fd-panel") ?? key.parentElement).color;
        const said = `"${key.getAttribute("aria-label") ?? words(key)}"`;
        if (!isDisabled(key)) {
          if (!shadows(style).length) report(rule, key, `${said} can be pressed but lies flat`, "flat", "lifted");
          continue;
        }
        if (shadows(style).length) report(rule, key, `${said} is disabled but looks lifted`, "lifted", "flat");
        if (style.color === ink) report(rule, key, `${said} is disabled in the full ink`, style.color, "--fd-ink-3");
        const gone = key.closest('.fd-module[data-state="unavailable"], .fd-panel:has([data-state="unavailable"])');
        if (gone && key.querySelector('.fd-led[data-lit="true"]')) report(rule, key, `${said} is unavailable with its LED lit`, "lit", "unlit");
      }
    },
  };

  const skins = new Set(patterns.map((pattern) => pattern.skin).filter(Boolean));
  for (const [rule, check] of Object.entries({ ...orb, ...field })) {
    if (!skins.size || skins.has(rule.split("-")[0])) check(rule);
  }
  return issues;
}
