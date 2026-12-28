import type { Decorator } from "@storybook/react";
import "./styles/tokens.css";
import { CARD_COLORS, PALETTE } from "./shared/palette";
import { ORB_FONT_HREF, ORB_THEME_ATTRIBUTE } from "./shared/surface";

const DEFAULT_ACCENT = "sky";

/**
 * The orb skin in Storybook: its section (every orb story's title starts with it), its toolbar, and a decorator
 * that applies the toolbar's theme (as data-orb-theme) and accent to <html>; `fontHref` is Orb's typeface, which
 * .storybook/preview.tsx links for Orb's stories. .storybook/preview.tsx runs the decorator for orb stories
 * only and puts the dashboard surface on <body>.
 */
export const orbStorybook = {
  section: "Orb",
  surface: "ha-surface",
  fontHref: ORB_FONT_HREF,
  globalTypes: {
    theme: {
      description: "Color theme",
      toolbar: {
        title: "Theme",
        icon: "mirror",
        items: [
          { value: "auto", title: "Auto (system)" },
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
        dynamicTitle: true,
      },
    },
    accent: {
      description: "The one accent (tokens.css --brand-c / --brand-h)",
      toolbar: {
        title: "Accent",
        icon: "paintbrush",
        items: CARD_COLORS.map((color) => ({ value: color, title: `${color[0].toUpperCase()}${color.slice(1)}${color === DEFAULT_ACCENT ? " (default)" : ""}` })),
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: "auto", accent: DEFAULT_ACCENT },
  decorator: ((Story, ctx) => {
    const theme = ctx.globals.theme as "auto" | "light" | "dark";
    const root = document.documentElement;
    if (theme === "auto") root.removeAttribute(ORB_THEME_ATTRIBUTE);
    else root.setAttribute(ORB_THEME_ATTRIBUTE, theme);
    const accent = CARD_COLORS.find((color) => color === ctx.globals.accent);
    // The default is tokens.css's own; the others only override --brand-c and --brand-h.
    if (accent && accent !== DEFAULT_ACCENT) { root.style.setProperty("--brand-c", String(PALETTE[accent].chroma)); root.style.setProperty("--brand-h", String(PALETTE[accent].hue)); }
    else { root.style.removeProperty("--brand-c"); root.style.removeProperty("--brand-h"); }
    return <Story />;
  }) satisfies Decorator,
};
