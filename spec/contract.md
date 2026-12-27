# The skin contract

A skin is one whole UI on the headless foundation. It gets entities from `@dashhaus/core` and draws them itself; the parts it may not rewrite are `@dashhaus/core/lovelace/skin`, the element runtime every skin's Lovelace card extends, `@dashhaus/core/lovelace/card`, the behaviour every card shares, and `@dashhaus/core/lovelace/schema`, the reader its Lovelace YAML is written against. Those three subpaths are the frozen 1.0 contract. `@dashhaus/core/lovelace/conformance` is its compatibility test: a skin runs it against its own cards.

A skin author installs React 18.3+ or 19 and the packages it needs ([build-a-skin.md](build-a-skin.md#start)).

`home-assistant-js-websocket` is not optional for the app that builds a skin's browser bundle: the element base reaches `@dashhaus/core/websocket`, whose runtime import of the client makes it an optional peer of core, so Vite cannot bundle the card without it. It is not needed by an app that only deploys a prebuilt bundle.

The public packages share one version, currently `0.2.1`, and move together (`spec/release.md`). A standalone
project starts with `npm create dashhaus-skin@latest my-skin`; [build-a-skin.md](build-a-skin.md) walks the whole
journey from install to deploy. Until 1.0, a breaking change to this page is allowed, but it has to be a change to this page: the conformance preset and the package tests are what say the contract still holds. What a skin draws — its markup, classes, tokens, stories and docs — is the skin's own and is never part of this contract.

One name, one meaning: a name added to this contract, a field, a key or an export, never takes one an entry already gives a meaning of its own. A read card says the domain's default drew it with `defaulted`, because `bare` is already the frame's compact row with no control. Where the two meet, in a skin's card, a read card's fields (`ReadCard` in `./schema`, what `readCard` sets) and the frame's props and flags (`CardProps`, `cardShape` and `CardFrame` in `./card`) share no name. An export is named once across `./skin`, `./card` and `./schema`, so an author importing two of them never aliases one: `./card`'s `CardShape` is the frame's flags, `./schema`'s `ReadCard` a read card. A name for a function that reads gets a `read…` verb, and a name for a value keeps its noun: a member a skin fills with a function taking the `Reader` is named `read…` (`CardKindSpec.readOptions`, `LayoutSchema.readItem`), so no name is a reader in one interface and a value in another (`SkinStrategy.options` holds the strategy's keys, `RowEntry.item` holds an item). `verify/lovelace-package.test.ts` holds all three.

## `@dashhaus/core/lovelace/skin`

The frozen skin-author runtime: the custom-element base, the card-picker registration, the dashboard strategy, the token scoping, the automatic layout's `hass` input and the rejected-command status every skin's page shows. A skin's Lovelace card imports this subpath and nothing else from the framework for its element.

A skin may rely on:

- **`LovelaceDashboardElement<C>`** — the base class. A skin implements `styles` (the resource's CSS, already scoped), `parse(raw)` (validate and normalize the YAML), `changed(previous, next)` (whether a new `hass` changes what the page draws), `draw(config, hass)` (the React node) and, optionally, `mountClass`, `fontHref` and `paintHost(config, hass)`. The base owns the shadow root, one store per frontend connection, the React root and its survival across Lovelace moving the card, and the error boundary. It hands its `HaProvider` a `moreInfo` that fires `hass-more-info` from the element, so `useHaMoreInfo` opens Home Assistant's own more-info dialog (a camera's live stream) from any card. `setConfig`, `hass`, `connectedCallback`, `disconnectedCallback`, `getCardSize` and `getGridOptions` are the standard custom-element entry points and keep their meaning.
- **`registerCard(type, element, name, description)`** — define the element and list it in the card picker. Safe to call twice.
- **`defineSkinStrategy(strategy)`** and **`SkinStrategy`** — the skin's dashboard strategy, so Home Assistant's Add dashboard lists the skin under its own name and makes its dashboard with no YAML: `{ type, name, description, documentationURL?, icon?, card, options? }`, where `type` is the strategy's type without `custom:`, `card` the skin's Lovelace card (`custom:<tag>`) and `options` the strategy's keys handed to the card beside `title`. It defines `ll-strategy-dashboard-<type>` and `ll-strategy-view-<type>`, each answering one panel holding the card, and lists the dashboard strategy once in `window.customStrategies`. Safe to call twice. A skin's resource calls it beside `registerCard` (spec/deploy.md → The skins' dashboard strategies).
- **`scopeToHost(css)`** — move a skin's `:root` selectors onto the shadow host, including the theme attribute forms.
- **`autoInput(hass, energy?)`** — the `states`, `entities`, `devices`, `areas` and `floors` an automatic layout reads (the last two keyed in Home Assistant's own order, which `areaOrder` reads), in the shape `@dashhaus/core/lovelace/layout` takes, and `energy`, the energy preferences, when it is given them (`AutoInput.energy`).
- **`energyPrefs(hass)`** and **`heldEnergyPrefs(hass)`** — the base's protected read of Home Assistant's energy preferences (`energy/get_prefs`), for an automatic layout's Energy row. `energyPrefs` starts the read the first time a skin calls it, so a skin calls it only on its automatic path and a page laid out by hand never sends it; it is made once per frontend connection and shared by every card on it, a new connection reads again, and the element draws again when the answer lands. Until then, and for good when the house has none or the read fails, it is `undefined`, so a skin puts it in what decides its layout and lays out without it. The static `heldEnergyPrefs` is what is already held for the connection, without reading, for a static `getStubConfig(hass)`. **`EnergyPrefs`** and **`EnergySourcePrefs`** are Home Assistant's raw shape, as far as a dashboard reads it.
- **`useActionStatus()`** — the store's latest rejected service call for a page's recovery row, or null when there is none: `title` and `detail` (the words, `ActionMessage`), `canRetry` (repeating the call is safe), `retrying`, `retry()` and `dismiss()` (`ActionStatus`). It reads the `HaProvider` the element puts above `draw`, so a row mounted once anywhere in the page covers every card. A wrong alarm code gives null: its recovery stays in the keypad. The row's markup, and where it sits, are the skin's own.
- **`LovelaceHass`** and **`AutoEntityEntry`** — the part of the frontend's `hass` object, and the registry facts per entity, that the element and its layout read.

Not stable: the DOM and focus treatment inside the element, the ids it creates, the order in which it connects the store relative to a render, and the wording of a status's `title` and `detail`. Nav, `useDashboardNav`, room sensors, the main `@dashhaus/core/lovelace` entry and any internal module are outside this subpath.

## `@dashhaus/core/lovelace/card`

The frame a card is drawn in: footprint flags, ids and the article's accessible name, the details state, and the tile/sheet composition. It knows no entity, no store and no Home Assistant; a skin brings the entity and its own markup and CSS.

A skin may rely on:

- **`CardProps`** — `variant?: "card" | "sheet"`, `footprint?: "compact" | "standard" | "featured"`, `showControl?: boolean` (compact only; `false` makes the row the details trigger), `onOpenDetails?` and `onClose?`. A card's own props extend this and keep these meanings. `CardFrameOptions` is the subset the frame reads.
- **`cardShape(options)`** — the flags derived from the props: `sheet` (the full view), `compact`, `featured`, `bare` (compact with no inline control) and the normalized `footprint`. The sheet ignores the footprint and the control. These names and their truth table are stable.
- **`useCardFrame(options)`** — `cardShape` plus `uid` (stable for the render, for composing other ids), `nameId` and `article` (`aria-labelledby` pointing at the card's title). A skin spreads `article` onto its `<article>` and puts `nameId` on the element that names the card. The ids' *shape* is not stable; the relationship is.
- **`ActionCardProps<A>`** — `CardProps` for a card with a guarded action (a lock's unlock): `onOpenDetails?(action?)` opens the details on that action, and `action?` is the action the sheet starts on. `DetailsAction<P>` reads `A` back from a card's props (`never` for a card with none).
- **`useDetails(defaultOpen?, defaultAction?)`** — `open`, `action` (what the details opened on, cleared when they close), `openDetails(action?)` and `closeDetails`, the state a tile owns and a sheet receives. `defaultAction` opens them on it. An event handed to `openDetails` (a click handler passed straight to `onClick`) is no action.
- **`CardDialog`** — the native modal dialog a skin's sheet draws inside. Its props are `CardSheetProps` (`open`, `onClose`, `label`, `children`) plus `className`, `handle`, `snapBack`, `closeMs` and `phone`. It mounts its content while open, keeps the scroll lock, closes on Escape and backdrop, and drags down to close on phones. A skin may style it and pass a drag handle; it may not rely on the DOM inside it.
- **`detailsSheet(Card, Sheet, label)`** — the card again as `variant="sheet"` inside the skin's `Sheet`, labelled from the card's own props. Returns a component taking `SheetProps<P>`: the card's props without the card-only ones, plus `open` and `onClose`.
- **`detailsTile(Card, DetailsSheet, className?)`** — a dashboard-ready tile: the card in its size container, owning the details state. Returns a component taking `TileProps<P>`: the card's props without `variant`, `onOpenDetails`, `onClose` or `action`, plus `defaultOpen?` and, for a card with a guarded action, `defaultAction?` for stories. A card that calls `onOpenDetails(action)` gets its sheet on that action; no card writes a tile of its own for it.

Not stable: the class names, markup and CSS of any skin; the exact ids `uid` and `nameId` produce; the focus treatment and internal DOM of `CardDialog`; and the number of elements between the tile and the card.

## `@dashhaus/core/lovelace/schema`

The shared YAML reader and the kind table that turns an entity id and a `card:` key into the skin's own normalized card. Pure: no React, no DOM, no skin and no Node builtin, so a config and a generated skin can import it.

A skin may rely on:

- **`Reader`** — the reader a skin extends: `problem(path, message)`, `keys`, `string`, `boolean`, `number`, `choice`, `entityId`, `optionalEntity`, `navEntry` and `nav`. Every problem is collected on `problems`, with the path it belongs to; a skin reports them through `DashboardConfigError`, whose `problems` array is the stable part.
- **`readCard(read, schema, value, path)`** and **`readCards(…)`** — read one card or a non-empty list, fill the entity and kind, read the common keys and the selected kind's keys, and apply the kind's options. The result has `entity`, `kind`, whatever `schema.base` returns and whatever the kind's `readOptions` returns, and `defaulted: true` (`ReadCard.defaulted`) when the domain's own kind drew it only because nothing chose another: no `card:`, no id pattern and none of that kind's own keys, on a domain another kind also draws. `defaulted` is information a skin may use or ignore: Orb and Field draw such a `sensor.*` as their numeric card when `sensorCard` says so, and a skin with no numeric card draws its own sensor card, as before. A key that only another kind on the same domain takes, with no `card:` given, is reported as that kind's (`"stale_after" is the owlet card's: add card: owlet`) rather than as unknown.
- **`cardKinds(table)`**, **`cardKindOrder(domainKind, shared)`** and **`renderCard(renderers, card, …args)`** — the two tables a skin keeps (a domain's own card, then the cards sharing a domain) and the dispatch from a normalized card to its renderer. `CardKindSpec` gives a kind its `domains`, an optional `id` pattern and its `keys`; the order an entity tries its kinds is stable.
- **The option readers** — `readColor`, `readUnit`, `readSensorOptions`, `readWeatherOptions`, `readAlarmOptions`, `readOwletOptions`, `readCameraOptions` and `readNumericOptions` (a numeric reading's `unit` and the limits it warns past, `warn_above` and `warn_below`). They are the per-kind escape hatch: a kind's `readOptions` calls the ones its card takes, in the order its YAML reads them, so its defaults and error order stay its own.
- **The layout** — `readBody(read, schema, raw, path?)` reads a page's `cards` or `rows` into `RowConfig<I>[]` (undefined when it has neither, for the skin's automatic layout), and `readRow` one row. A skin gives a `LayoutSchema<I>`: its `noun`, its `maxColumns`, its `readItem` (`readCard`, or its own for a bundle) and how its footprints may share a row (`lattice`, `stacks` or `uniform`). With `areas: true`, `readBody` and `readRow` also read `area`, the room a page or a row is about, into each `RowConfig`, for a skin whose cards then leave it off; the skin adds `area` to its page's allowed keys itself. Each `RowEntry` carries the item, its `width` and its `column`. `BODY_KEYS` and `PLACEMENT_KEYS` are the keys a skin adds to its page's and its cards' allowed keys, and `PAGE_KEYS`, `ROW_KEYS` and `LOVELACE_KEYS` say which of them a page and a row take and which Home Assistant reads itself, for a skin that lists its keys; `rowTitles`, `rowItems` and `mapRowItems` walk rows. `Reader.page` and `Reader.pages` read a page's id and title and hand its body to the skin's reader. The grammar is spec/deploy.md → The format.

The escape hatches, in one place:
- `CardKindSpec.id` picks a kind on a domain another kind also draws; `CardKindSpec.keys` adds the YAML keys that kind accepts; `CardKindSpec.readOptions(read, raw, at)` reads that kind's settings and returns the fields merged into the card.
- `CardReadSchema.before` rejects a value before reading it; `checkKeys` replaces the unknown-key check with a skin's own reasons; `noKind` and `missing` replace the two default messages; `stopOnInvalidCard` chooses between stopping at a bad `card:` and falling back to the domain's default.

Not stable: the wording of a problem (the path and the fact that it was collected are stable); the order in which checks run when a skin supplies its own `base` or hooks; and the shape of a skin's per-kind options, which belongs to that skin.

## `@dashhaus/core/lovelace/conformance`

The generic card checks, for a skin outside this repo. It reads a skin's files from disk, so it is Node- and test-only: no React, no DOM, no CSS, and no test runner of its own. Import it in a test and assert the findings are empty.

```ts
import { checkCards } from "@dashhaus/core/lovelace/conformance";

expect(checkCards({
  skin: "skin",
  storyPrefix: "MySkin/Cards",
  component: (Name) => `${Name}Card.tsx`,
  stories: (Name) => `${Name}.stories.tsx`,
  code: (source) => source.match(/useCard\("([a-z]+)"/)?.[1],
  allowedClass: (cls, { code }) => cls === code || cls.startsWith(`${code}-`),
})).toEqual([]);
```

What it reads, and the rule each failure names:

| Rule | What it proves |
| --- | --- |
| `component` | Every folder in `<skin>/cards/` has the component the skin declares. |
| `stories` | It has the story file the skin declares. |
| `story-title` | The stories are titled `<storyPrefix>/<Name>`. |
| `code` | The component source yields a code, when the skin declares how to read one. |
| `class-prefix` | Every class the folder's CSS defines or its TSX sets is allowed by the skin's rule. |
| `import` | The component imports no specifier the skin's `forbiddenImport` refuses. |
| `unique-code` | No two cards share a code. |

`checkCards(check, { root })` resolves from `root` (default `process.cwd()`). `cardFolders(skin, { root })` and `strayClasses(dir, allowed, { root })` are the file helpers underneath. The repo's own conformance tests keep their assertions about exports, docs, Storybook order, Design rules, the Lovelace wiring and the Home Assistant slice beside the preset; those are repo rules, not a skin contract. A generated skin inside this repo runs the same preset from its card test, and keeps its repo-specific readers on `verify/conformance.ts`.

Not stable: the wording of a finding's `message`; the `card` and `rule` fields are the contract. The preset does not check a skin's exports, docs, Storybook order or Lovelace wiring, and it is not a substitute for a skin's own tests.

## What a domain declares about its actions

Outside the frozen subpaths, a skin that draws a domain it doesn't know reads what the domain declares about its actions, `<NAME>_ACTIONS` and the `ActionKind` type from `@dashhaus/core` (core.md → each domain declares what its actions are). `asks: true` means an action is never one tap: it asks first, on the skin's question or keypad. `when` narrows `asks` to the entities whose field holds one of its values, keyed by the field (`when: { deviceClass: ["garage", "door", "gate"] }` on a cover's open and close, and on its position, which no skin sets for those three). It is optional and additive: a reader written before it ignores it and asks every time, which fails safe, so a curtain asks too until the reader reads `when`.

## What is not stable yet

- **The main `@dashhaus/core/lovelace` entry** — the nav, `useDashboardNav`, `useRowLayout` (a row's tracks from its own width, each card's grid lines, and whether its anchors hold), room sensors, `sensorCard` and `useSensorCard` (the card a `sensor.*` listed on its own draws, from what its attributes declare: `sensor` for a room reading, a text sensor or no state, `numeric` for any other that declares a number), the token scoping, `actionMessage` and `useNoticeFocus` (the keyboard's way back from a recovery row's buttons). It re-exports `useActionStatus`, whose stable home is `./skin`. A skin's Lovelace card imports the element from `./skin` instead; the main entry's surface is not frozen for a third-party skin.
- **`@dashhaus/core/lovelace/layout`** — the automatic layout's helpers, published for dashboard configs, the wall's (`wallAreas`, `placeColumns`, `WALL_BANDS`, `wallFootprint`, `outsideArea`, `columnAreas`, and `readAutoLayout` for a skin's `layout` key), and the row placement (`trackCount`, `placeRow`, `spanWidth`, `TrackPolicy`). Its signatures may still change.
- **`@dashhaus/core/lovelace/vite`** — does not exist. There is no build integration to depend on; the deploy config owns its `build()`, and no consumer has needed a shared one yet. A demonstrated need starts that cut.
- **Storybook and generator templates** — the story set and the generated skin are this repo's conventions, not a package contract.
- **CSS and DOM** — a skin's class names, tokens, data attributes and the DOM it draws are its own; another skin or a consumer may not depend on them.
