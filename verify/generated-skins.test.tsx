/// <reference types="vite/types/importMeta.d.ts" />
/**
 * Every skin the generators made, held in one place (spec/skins.md): its cards drawn on the domain's seeds and fixture,
 * its files and registrations, its parts, its CSS and its Lovelace card. A skin joins by its card registry
 * (`lovelace/registry.tsx`) and a card by its folder, so `new-skin`, `new-card --skin` and `study:keep` write no test:
 * a skin's own tests hold only what is special to it. Orb and Field have no registry; their own suites and
 * conformance tests hold them. A skin outside this repository has its scaffold's checks instead.
 */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ComponentType, ReactNode } from "react";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { HaProvider, createHaStore } from "@dashhaus/core";
import type { HaTransport, HassEntities } from "@dashhaus/core";
import { DashboardConfigError } from "@dashhaus/core/lovelace";
import { cardFolders, checkCards } from "@dashhaus/core/lovelace/conformance";
import { renderConnected } from "@dashhaus/core/testing";
import { generated, referenceSkins, seams, storySection, studies } from "../scripts/packages.js";
import { exists, read, uncomment } from "./conformance";

const adapter = vi.hoisted(() => ({ createHomeAssistantTransport: vi.fn() }));
vi.mock("@dashhaus/core/websocket", () => adapter);

type Module = Record<string, unknown>;
type Draw = ComponentType<Record<string, unknown>>;
interface Seed { entity: { entityId: string; name: string; state: string } }

const modules = import.meta.glob<Module>(["../src/skins/*/index.ts", "../src/skins/*/lovelace/*.{ts,tsx}", "!**/*.{test,stories}.*"]);
const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
const folders = readdirSync(join(process.cwd(), "src/skins"), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);

const skins = folders.filter((skin) => exists(generated.file(skin, generated.files.registry))).map((skin) => {
  const dir = generated.dir(skin);
  return {
    skin, dir,
    Skin: skin.split("-").map(capital).join(""),
    CONST: skin.replace(/-/g, "_").toUpperCase(),
    design: studies.is(JSON.parse(read(generated.file(skin, generated.files.manifest)))) ? studies.designDoc(skin) : seams.skinDoc(skin),
    cards: cardFolders(dir).map((name) => ({ name, Name: capital(name) })),
    /** An export of one of the skin's modules; one that is missing is named. */
    async load<T>(path: string, name: string): Promise<T> {
      const module = await modules[`../${dir}/${path}`]?.();
      if (!module || !(name in module)) throw new Error(`${dir}/${path} exports no ${name}`);
      return module[name] as T;
    },
  };
});

it("holds every skin but the reference skins, by its card registry", () => {
  const held = [...skins.map(({ skin }) => skin), ...Object.keys(referenceSkins)];
  expect(folders.filter((skin) => !held.includes(skin))).toEqual([]);
});

