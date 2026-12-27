import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

/**
 * Each skin's web font, pinned: its Lovelace card and Storybook link Google Fonts, which can hand two runs different
 * builds of the same family, so the same text lands a sub-pixel apart. The script answers those requests from the
 * `@fontsource-variable` package of the family (docs' devDependencies, at an exact version) and lets nothing else
 * leave the machine. Each entry is the family as a skin's stylesheet URL names it, its package and the stylesheet
 * there that carries the axes the skin asks for.
 */
const FONTS = {
  Urbanist: { pkg: "@fontsource-variable/urbanist", css: "wght.css" },
  Archivo: { pkg: "@fontsource-variable/archivo", css: "wdth.css" },
};
const FONT_FILES = "https://fonts.gstatic.com/pinned";
const packageDir = (pkg) => dirname(createRequire(import.meta.url).resolve(`${pkg}/package.json`));

/** The @font-face rules for a Google Fonts stylesheet URL's families, from their packages, or the families it lacks. */
async function pinnedFonts(href) {
  const families = new URL(href).searchParams.getAll("family").map((family) => family.split(":")[0].replace(/\+/g, " "));
  const missing = families.filter((family) => !FONTS[family]);
  if (missing.length) return { missing };
  const rules = await Promise.all(families.map(async (family) => {
    const { pkg, css } = FONTS[family];
    const sheet = await readFile(join(packageDir(pkg), css), "utf8");
    // Fontsource names the variable family "<Family> Variable"; the skins' CSS asks for "<Family>".
    return sheet.replaceAll(`'${family} Variable'`, `'${family}'`).replace(/url\(\.\/files\/([^)]+)\)/g, `url(${FONT_FILES}/${encodeURIComponent(family)}/$1)`);
  }));
  return { css: rules.join("\n") };
}

export async function pinFonts(page) {
  /** What a story asked for from outside the machine that the script can't answer from a pinned copy. */
  const outside = [];
  await page.route((url) => url.hostname !== "127.0.0.1", async (route) => {
    const url = new URL(route.request().url());
    if (url.href.startsWith("https://fonts.googleapis.com/css2?")) {
      const { css, missing } = await pinnedFonts(url.href);
      if (css) return route.fulfill({ contentType: "text/css", body: css });
      outside.push(`${missing.join(", ")}: no pinned font in FONTS`);
      return route.abort();
    }
    if (url.href.startsWith(`${FONT_FILES}/`)) {
      const [family, file] = url.pathname.split("/").slice(2).map(decodeURIComponent);
      if (FONTS[family] && /^[\w.-]+\.woff2$/.test(file)) return route.fulfill({ contentType: "font/woff2", path: join(packageDir(FONTS[family].pkg), "files", file) });
    }
    outside.push(url.href);
    return route.abort();
  });
  return outside;
}
