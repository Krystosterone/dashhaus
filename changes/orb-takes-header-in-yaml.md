---
type: breaking
---
Orb takes `header` in YAML, which says what the header draws and at which end: `title`, `subtitle` (or the date in its place), `time` and `shortcut`, each at the `left` or the `right`. It replaces `show_time`, `show_title` and `show_subtitle`, which Orb now refuses: write `header: { left: [title, subtitle], right: [time, shortcut] }` for `show_time: true`, and leave `title` or `subtitle` out of the lists to hide it. In React, `Header` and `DashboardPage` take `parts` in place of `showTime`, `showTitle` and `showSubtitle`. Field keeps its keys.
