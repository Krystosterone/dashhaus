/**
 * Faults that prove geometry.js still sees: each breaks one drawn card the way a real change has, or easily could, and
 * names the rule that must report it. Every rule in GEOMETRY_RULES has at least one.
 *
 * Render `story` at its own size, check that it reports nothing, run `inject` on `#storybook-root` in the page, then
 * inspect again; a fault takes effect at once. `inject` uses nothing outside itself, so Playwright can send it as source. It returns whether it found
 * its target: false is a broken seed, not a pass. Reload the story afterwards; a fault is never undone.
 *
 * @type {{ id: string, story: string, rule: string, inject: (root: ParentNode) => boolean }[]}
 */
export const mutations = [
  {
    id: "orb-high-accessory",
    story: "orb-cards-owlet--compact",
    rule: "orb-accessory-centring",
    inject(root) {
      const item = root.querySelector(".hd--compact .hd-accessory > *");
      item?.style.setProperty("translate", "0 -9px");
      return !!item;
    },
  },
  {
    id: "orb-small-warning-target",
    story: "orb-cards-owlet--compact",
    rule: "orb-readout-target",
    inject(root) {
      const item = root.querySelector(".hd--compact button.hd-read .hd-bar:has(.hd-warning)");
      item?.style.setProperty("height", "22px");
      return !!item;
    },
  },
  {
    id: "orb-warning-type",
    story: "orb-cards-owlet--compact",
    rule: "orb-compact-warning",
    inject(root) {
      const item = root.querySelector(".hd--compact .hd-slot .hd-warning .hd-warn");
      item?.style.setProperty("font-size", "15px");
      return !!item;
    },
  },
  {
    id: "orb-warning-inset",
    story: "orb-cards-owlet--compact",
    rule: "orb-compact-warning",
    inject(root) {
      const item = root.querySelector(".hd--compact .hd-slot .hd-warning");
      item?.style.setProperty("translate", "-10px 0");
      return !!item;
    },
  },
  {
    id: "orb-camera-descenders-cut",
    story: "orb-cards-camera--recording",
    rule: "orb-caption-clipping",
    inject(root) {
      const label = root.querySelector(".cm-f");
      label?.style.setProperty("line-height", "1");
      return !!label;
    },
  },
  {
    id: "orb-detached-shield",
    story: "orb-cards-alarm--view-only",
    rule: "orb-name-alignment",
    inject(root) {
      const icon = root.querySelector(".hd-orb--static");
      icon?.style.setProperty("width", "44px");
      return !!icon;
    },
  },
  {
    id: "orb-small-cover-state",
    story: "orb-cards-cover--shade-closed",
    rule: "orb-state-type",
    inject(root) {
      const state = root.querySelector(".hd-pos > .hd-level-value");
      state?.style.setProperty("font-size", "14px");
      return !!state;
    },
  },
  {
    id: "orb-cover-warning-colour",
    story: "orb-cards-cover--curtains",
    rule: "orb-function-tone",
    inject(root) {
      const cover = root.querySelector(".hd.cv");
      cover?.style.setProperty("--tone", "var(--warn)");
      return !!cover;
    },
  },
  {
    id: "orb-oxygen-descenders-cut",
    story: "orb-cards-owlet--deep-sleep",
    rule: "orb-caption-clipping",
    inject(root) {
      const label = root.querySelector(".ow-metric--oxygen .ow-label");
      label?.style.setProperty("line-height", "1");
      return !!label;
    },
  },
  {
    id: "orb-calendar-caption-larger-than-time",
    story: "orb-cards-calendar--next",
    rule: "orb-reading-hierarchy",
    inject(root) {
      const label = root.querySelector(".ca-when .hd-label");
      label?.style.setProperty("font-size", "18px");
      return !!label;
    },
  },
  {
    // The marker sat on the baseline or the line's top while its words sat on the centre.
    id: "orb-warning-marker-high",
    story: "orb-cards-lock--jammed",
    rule: "orb-warning-alignment",
    inject(root) {
      const cue = root.querySelector(".hd-warning .hd-alert-cue");
      cue?.style.setProperty("align-self", "flex-start");
      return !!cue;
    },
  },
  {
    // The marker led the words, which pushed them off the name's text axis.
    id: "orb-warning-marker-leads",
    story: "orb-cards-cover--garage-door",
    rule: "orb-warning-alignment",
    inject(root) {
      const cue = root.querySelector(".hd-warning .hd-alert-cue");
      cue?.style.setProperty("order", "-1");
      return !!cue;
    },
  },
  {
    // An urgent warning told apart from an advisory one by nothing.
    id: "orb-urgent-marker-outlined",
    story: "orb-cards-lock--jammed",
    rule: "orb-warning-shape",
    inject(root) {
      const circle = root.querySelector('.hd-alert-cue[data-level="urgent"] circle');
      circle?.style.setProperty("fill", "none");
      return !!circle;
    },
  },
  {
    // With no word left between them, a garage door's arrows stayed at the two ends of the row.
    id: "orb-cover-arrows-apart",
    story: "orb-cards-cover--garage-door",
    rule: "orb-stepper-alignment",
    inject(root) {
      const step = root.querySelector(".hd-step");
      step?.style.setProperty("grid-template-columns", "44px minmax(0, 1fr) 44px");
      return !!step;
    },
  },
  {
    // A step's face slipped to the corner of its touch target.
    id: "orb-step-face-off-target",
    story: "orb-cards-climate--heating",
    rule: "orb-stepper-alignment",
    inject(root) {
      const face = root.querySelector(".hd-step-b > span");
      face?.style.setProperty("place-self", "start");
      return !!face;
    },
  },
  {
    // A compact row's Stop filled its touch target, so it stood taller than the arrows on each side.
    id: "orb-stop-taller-than-steps",
    story: "orb-cards-valve--compact",
    rule: "orb-stepper-alignment",
    inject(root) {
      const stop = root.querySelector(".hd--compact .hd-oc-stop");
      stop?.style.setProperty("height", "44px");
      return !!stop;
    },
  },
  {
    // The level's handle left its rail.
    id: "orb-level-handle-off-rail",
    story: "orb-cards-light--dimmable",
    rule: "orb-control-centring",
    inject(root) {
      const handle = root.querySelector(".hd-level-at > span");
      handle?.style.setProperty("top", "0");
      return !!handle;
    },
  },
  {
    // The alarm asked for a press and had nothing to press.
    id: "orb-entry-delay-without-disarm",
    story: "orb-cards-alarm--entry-delay",
    rule: "orb-action-present",
    inject(root) {
      const button = root.querySelector(".al-cd .al-cd-b");
      button?.remove();
      return !!button;
    },
  },
  {
    // A width rule hid the verb along with the state word it was meant to hide.
    id: "orb-pill-verb-hidden",
    story: "orb-cards-lock--locked",
    rule: "orb-action-present",
    inject(root) {
      const verb = root.querySelector(".hd-action > button");
      verb?.style.setProperty("display", "none");
      return !!verb;
    },
  },
  {
    // The name's stretched tap area ran over the control, so a press on Unlock opened Details.
    id: "orb-details-target-over-control",
    story: "orb-cards-lock--compact",
    rule: "orb-action-present",
    inject(root) {
      const card = [...root.querySelectorAll(".hd--compact:has(.hd-open)")].find((el) => el.querySelector(".hd-action > button")?.checkVisibility());
      if (!card) return false;
      card.setAttribute("data-design-fault", "");
      const style = root.ownerDocument.createElement("style");
      style.textContent = "[data-design-fault] .hd-open::after { inset-inline-end: -400px !important; z-index: 1; }";
      card.append(style);
      return true;
    },
  },
  {
    // The end a garage door can't act on looked as ready to press as the other.
    id: "orb-disabled-step-raised",
    story: "orb-cards-cover--garage-door",
    rule: "orb-disabled-treatment",
    inject(root) {
      const face = root.querySelector(".hd-step-b:disabled > span");
      face?.style.setProperty("transition", "none");
      face?.style.setProperty("background", "var(--btn)");
      face?.style.setProperty("box-shadow", "var(--btn-shadow)");
      return !!face;
    },
  },
  {
    // An unavailable device kept the disc of one that is only off.
    id: "orb-unavailable-orb-solid",
    story: "orb-cards-light--unavailable",
    rule: "orb-unavailable-treatment",
    inject(root) {
      const face = root.querySelector('.hd-orb[aria-disabled="true"] .hd-orb-i');
      face?.style.setProperty("outline", "none");
      return !!face;
    },
  },
  {
    // The countdown centred its line box, not its digits, so they stood high beside Disarm.
    id: "orb-countdown-digits-high",
    story: "orb-cards-alarm--entry-delay",
    rule: "orb-alarm-timer-alignment",
    inject(root) {
      const time = root.querySelector(".al-cd-t");
      time?.style.setProperty("text-box", "normal");
      time?.style.setProperty("line-height", "1.45");
      return !!time;
    },
  },
  {
    // Disarm changed height between the countdown and the alarm.
    id: "orb-disarm-fills-alarm-pill",
    story: "orb-cards-alarm--triggered",
    rule: "orb-alarm-timer-alignment",
    inject(root) {
      const button = root.querySelector(".hd-alarm .al-cd-b");
      button?.style.setProperty("height", "44px");
      return !!button;
    },
  },
  {
    // A lock's Details said Locked on the status line and again as the large figure.
    id: "orb-details-repeat-state",
    story: "orb-cards-lock--details",
    rule: "orb-details-state-once",
    inject(root) {
      const close = root.querySelector(".hd--sheet > .hd-head > .hd-circ");
      if (!close) return false;
      const figure = root.ownerDocument.createElement("p");
      figure.className = "hd-num hd-num--word";
      figure.textContent = "Locked";
      close.before(figure);
      return true;
    },
  },
  {
    // Details gave the last contact time in the slot and again in the footer.
    id: "orb-details-repeat-last-seen",
    story: "orb-cards-light--details-unavailable",
    rule: "orb-details-state-once",
    inject(root) {
      const slot = root.querySelector(".hd--sheet .hd-unav");
      const seen = root.querySelector(".hd--sheet .hd-info > span");
      if (!slot || !seen) return false;
      const again = root.ownerDocument.createElement("span");
      again.className = "hd-unav-t";
      again.textContent = seen.textContent;
      slot.append(again);
      return true;
    },
  },
  {
    id: "field-short-glyph",
    story: "field-cards-sensor--footprints",
    rule: "field-row-size",
    inject(root) {
      const glyph = root.querySelector('.fd-module[data-footprint="compact"] > .fd-glyph');
      glyph?.style.setProperty("height", "40px");
      return !!glyph;
    },
  },
  {
    id: "field-compact-impossible-action",
    story: "field-cards-climate--footprints-heat-only",
    rule: "field-primary-key",
    inject(root) {
      const key = root.querySelector('.fd-module[data-footprint="compact"] > .fd-key');
      key?.removeAttribute("aria-disabled");
      key?.setAttribute("aria-label", "Radiators, turn off");
      return !!key;
    },
  },
  {
    id: "field-warning-marker-high",
    story: "field-cards-alarm--door-open",
    rule: "field-warning-alignment",
    inject(root) {
      const icon = root.querySelector(".fd-warn > svg");
      icon?.style.setProperty("align-self", "flex-start");
      return !!icon;
    },
  },
  {
    // What a key prints was laid out from its edge, not its middle.
    id: "field-key-print-off-centre",
    story: "field-cards-lock--locked",
    rule: "field-key-centring",
    inject(root) {
      const print = root.querySelector(".fd-key-in");
      print?.style.setProperty("translate", "4px 0");
      return !!print;
    },
  },
  {
    // The question kept Cancel and lost what it asks about.
    id: "field-question-without-action",
    story: "field-cards-lock--details-unlock",
    rule: "field-action-present",
    inject(root) {
      const action = root.querySelector(".fd-cf-keys > .fd-key:last-child");
      action?.style.setProperty("display", "none");
      return !!action;
    },
  },
  {
    // An unavailable light's key looked ready to press.
    id: "field-unavailable-key-lifted",
    story: "field-cards-light--unavailable",
    rule: "field-disabled-treatment",
    inject(root) {
      const key = root.querySelector('.fd-key[aria-disabled="true"]');
      key?.style.setProperty("transition", "none");
      key?.style.setProperty("box-shadow", "var(--fd-key-lift)");
      return !!key;
    },
  },
  {
    // An urgent block's padding made its line taller, so the name over it moved.
    id: "field-urgent-block-tall",
    story: "field-cards-lock--jammed",
    rule: "field-warning-alignment",
    inject(root) {
      const block = root.querySelector(".fd-warn[data-block]");
      block?.style.setProperty("line-height", "inherit");
      return !!block;
    },
  },
  {
    // The browser's own paragraph margin pushed a fader's legend down onto its thumb.
    id: "field-legend-on-thumb",
    story: "field-cards-light--dimmable",
    rule: "field-legend-clearance",
    inject(root) {
      const legend = root.querySelector(".fd-fader > .fd-legend");
      legend?.style.setProperty("margin", "10px 0");
      return !!legend;
    },
  },
  {
    // Artwork wider than a pictogram pushed the figure off the column's line.
    id: "field-artwork-moves-figure",
    story: "field-cards-mediaplayer--playing",
    rule: "field-figure-axis",
    inject(root) {
      const art = root.querySelector(".fd-mp-art");
      art?.style.setProperty("margin-inline", "0");
      return !!art;
    },
  },
  {
    // A word on a row's screen dropped the pictogram, so its figure left the column's line.
    id: "field-row-without-pictogram",
    story: "field-cards-cover--compact",
    rule: "field-figure-axis",
    inject(root) {
      const pict = [...root.querySelectorAll('.fd-module[data-footprint="compact"]')].find((module) => module.getBoundingClientRect().width >= 340)?.querySelector(".fd-pict");
      pict?.style.setProperty("display", "none");
      return !!pict;
    },
  },
  {
    // An ellipsis cut a battery at 12% to 1.
    id: "field-figure-cut",
    story: "field-cards-sensor--low-battery",
    rule: "field-whole-figure",
    inject(root) {
      const figure = root.querySelector(".fd-warn-t .fd-whole");
      const line = figure?.closest(".fd-warn-t");
      if (!line) return false;
      figure.replaceWith(figure.textContent);
      const text = [...line.childNodes].filter((node) => node.nodeType === 3);
      const range = root.ownerDocument.createRange();
      range.setStart(text.at(-1), text.at(-1).data.length - 2);
      range.setEnd(text.at(-1), text.at(-1).data.length - 1);
      line.style.setProperty("max-width", `${range.getBoundingClientRect().right - line.getBoundingClientRect().left + 9}px`);
      return true;
    },
  },
  {
    // A row went blank and still said only where it is.
    id: "field-alert-clipped",
    story: "field-foundations-alerts--on-a-dashboard",
    rule: "field-alert-copy",
    inject(root) {
      const text = root.querySelector(".fd-alerts-entry[data-level] .fd-alerts-what");
      if (!text) return false;
      Object.assign(text.style, { width: "90px", whiteSpace: "nowrap", overflow: "hidden" });
      return true;
    },
  },
  {
    id: "field-blank-row-says-area",
    story: "field-cards-lock--compact",
    rule: "field-blank-reason",
    inject(root) {
      const line = root.querySelector('.fd-module[data-footprint="compact"]:has(.fd-digits[data-pad^="-"]) .fd-area');
      line?.setAttribute("data-line", "area");
      return !!line;
    },
  },
  {
    // A pictogram was drawn low in its box, under the figure's centre line.
    id: "field-pictogram-low",
    story: "field-cards-vacuum--cleaning",
    rule: "field-pictogram-centring",
    inject(root) {
      const drawing = root.querySelector(".fd-pict-unlit > *");
      drawing?.setAttribute("transform", "translate(0 2)");
      return !!drawing;
    },
  },
];