describe.each(skins)("the generated $skin skin", ({ skin, Skin, CONST, dir, design, cards, load }) => {
  describe.each(cards)("$name card", ({ name, Name }) => {
    const component = `${Skin}${Name}Card`;
    let Card: Draw;
    let seeds: Seed[];
    beforeAll(async () => {
      Card = await load<Draw>("index.ts", component);
      const domain: Module = await import(/* @vite-ignore */ `@dashhaus/core/seeds/${name}`);
      seeds = Object.values(Object.entries(domain).find(([key]) => key.endsWith("_SEEDS"))![1] as Record<string, Seed>);
    });
    const available = () => seeds.find(({ entity }) => entity.state !== "unavailable")!.entity;

    it("has its files, and is registered and documented", async () => {
      expect([
        ...["tsx", "css", "stories.tsx"].map((ext) => `${dir}/cards/${name}/${component}.${ext}`), `${dir}/cards/${name}/icons.tsx`,
        ...["tsx", "stories.tsx"].map((ext) => `${dir}/ha/Ha${component}.${ext}`),
      ].filter((path) => !exists(path))).toEqual([]);
      expect(Object.keys(await load<object>("lovelace/registry.tsx", `${CONST}_CARDS`))).toContain(name);
      expect(read(design), `${design} has the card's section`).toMatch(new RegExp(`^## ${Name.replace(/([A-Z])/g, " $1").trim()}$`, "mi"));
    });

    it("names its entity, and opens its facts in Details from the name", () => {
      const entity = available();
      const view = render(<Card entity={entity} />);
      fireEvent.click(view.getByRole("button", { name: entity.name }));
      expect(view.getByRole("dialog").textContent).toContain(entity.entityId);
    });

    it("says it is unavailable", () => {
      const { entity } = seeds.find((seed) => seed.entity.state === "unavailable")!;
      const { container } = render(<Card entity={entity} />);
      expect(container.querySelector(`.${skin}-card`)?.getAttribute("data-state")).toBe("unavailable");
      expect(within(container).getByText("Unavailable")).toBeTruthy();
    });

    it("is what the registry draws for its domain, and follows the store", async () => {
      const raw: HassEntities = JSON.parse(read(`packages/core/src/ha/fixtures/${name}.json`));
      const [id, entity] = Object.entries(raw).find(([, { state }]) => !["unavailable", "unknown"].includes(state))!;
      const { domains } = (await load<Record<string, { domains: string[] }>>("lovelace/registry.tsx", `${CONST}_CARDS`))[name];
      expect(domains).toContain(id.split(".")[0]);
      const draw = await load<(item: object, footprint: string) => ReactNode>("lovelace/registry.tsx", `render${Skin}Card`);
      const live = renderConnected(draw({ entity: id, kind: name, history: false }, "standard"), raw);
      const card = () => live.container.querySelector(`.${skin}-card`);
      await waitFor(() => expect(card()).not.toBeNull());
      expect(card()!.getAttribute("data-state")).not.toBe("unavailable");
      const drawn = card()!.className;
      act(() => live.emit({ ...raw, [id]: { ...entity, state: "unavailable" } }));
      await waitFor(() => expect(card()?.getAttribute("data-state")).toBe("unavailable"));
      expect(card()!.className).toBe(drawn);
    });
  });

  it("passes the generic card checks", () => {
    expect(checkCards({
      skin: dir,
      storyPrefix: `${storySection(read(generated.file(skin, generated.files.storybook)))}/Cards`,
      component: (Name: string) => `${Skin}${Name}Card.tsx`,
      stories: (Name: string) => `${Skin}${Name}Card.stories.tsx`,
      allowedClass: (cls: string, card: { name: string }) => cls.startsWith(`${skin}-`) || cls.startsWith(`${card.name}-`),
      forbiddenImport: (specifier: string) => /^(?:\.\.\/)+ha\//.test(specifier),
    }), "@dashhaus/core/lovelace/conformance").toEqual([]);
  });

  it("names a card's article after its title, which opens and closes its details", async () => {
    const Frame = await load<Draw>("index.ts", `${Skin}CardFrame`);
    const { getByRole } = render(<Frame name="Ceiling" area="Living room" state="on" summary="80%" />);
    expect(getByRole("article", { name: "Ceiling" })).toBeTruthy();
    const title = getByRole("button", { name: "Ceiling" });
    expect(title.getAttribute("aria-haspopup")).toBe("dialog");
    fireEvent.click(title);
    expect(getByRole("dialog", { name: "Ceiling details" })).toBeTruthy();
    fireEvent.click(getByRole("button", { name: "Close Ceiling details" }));
  });

  it("keeps an unavailable action focusable but inert", async () => {
    const Action = await load<Draw>("index.ts", `${Skin}Action`);
    const onPress = vi.fn();
    const action = render(<Action label="Toggle" unavailable onPress={onPress} />).getByRole("button", { name: "Toggle" });
    expect(action.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(action);
    expect(onPress).not.toHaveBeenCalled();
  });

  describe("CSS", () => {
    const css = (path: string) => uncomment(read(path));
    const tokens = `${dir}/styles/tokens.css`;
    const ui = `${dir}/shared/ui.css`;
    const files = readdirSync(join(process.cwd(), dir), { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".css")).map((file) => `${dir}/${file}`);

    it("keeps colours in tokens of its own, on :root (and its surface), themed on its own attribute", () => {
      for (const path of files.filter((file) => file !== tokens)) expect(css(path), path).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch|lab)\(/i);
      const source = css(tokens);
      expect([...source.matchAll(/(--[\w-]+)\s*:/g)].map(([, name]) => name).filter((name) => !name.startsWith(`--${skin}-`))).toEqual([]);
      expect([...new Set([...source.matchAll(/\[(data-[\w-]+)/g)].map(([, name]) => name))]).toEqual([`data-${skin}-theme`]);
      const selectors = [...source.matchAll(/([^{}]+)\{[^{}]*?--[\w-]+\s*:/g)].map(([, selector]) => selector.trim());
      expect(selectors.filter((selector) => !selector.split(",").every((part) => part.trim().startsWith(":root") || part.trim() === `.${skin}-surface`))).toEqual([]);
    });

    it("fixes each footprint's height, the one its design rules name, whatever the state or viewport", () => {
      const source = css(ui);
      const height = (selector: RegExp) => source.match(new RegExp(`${selector.source}\\s*\\{(?:[^}]*[;\\s])?height:\\s*(\\d+)px`))?.[1];
      for (const [footprint, selector] of [["standard", new RegExp(`\\.${skin}-card`)], ["compact", new RegExp(`\\.${skin}-card\\[data-footprint="compact"\\]`)]] as const) {
        expect(height(selector), `the ${footprint} card's height in ${ui}`).toBeDefined();
        expect(read(design), `${design} names the ${footprint} height`).toMatch(new RegExp(`\\b${height(selector)}\\s?px`));
      }
      expect(source).not.toMatch(/data-state[^}]*height\s*:/);
      expect(source).not.toMatch(/height:\s*\d+vh/);
    });

    it("animates compositor or colour properties with its own easing", () => {
      for (const path of files) {
        for (const [, value] of css(path).matchAll(/transition(?:-property)?\s*:\s*([^;}]+)/g)) {
          expect(value, path).not.toMatch(/\b(?:width|height|margin|padding|top|right|bottom|left|grid|flex)\b/);
          expect(value, path).toContain(`var(--${skin}-`);
        }
      }
    });

    it("keeps controls non-selectable and touch-safe", () => {
      const source = css(ui);
      expect(source).toMatch(new RegExp(`\\.${skin}-action[^}]*user-select:\\s*none`));
      expect(source).toMatch(new RegExp(`\\.${skin}-action[^}]*touch-action:\\s*manipulation`));
      expect(source).toContain("@media (hover: hover) and (pointer: fine)");
    });
  });

  describe("Lovelace card", () => {
    it("lays entities out by area, those in none last, and leaves out what no card draws", async () => {
      const autoCards = await load<(input: object) => unknown[]>("lovelace/auto.ts", "autoCards");
      expect(autoCards({ states: { "input_text.note": { attributes: { friendly_name: "Note" } } } })).toEqual([]);
      const areaRows = await load<(cards: object[]) => { title?: string }[]>("lovelace/auto.ts", "areaRows");
      expect(areaRows([{ entity: "light.a" }, { entity: "light.b", area: "Kitchen" }]).map(({ title }) => title)).toEqual(["Kitchen", undefined]);
    });

    it("reads its YAML and says every problem in it", async () => {
      const parse = await load<(raw: unknown) => object>("lovelace/config.ts", `parse${Skin}Config`);
      const problems = (raw: unknown) => {
        try { parse(raw); return []; }
        catch (error) { if (error instanceof DashboardConfigError) return error.problems; throw error; }
      };
      expect(parse({ title: "Home", show_time: true, footprint: "compact" })).toMatchObject({ title: "Home", showTime: true, footprint: "compact" });
      expect(problems({ cards: [], footprint: "large", show_time: "yes" })).toEqual([
        '"footprint" must be one of "standard", "compact"',
        'cards: must be a list of at least one Card: entity ids like light.kitchen, or maps with an "entity" — each on its own line starting with "- "',
        '"show_time" must be true or false',
      ]);
      expect(problems({ rows: [{ title: "A", columns: 5, cards: [] }, { sections: [] }] })).toEqual([
        'rows[0]: "columns" must be a whole number from 1 to 4, or auto',
        'rows[0]: "cards" must be a list of at least one Card',
        'rows[1]: rows don\'t nest: list this row\'s cards under its own "cards", and put the inner sections beside it in the page\'s "rows"',
        'rows[1]: "cards" must be a list of at least one Card',
      ]);
    });

    it("draws an empty page on one store per connection, themed on the skin's own host attribute", async () => {
      adapter.createHomeAssistantTransport.mockReset().mockImplementation((): HaTransport => ({ subscribeEntities: (listener) => { queueMicrotask(() => listener({})); return () => undefined; }, callService: async () => undefined }));
      const create = await load<(css: string) => CustomElementConstructor>("lovelace/card.tsx", `create${Skin}Card`);
      customElements.define(`dashhaus-${skin}-test`, create(`:root { --${skin}-page: #fff; }`));
      const card = document.createElement(`dashhaus-${skin}-test`) as HTMLElement & { setConfig(raw: unknown): void; hass: unknown };
      const connection = {};
      card.setConfig({ title: "Home" });
      card.hass = { connection, states: {}, themes: { darkMode: false } };
      await act(async () => { document.body.append(card); await Promise.resolve(); });
      expect(card.shadowRoot?.querySelector(`.${skin}-header h1`)?.textContent).toBe("Home");
      expect(card.shadowRoot?.querySelector(`.${skin}-dashboard-empty`)?.textContent).toMatch(/^No\b.*\bentities\b/);
      expect(card.getAttribute(`data-${skin}-theme`)).toBe("light");
      await act(async () => { card.hass = { connection, states: {}, themes: { darkMode: true } }; });
      expect(card.getAttribute(`data-${skin}-theme`)).toBe("dark");
      expect(card.hasAttribute("data-theme")).toBe(false);
      expect(adapter.createHomeAssistantTransport).toHaveBeenCalledTimes(1);
      await act(async () => card.remove());
    });

    it("shows a rejected command, retries it and clears", async () => {
      const Dashboard = await load<Draw>(`lovelace/${Skin}Dashboard.tsx`, `${Skin}Dashboard`);
      const callService = vi.fn(async () => undefined).mockRejectedValueOnce(new Error("rejected"));
      const entities: HassEntities = { "light.kitchen": { entity_id: "light.kitchen", state: "on", attributes: { friendly_name: "Kitchen light" } } };
      const store = createHaStore({ subscribeEntities(listener) { queueMicrotask(() => listener(entities)); return () => undefined; }, callService });
      render(<HaProvider store={store}><Dashboard title="Home" rows={[]} footprint="standard" /></HaProvider>);
      await waitFor(() => expect(store.getSnapshot().status).toBe("connected"));
      expect(screen.queryByRole("alert")).toBeNull();
      await act(async () => { await store.callService("light", "toggle", { entity_id: "light.kitchen" }).catch(() => undefined); });
      expect(screen.getByRole("alert", { name: "Home Assistant action failed" }).textContent).toContain("Kitchen light didn’t respond");
      fireEvent.click(screen.getByRole("button", { name: "Retry" }));
      await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
      expect(callService).toHaveBeenCalledTimes(2);
    });
  });
});
