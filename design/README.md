# Design Observatory

The Observatory shows the real Storybook examples for Orb and Field. It uses demo entities and needs no Home Assistant connection.

## Compare

Run `npm run design`. Open [the local board](http://localhost:6006/design/index.html). A static Storybook build includes the same page under `design/index.html`.

- Select a pattern to compare its examples or select **Every card** to browse a skin.
- Choose a state within an example. The URL keeps that choice when you change width, footprint or theme.
- Select **Compare themes** to put both treatments side by side. The filters also support different story choices for each theme.
- Check **Dashboards** for the whole page. Dashboard stories own their size. Stories with multiple sizes can override width and footprint.
- Select an overlay to inspect the rendered layout. Baselines are font estimates. Hit boxes include stretched buttons and can overlap. Use the live controls to verify actual behaviour.
- Open **Rule and counterexample** for the decision behind the pattern. The reference disclosure shows the saved image at the original story size.

## Review

Run `npm run design:check` with Playwright Chromium installed. Open `dist/design-review/index.html`. CI uploads the same directory as **design-review** from its first Storybook shard.

The report covers both skins. It includes the first example of every card, multi-state and size stories, Details, unavailable Details, dashboards and the contract examples. Selected examples have both themes. The existing Storybook suite separately covers every story and axe.

Browser failures identify the rule, story, selector, observed value and expected value. A missing example or a seeded fault that its rule misses also fails the check. A different screenshot asks for visual inspection. It cannot decide whether the change improved the design. Pictures use pinned fonts and a fixed clock. Chromium and OS versions can still affect pixels.

**Independent review.** The jury page contains captures and questions for six roles. Reviewers need the live board for interactions, focus order and spoken output. The report never counts a review as complete because the automated checks passed.

**Calibration.** Give each reviewer only the generated `blind/` folder. Keep the answer key separate. Each case has an opaque ID. The folder mixes real examples with deliberately broken ones. Record the matching rule in `answers.json`, or enter an empty string for a clean case. Run `npm run design:score -- path/to/answers.json` against the same run. It reports detections, misses and false alarms. It rejects incomplete results. Some faults affect interaction and can be invisible in a still.

## Design records

[Orb](orb.md) and [Field](field.md) each have their own priorities. The skin specs own the detailed rules. The decision tables link each rule to [patterns.json](patterns.json). Its selectors connect the visible example with the browser measurements. Card folders identify consumers, including those that show the pattern only in exceptional states.

[references.json](references.json) records the source revision and review status of each capture. Orb uses the **approved** references. Field captures remain **candidates**. A check writes new captures only to the report directory. Changing a reference is a separate, deliberate review. Keep its reason and counterexample with the pattern. Preserve earlier decisions when the convention changes. A replacement gets a new ID.

[Geometry](geometry.js) contains the read-only browser checks. Each rule has a corresponding [fault case](../scripts/design/mutations.js). The unit tests check the links between the contracts, examples, decisions, captures and fault cases. The browser then verifies them against real components.
