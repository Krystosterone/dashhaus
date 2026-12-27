# Dashhaus Studio

Studio uses the real Storybook examples for Orb and Field. It runs locally with demo entities. It needs no account or Home Assistant connection.

Run `npm run studio` and open [Studio](http://127.0.0.1:6006/design/index.html). The existing `npm run design` command opens the same server. A static Storybook build includes the same page under `design/index.html`.

## Compare

- **Patterns** shows each rule, its rationale and a counterexample. Open the list of consumers to see the cards that use a pattern. Some cards only show it after an interaction or on a dashboard.
- **Cards** lists each card and its stories. Select a state on an example. Choose **Compare skins** to put the same state from both skins on the canvas when available.
- **Canvas** holds up to 12 examples. Change the skin to add cards from the other library. Duplicate an example to compare two states. Use Earlier or Later to change their order. Restore a cleared canvas with **Restore canvas**.
- **Dashboards** shows whole examples at their native widths. **Review** aligns live examples with saved captures. On narrow screens, use **Show reference** to switch between them. Layout checks measure geometry. Visual approval requires a reviewer. Use the automated check for pixel comparisons with a fixed clock and pinned fonts.
- **Compare themes** shows dark and light together. Field calls them Black and Alloy. A mixed canvas supports the two shared footprints. Fit uses up to 360 px. Collections such as Sizes set their own widths.
- Select an overlay to inspect the rendered layout. Baselines are estimates. Hit boxes include stretched buttons and can overlap. Use the live controls to verify behaviour.

The URL saves the starting examples and filters. On browsers with `moveBefore`, rearranging examples keeps live interactions. Older browsers can reload a moved example. A reload, a changed preview size or a different starting story restarts the affected demos. A local link needs a running server at the same address.

## Agent tools

Studio exposes the official Storybook MCP addon at `http://127.0.0.1:6006/mcp` on the development server. Use `docs-list`, `docs-show` (for example, `orb-cards-lock`) and `docs-show-story` to discover the demo components. Use `stories-find-by-component` for source paths. The manifests describe story fixtures. Check the skin's public exports before using a component in an app. The ordinary Storybook command and static builds omit MCP. Tests use the repository's Playwright and axe checks.

Run the following commands from the repository root. The silent npm option keeps stdout available for JSON.

```sh
npm run --silent studio -- impact orb/shared/Stepper
npm run --silent studio -- inspect orb/lock/jammed --width 358 --size compact
npm run --silent studio -- compare orb/shared/Stepper --matrix
npm run --silent studio -- compare orb/cover orb/climate --matrix
npm run --silent studio -- audit orb --pattern warning
npm run --silent studio -- review --against HEAD
```

- **impact** follows references to a shared export or stylesheet. Each path includes source evidence. A null consumer denotes a page or bundle. Shared CSS and conditional code can reach more cards than display a part. Dynamic class names and package imports can escape this analysis.
- **inspect** and **compare** accept `skin/card[/state]` targets. Use `--state` for a common state or `--matrix` for six widths from 200 to 464 px. Use `--theme light` or `--theme dark` to restrict the output.
- **compare** also accepts a shared part or stylesheet. Studio reads the same evidence as **impact** and adds each affected card once. For page uses, it includes dashboard, Lovelace card and bundle stories at their own dimensions. The report keeps the dependency paths under `impacts`. By default, Studio also includes All states and Details variants. For example, Dyson shows its heat target only in a heated Details view. Use `--state` to limit the cards to one common state. Check the captures to confirm the part appears.
- **audit** checks all card stories for one skin. With a pattern, it checks the documented examples and one example of each remaining consumer. The `matches` field identifies the patterns actually visible. A consumer can be valid without showing the pattern in its first story.
- **review** compares the current rendering with stored references. With `--against <revision>`, it reads that revision's saved images and lists changes to tracked design, skin and core files. It never executes code from the revision. If the revision has no captures, results say `missing`. A difference requests review and never changes an approved reference.

Each render command builds a test Storybook first. Pass `--built` to reuse a current build. The command writes PNGs, a report and two review tasks to `dist/studio/<command>/`. Run one build at a time. Save reports before repeating a command. A render failure or rule violation gives a nonzero exit code.

## Independent reviews

1. Run **impact** before editing a shared part. Use **compare** on that target after editing it. Use **Export review** for the current workspace or run a render command. The browser waits for measurements and records rendering failures.
2. Give each reviewer one task and the same examples. The CLI writes separate `reviewer-1.json` and `reviewer-2.json` files. Browser exports hold both under `tasks`. Keep the automated results separate until both reviews finish.
3. Ask each reviewer to fill `responses` in order. An empty array records a completed check with no findings. Each finding needs `severity`, `observation` and `steps` strings. A skipped example needs an object with a `skipped` reason.
4. Run `npm run --silent studio -- reconcile report.json first.json second.json` with the report and both completed tasks. Studio verifies the run, roles and example URLs. It reports each finding and skipped check separately. It exits with a nonzero status for either or for an incomplete review.

Studio does not contact model providers or send reports. Reviewers need access to the examples. CLI story URLs are relative to the Storybook server.

## Review

Run `npm run design:check` with Playwright Chromium installed. Open `dist/design-review/index.html`. CI uploads the same directory as **design-review** from its first Storybook shard.

The report covers both skins. It includes the first example of every card, multi-state and size stories, Details, unavailable Details, dashboards and the contract examples. Selected examples have both themes. The existing Storybook suite separately covers every story and axe.

Browser failures identify the rule, story, selector, observed value and expected value. A missing example or a seeded fault that its rule misses also fails the check. A different screenshot asks for visual inspection. It cannot decide whether the change improved the design. Pictures use pinned fonts and a fixed clock. Chromium and OS versions can still affect pixels.

**Independent review.** The jury page contains captures and questions for six roles. Reviewers need the live board for interactions, focus order and spoken output. The report never counts a review as complete because the automated checks passed.

**Calibration.** Give each reviewer only the generated `blind/` folder. Keep the answer key separate. Each case has an opaque ID. The folder mixes real examples with deliberately broken ones. Record the matching rule in `answers.json`, or enter an empty string for a clean case. Run `npm run design:score -- path/to/answers.json` against the same run. It reports detections, misses and false alarms. It rejects incomplete results. Some faults affect interaction and can be invisible in a still.

## Design records

[Orb's spec](../spec/orb.md) owns Orb's rules, priorities and trade-offs. A rule tagged with an ID, such as `(ORB-D01)`, is a decision. [patterns.json](patterns.json) holds its evidence and no rule text. Studio and the review report join the two through [rules.js](rules.js). To change a rule, edit the spec. To add one, tag its bullet with the next number and add its pattern. Field still keeps its decisions in [field.md](field.md) and its rule text in `patterns.json` until they move to [its spec](../spec/field.md).

The selectors in `patterns.json` connect the visible example with the browser measurements. Card folders identify consumers, including those that show the pattern only in exceptional states.

[references.json](references.json) records the source revision and review status of each capture. Orb uses the **approved** references. Field captures remain **candidates**. A check writes new captures only to the report directory. Changing a reference is a separate, deliberate review. Keep its reason and counterexample with the pattern. Preserve earlier decisions when the convention changes. A replacement gets a new ID.

[Geometry](geometry.js) contains the read-only browser checks. Each rule has a corresponding [fault case](../scripts/design/mutations.js). The unit tests check the links between the contracts, examples, decisions, captures and fault cases. The browser then verifies them against real components.
