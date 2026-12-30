/**
 * Encodes the design rules from spec/orb.md and the repo skills as deterministic checks.
 * These read the actual CSS files; the docs are the contract, this test is the tripwire.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { PALETTE } from "../shared/palette";

const walk = (dir: string, out: string[] = []): string[] => {
  for (const e of readdirSync(dir)) {
    if (e === "dist") continue;
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".css")) out.push(p);
  }
  return out;
};

/** These rules are the orb skin's; another skin brings its own. */
const SKIN = "src/skins/orb";
const cssFiles = walk(SKIN).map((p) => relative(process.cwd(), p));
const css = (path: string) => readFileSync(join(process.cwd(), path), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const nonTokens = cssFiles.filter((p) => p !== `${SKIN}/styles/tokens.css`);

/** transition/animation declarations, values up to the first `}`. */
const decls = (path: string) =>
  [...css(path).matchAll(/(?:^|;|\{)\s*(transition(?:-[a-z-]+)?|animation(?:-[a-z-]+)?)\s*:\s*([^;}]+)/g)].map((m) => ({
    prop: m[1],
    value: m[2].trim(),
  }));

describe("colour: tokens only", () => {
  const tokens = css(`${SKIN}/styles/tokens.css`);
  const number = (name: string) => Number(tokens.match(new RegExp(`--${name}: ([0-9.]+);`))?.[1]);

  it("gives every card one tone, the accent's or its own color's, and keeps orange for heat and coral for warnings", () => {
    const themes = [...tokens.matchAll(/\{([^{}]*--warn:[^{}]*)\}/g)];
    expect(themes).toHaveLength(3);
    for (const [, body] of themes) {
      expect(["#c8293a", "#ff595e"]).toContain(body.match(/--warn: (#[0-9a-f]{6});/)?.[1]);
      for (const surface of ["bg-a", "bg-b", "bg-c", "card", "card-solid", "btn"]) {
        expect(body).toMatch(new RegExp(`--${surface}: oklch\\([0-9.]+ 0 0\\);`));
      }
    }
    expect(tokens.match(/--tone-heat:[^;]*/g)).toEqual(["--tone-heat: #ffb020"]);
    const card = css(`${SKIN}/shared/card.css`);
    expect(card).toContain("--tone: oklch(var(--tone-l) min(var(--hue-c) * var(--tone-c), var(--tone-c-most)) var(--hue-h));");
    expect(card).toMatch(/\.hd-level-fill \{[^}]*background: var\(--tone\)[^}]*var\(--level-edge\)/);
    expect(card).toMatch(/\.hd-level-at > span \{[^}]*background: var\(--tone\)/);
    // A card sets its own tone only while it heats.
    const own = nonTokens.filter((f) => f !== `${SKIN}/shared/card.css`).flatMap((f) => css(f).match(/[^{}]*\{[^{}]*--tone:[^{}]*\}/g) ?? []).map((rule) => rule.trim());
    expect(own).toEqual([
      '.hd.cw[data-action="heating"] { --tone: var(--tone-heat); }',
      '.hd.dy[data-action="heating"] { --tone: var(--tone-heat); }',
    ]);
  });

  it("draws the palette the YAML names, sky the default, and never coral", () => {
    const drawn = [...tokens.matchAll(/\.hd\[data-color="(\w+)"\] \{ --hue-c: ([0-9.]+); --hue-h: ([0-9.]+); \}/g)]
      .map(([, name, chroma, hue]) => [name, { chroma: Number(chroma), hue: Number(hue) }]);
    expect(Object.fromEntries(drawn)).toEqual(PALETTE);
    expect({ chroma: number("brand-c"), hue: number("brand-h") }).toEqual(PALETTE.sky);
    expect(Object.keys(PALETTE)).not.toContain("coral");
  });

  it("keeps every palette colour legible: a dark symbol on it, and itself on the dark card", () => {
    /** WCAG luminance of an OKLCH colour, clipped to sRGB as a screen draws it. */
    const luminance = (l: number, c = 0, h = 0) => {
      const [a, b] = [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
      const [L, M, S] = [l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3);
      const rgb = [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S];
      const [r, g, blue] = rgb.map((v) => Math.min(1, Math.max(0, v)));
      return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
    };
    const contrast = (x: number, y: number) => (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    for (const [name, { chroma, hue }] of Object.entries(PALETTE)) {
      const tone = luminance(number("tone-l"), Math.min(chroma * number("tone-c"), number("tone-c-most")), hue);
      expect(contrast(tone, luminance(0.22)), `${name}: the light theme's ink on it`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(tone, luminance(0.244)), `${name}: on the dark theme's card`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("no hex, named, or hsl/rgb colour anywhere outside tokens.css", () => {
    const bad: string[] = [];
    const named = /\b(red|green|blue|yellow|orange|purple|pink|brown|grey|gray|gold|silver|teal|navy|maroon|olive|lime|aqua|cyan|magenta|fuchsia|crimson|tomato|indigo|violet|coral|ivory|beige|tan|wheat|salmon|khaki|plum|lavender|azure|mint)\b/i;
    for (const f of nonTokens) {
      const body = css(f);
      if (/#[0-9a-fA-F]{3,8}\b/.test(body)) bad.push(`${f}: hex`);
      if (named.test(body)) bad.push(`${f}: named colour`);
      for (const m of body.matchAll(/(oklch|oklab|lab|lch|hsl|hsla|rgb|rgba|hwb)\(/g)) {
        // The sanctioned pattern is token channels; a literal oklch may only be a neutral grey shadow/scrim.
        const args = body.slice(m.index).match(/\(([^)]*)\)/)?.[1] ?? "";
        if (!args.includes("var(")) {
          if (m[1] !== "oklch") bad.push(`${f}: literal ${m[1]}()`);
          else {
            const [, chroma] = (args.match(/^[\d.]+ ([\d.]+) [\d.]+/) ?? []).map(Number);
            if (Number.isNaN(chroma) || chroma > 0.05) bad.push(`${f}: non-neutral oklch literal (${args})`);
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });
});

describe("UI language: one meaning per signal", () => {
  it("keeps hatching and the retired accent tokens out of controls", () => {
    const bad: string[] = [];
    for (const f of cssFiles) {
      const body = css(f);
      if (/repeating-linear-gradient/.test(body)) bad.push(`${f}: hatching (repeating-linear-gradient)`);
      if (/var\(--(on|on-ring|hatching|hatch|on-mix|on-ring-a)\)/.test(body)) bad.push(`${f}: retired soft-accent or hatching token`);
    }
    expect(bad).toEqual([]);
  });

  it("dashed is unavailable and nothing else: only an outline is dashed, never a border or separator", () => {
    const bad: string[] = [];
    for (const f of cssFiles) {
      for (const m of css(f).matchAll(/(?:^|;|\{)\s*([a-z-]+)\s*:\s*[^;}]*\bdashed\b/g)) {
        if (m[1] !== "outline") bad.push(`${f}: ${m[1]} is dashed`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("buttons and grooves come from the shared surface tokens", () => {
    const t = css(`${SKIN}/styles/tokens.css`);
    for (const name of ["--btn", "--btn-shadow", "--groove", "--groove-shadow"]) expect(t, name).toContain(`${name}:`);
  });
});

describe("motion: composite-only, token easing, no viewport sizing", () => {
  const ANIMATABLE: Record<string, true> = { transform: true, translate: true, scale: true, rotate: true, opacity: true, "clip-path": true, "background-color": true, color: true, "box-shadow": true, none: true };

  it("transitions only animate compositor-safe properties, never `all`", () => {
    const bad: string[] = [];
    for (const f of nonTokens) {
      for (const { value } of decls(f).filter((d) => d.prop === "transition")) {
        for (const part of value.split(",")) {
          const prop = part.trim().split(/\s+/)[0];
          if (!ANIMATABLE[prop]) bad.push(`${f}: transition of \`${prop}\` (${value})`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("keyframes animate only compositor-safe properties", () => {
    const bad: string[] = [];
    for (const f of nonTokens) {
      for (const m of css(f).matchAll(/@keyframes\s+[\w-]+\s*\{([\s\S]*?)\}\s*(?=\})/g)) {
        for (const d of m[1].matchAll(/\b([a-z-]+)\s*:/g)) {
          const prop = d[1];
          if (prop === "from" || prop === "to" || /^\d+%$/.test(prop)) continue;
          if (!ANIMATABLE[prop]) bad.push(`${f}: keyframe animates \`${prop}\``);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("easing comes only from the --ease-* tokens or linear", () => {
    const bad: string[] = [];
    for (const f of cssFiles) {
      for (const { prop, value } of decls(f)) {
        if (prop.includes("duration") || prop.includes("delay")) continue;
        const stripped = value.replace(/var\(--ease[^)]*\)/g, "").replace(/\blinear\b/g, "");
        if (/ease|cubic-bezier|steps|spring/i.test(stripped)) bad.push(`${f}: ${prop}: ${value}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("hover styles live under the hover-capability media query", () => {
    const bad: string[] = [];
    for (const f of nonTokens) {
      const body = css(f);
      const stack: string[] = [];
      for (let i = 0; i < body.length; i++) {
        if (body.startsWith("@media", i)) {
          const end = body.indexOf("{", i);
          stack.push(body.slice(i + 6, end));
          i = end;
        } else if (body[i] === "{") stack.push("");
        else if (body[i] === "}") stack.pop();
        else if (body.startsWith(":hover", i)) {
          const ok = stack.some((c) => /hover\s*:\s*hover/.test(c) && /pointer\s*:\s*fine/.test(c));
          if (!ok) bad.push(`${f}: :hover outside @media (hover: hover) and (pointer: fine)`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  // Cards and the page around them size from their container; only the sheet (card.css, Bundle.css) asks the viewport.
  it("card and dashboard CSS only uses media queries for motion or pointer capability", () => {
    const bad: string[] = [];
    for (const f of cssFiles.filter((p) => p.startsWith(`${SKIN}/cards/`) || p.startsWith(`${SKIN}/dashboards/`))) {
      for (const m of css(f).matchAll(/@media\s+([^{]+)\{/g)) {
        const c = m[1];
        const reduced = /prefers-reduced-motion/.test(c);
        const hoverPair = /hover\s*:\s*hover[\s\S]*pointer\s*:\s*fine|pointer\s*:\s*fine[\s\S]*hover\s*:\s*hover/.test(c);
        if (!reduced && !hoverPair) bad.push(`${f}: @media ${c.trim()}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe("a clock runs on by itself", () => {
  it("cuts and never slides: its places' stops in fours of decimals, each held, and it stops at its end", () => {
    const bad: string[] = [];
    let clocks = 0;
    for (const f of nonTokens) {
      const body = css(f);
      for (const m of body.matchAll(/@keyframes\s+([\w-]*reel[\w-]*)\s*\{/g)) {
        clocks++;
        const start = m.index! + m[0].length;
        let depth = 1;
        let end = start;
        for (; end < body.length && depth > 0; end++) depth += body[end] === "{" ? 1 : body[end] === "}" ? -1 : 0;
        for (const [, stops] of body.slice(start, end - 1).matchAll(/([^{}]+)\{/g)) {
          const list = stops.split(",").map((stop) => stop.trim());
          if (list.length !== 2) bad.push(`${f}: ${m[1]} ${stops.trim()} isn't a held stop`);
          for (const stop of list) if (!/^\d+(?:\.\d{4})?%$/.test(stop)) bad.push(`${f}: ${m[1]} ${stop}`);
        }
        for (const { value } of decls(f).filter((d) => d.prop === "animation" && d.value.includes(m[1]))) {
          if (/\binfinite\b/.test(value) || !/\bforwards\b/.test(value)) bad.push(`${f}: ${value}`);
        }
      }
    }
    expect(clocks).toBeGreaterThan(0);
    expect(bad).toEqual([]);
  });
});

it("gives the status one line and drops a setting whole when it does not fit", () => {
  const card = css(`${SKIN}/shared/card.css`);
  expect(card).toMatch(/\.hd-area:has\(> \.hd-current\) \{[^}]*flex-wrap: wrap;[^}]*height: 1lh;[^}]*overflow: clip/);
  expect(card).toMatch(/\.hd-current \{[^}]*flex: none/);
});

describe("touch: controls answer presses, tracks let pages scroll", () => {
  it("shared controls disable tap highlight, selection, and tap delay", () => {
    const c = css(`${SKIN}/shared/card.css`);
    expect(c).toContain("touch-action: manipulation");
    expect(c).toContain("-webkit-tap-highlight-color: transparent");
    expect(c).toContain("user-select: none");
    expect(c).toContain("-webkit-touch-callout: none");
  });

  it("sheet settings keep a 44 px target and scroll long menus inside the sheet", () => {
    const card = css(`${SKIN}/shared/card.css`);
    expect(card).toMatch(/\.hd-choice-trigger, \.hd-choice-menu button \{[^}]*min-height: 44px/);
    expect(card).toMatch(/\.hd-setting \.hd-pill \{[^}]*height: 44px/);
    expect(card).toMatch(/\.hd-choice-menu \{[^}]*max-height: [^;]*var\(--menu-space\)[^}]*overflow: auto/);
  });

  it("the track's hit layer keeps vertical scrolling (pan-y), and no card draws its own", () => {
    expect(css(`${SKIN}/shared/card.css`)).toMatch(/\.hd-track-hit \{[^}]*touch-action: pan-y/);
    const own = cssFiles.filter((f) => f.startsWith(`${SKIN}/cards/`) && /touch-action/.test(css(f)));
    expect(own, "a card that slides draws its track with Track (shared/ui.tsx)").toEqual([]);
  });
});

describe("type: a readout's word has one size in the sheet", () => {
  /** A card's own sheet readout size, for a figure that needs it, with why. */
  const FIGURES: Record<string, string> = {
    [`${SKIN}/cards/numeric/NumericCard.css`]: "a figure, not a word: its long unit (µg/m³) sets it a little smaller",
  };

  it("the sheet sets every word at 30 px in one shared rule, and no card sets its own (spec/orb.md → Readout type)", () => {
    expect(css(`${SKIN}/shared/card.css`)).toContain(".hd--sheet.hd .hd-num:is(.hd-num--word, .hd-num--long) { font-size: 30px; letter-spacing: -0.02em; }");
    const own = cssFiles.filter((f) => f.startsWith(`${SKIN}/cards/`) && !(f in FIGURES)).filter((f) =>
      [...css(f).matchAll(/([^{}]+)\{([^{}]*)\}/g)].some(([, selector, body]) => {
        const shown = selector.replace(/:not\([^)]*\)/g, "");
        return /\.hd--sheet/.test(shown) && /\.hd-num\b/.test(shown) && /(?:^|;)\s*font-size\s*:/.test(body);
      }));
    expect(own, "mark the readout a word (CardReadout.word in shared/ui.tsx) and let shared/card.css size it").toEqual([]);
  });
});

describe("type: far enlarges the figures, not only their captions", () => {
  const tokens = css(`${SKIN}/styles/tokens.css`);
  const far = tokens.match(/\[data-viewing="far"\] \{([^}]*)\}/)![1];
  /** A far token's size in px on a card `width` px wide: a plain length, or a clamp on the card's width. */
  const size = (name: string, width: number): number => {
    const value = far.match(new RegExp(`${name}: ([^;]+);`))?.[1] ?? "";
    const c = value.match(/^clamp\(([\d.]+)px, ([\d.]+)cqi - ([\d.]+)px, ([\d.]+)px\)$/)?.slice(1).map(Number);
    return c ? Math.max(c[0], Math.min(c[3], (c[1] * width) / 100 - c[2])) : Number(value.match(/^([\d.]+)px$/)?.[1]);
  };

  it("a caption stays legible, and smaller than the figure under it, at every card width (spec/orb.md → viewing distance)", () => {
    for (let width = 160; width <= 640; width += 5) {
      const caption = size("--type-caption", width);
      expect(caption, `${width}px`).toBeGreaterThanOrEqual(12);
      expect(size("--type-figure-sub", width), `${width}px`).toBeGreaterThanOrEqual(caption + 3);
    }
    expect(size("--type-figure-sub", 405)).toBe(24);
  });

  it("the Owlet's vitals keep their near size on a wall: the caption leaves them the slot", () => {
    const slot = Number(css(`${SKIN}/shared/card.css`).match(/--slot-h: (\d+)px/)![1]);
    expect(css(`${SKIN}/cards/owlet/OwletCard.css`)).toContain("--ow-fig: min(clamp(26px, 6.8cqi, 30px), var(--slot-h) - var(--ow-caption) - var(--ow-gap));");
    expect(slot - size("--type-caption", 405) - 2).toBeGreaterThanOrEqual(0.068 * 405);
  });

  it("second and compact figures take their size from the type roles", () => {
    const uses = (file: string, selector: string, token: string) => {
      const rules = [...css(`${SKIN}/${file}`).matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, s]) => s.trim() === selector);
      expect(rules.some(([, , body]) => body.includes(`var(${token})`)), `${file}: ${selector}`).toBe(true);
    };
    uses("shared/card.css", ".hd-metric-t", "--type-figure-sub");
    uses("shared/card.css", ".hd-bar--pair .hd-metric-t", "--type-figure-sub");
    uses("cards/sensor/SensorCard.css", ".sw-h .sw-value", "--type-figure-sub");
    uses("cards/numeric/NumericCard.css", ".nm-t", "--type-figure-sub");
    uses("cards/calendar/CalendarCard.css", ".ca-t", "--type-figure-sub");
    uses("shared/card.css", ".hd--compact .hd-step-v", "--type-figure-compact");
  });
});

describe("type: whole letters in the skin's own font", () => {
  const rule = (file: string, selector: string) =>
    [...css(`${SKIN}/${file}`).matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, s]) => s.trim() === selector)?.[2] ?? "";

  it("the Owlet's clipped caption has a line tall enough for its descenders", () => {
    const body = rule("cards/owlet/OwletCard.css", ".ow-label");
    expect(body).toContain("overflow: hidden");
    expect(Number(body.match(/line-height: ([\d.]+)/)?.[1])).toBeGreaterThanOrEqual(1.2);
  });

  it("the narrow alarm's button inherits the font: a button's own is the browser's", () => {
    expect(rule("cards/alarm/AlarmCard.css", ".al-st--open")).toMatch(/font-family: inherit/);
  });
});

describe("type: the status line keeps its size on every card", () => {
  it("no card or bundle sizes the status line, its warning or its warn marker (spec/orb.md → The status line keeps its type)", () => {
    const sizes = /(?:^|;)\s*(?:font-size|font|width|height|inline-size|block-size|min-width|min-height|max-width|max-height|scale|zoom)\s*:/;
    const own = cssFiles.filter((f) => f.startsWith(`${SKIN}/cards/`) || f.startsWith(`${SKIN}/bundles/`)).flatMap((f) =>
      [...css(f).matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selector, body]) => {
        const shown = selector.replace(/:not\([^)]*\)/g, "").replace(/:has\([^)]*\)/g, "");
        const text = /\.hd-(?:area|warn)\b/.test(shown) && /(?:^|;)\s*(?:font-size|font)\s*:/.test(body);
        const cue = /\.hd-alert-cue\b/.test(shown) && sizes.test(body);
        return text || cue ? [`${f}: ${selector.trim()}`] : [];
      }));
    expect(own, "let shared/card.css size the status line; a long one clips after its word").toEqual([]);
  });
});

it("only a left clock precedes the flexible header title, leaving the shortcut at the end", () => {
  const header = css(`${SKIN}/dashboards/Header.css`);
  expect(header).toMatch(/\.hh-t \{[^}]*flex: 1;/);
  expect(header).toMatch(/\.hh-time\[data-position="left"\] \{[^}]*order: -1;/);
  expect(header).not.toMatch(/\.hh-time \{[^}]*\border:/);
});

describe("glow: attention is a multiplier on a dimmed baseline", () => {
  it("the glow layer is glow x damping, both defaulting off or full", () => {
    expect(css(`${SKIN}/shared/card.css`)).toContain("opacity: calc(var(--hd-glow, 0) * var(--glow-damp, 1))");
  });

  /*
   * The dashboard's budget (spec/orb.md → Composing for a glance; .agents/skills/attention-budget). The values are a
   * product heuristic, not a standard: position damps a later glow to 0.5, and urgency's factor is 1, a no-op, until
   * the scan-task comparison decides its value and whether its scope widens from the container to the whole `.dash`.
   * Change them, or the selectors' shape, only with that comparison, and the census in .storybook/glow-census.ts with them.
   */
  const layout = css(`${SKIN}/dashboards/layout.css`);
  const CONTAINERS = [".dash-grid--1", '.dash-row[data-tracks="1"]'];

  it("damping is position times urgency, multiplied, in a one-column grid and a one-track row", () => {
    // A sheet is a modal outside the page's budget: never damped, wherever its tile's cell sits.
    expect(layout).toContain(':is(.dash-grid--1, .dash-row[data-tracks="1"]) > * .hd:not(.hd--sheet) { --glow-damp: calc(var(--glow-later, 1) * var(--glow-yield, 1)); }');
    // Only that rule sets --glow-damp: no rule's order or specificity decides a value.
    expect(layout.match(/--glow-damp\s*:/g)).toHaveLength(1);
  });

  it("position: a glow after the first one that shows takes --glow-damp-later, 0.5; a compact card's or a sheet's never leads", () => {
    for (const c of CONTAINERS) {
      expect(layout).toContain(`${c} > :has(.hd[data-glow]:not(.hd--compact, .hd--sheet)) ~ :has(.hd[data-glow]) .hd { --glow-later: var(--glow-damp-later, 0.5); }`);
    }
    expect(layout.match(/--glow-later\s*:/g)).toHaveLength(CONTAINERS.length);
  });

  it("urgency: an urgent or alarm card anywhere in the container sets every glow's --glow-damp-under-alert, 1; advisory doesn't", () => {
    for (const c of CONTAINERS) {
      expect(layout).toContain(`${c}:has(> * .hd:is([data-level="urgent"], [data-level="alarm"])) > * .hd[data-glow] { --glow-yield: var(--glow-damp-under-alert, 1); }`);
    }
    expect(layout.match(/--glow-yield\s*:/g)).toHaveLength(CONTAINERS.length);
    expect(layout).not.toMatch(/data-level="advisory"/);
  });

  it("data-level is read with its value, never by its presence: Orb writes advisory too (spec/cards.md → a level is read by its value)", () => {
    const bare = cssFiles.filter((f) => /\[data-level\s*\]/.test(css(f)));
    expect(bare).toEqual([]);
  });

  it("the budget keys on data-glow, data-level and the frame's footprint and sheet classes, never a card's own markup", () => {
    const rules = [...layout.matchAll(/([^{}]+)\{([^{}]*--glow-[a-z-]+\s*:[^{}]*)\}/g)].map(([, selector]) => selector.trim());
    expect(rules).toHaveLength(1 + 2 * CONTAINERS.length);
    for (const selector of rules) {
      const attrs = [...selector.matchAll(/\[([a-z-]+)/g)].map(([, a]) => a);
      expect(attrs.filter((a) => !["data-glow", "data-level", "data-tracks"].includes(a)), selector).toEqual([]);
      expect(selector.replace(/\.(dash-grid--1|dash-row|hd--compact|hd--sheet|hd)(?![\w-])/g, ""), selector).not.toMatch(/\.[a-z]/);
    }
  });
});

