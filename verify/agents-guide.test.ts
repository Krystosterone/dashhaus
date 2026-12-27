/**
 * AGENTS.md is read whole at the start of every agent session, so it stays a short map: what no check can see, and
 * where each rule lives. It has a size limit because it grows back on its own (cut from 65 KB to 28 KB on 2026-11-02,
 * it was 41 KB eight weeks later) and because an agent never says it lost the end: Codex drops everything after 32 KB
 * with no warning, and for those weeks that was the design review. A rule goes in the spec, skill or check that owns
 * it. What the file names must exist, so the map never points at nothing.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const LIMIT = 8 * 1024;
const guide = readFileSync(join(process.cwd(), "AGENTS.md"), "utf8");
const { scripts } = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8"));

describe("AGENTS.md", () => {
  it("stays under 8 KB", () => {
    expect(Buffer.byteLength(guide), "move the rule to the spec, skill or check that owns it, and keep a pointer here").toBeLessThanOrEqual(LIMIT);
  });

  it("names only files and commands that exist", () => {
    const paths = [...guide.matchAll(/`((?:\.agents|docs|packages|scripts|spec|src|verify)\/[\w./-]*)`/g)].map((m) => m[1]);
    expect(paths.length).toBeGreaterThan(10);
    expect(paths.filter((path) => !existsSync(join(process.cwd(), path)))).toEqual([]);
    const commands = [...guide.matchAll(/npm run (?:--silent )?([\w:-]+)/g)].map((m) => m[1]);
    expect(commands.filter((command) => !(command in scripts))).toEqual([]);
    const skills = [...guide.matchAll(/`([a-z-]+)` skill/g)].map((m) => m[1]);
    expect(skills.filter((skill) => !existsSync(join(process.cwd(), ".agents/skills", skill, "SKILL.md")))).toEqual([]);
  });

  it("opens on what no check sees, and points at the rules every skin keeps", () => {
    expect(guide.match(/^## .+$/m)?.[0]).toBe("## Design review");
    expect(guide).toContain("`spec/skins.md` → Rules every skin keeps");
  });
});
