---
type: breaking
---
Orb takes `header` in YAML, which says what the header draws and at which end: `title`, `time` and `shortcut`, each at the `left` or the `right`. It replaces `show_time` and `show_title`, which Orb now refuses: write `header: { left: title, right: [time, shortcut] }` for `show_time: true`, and leave `title` out of the lists for `show_title: false`. In React, `Header` and `DashboardPage` take `parts` in place of `showTime` and `showTitle`. Field keeps its keys.
