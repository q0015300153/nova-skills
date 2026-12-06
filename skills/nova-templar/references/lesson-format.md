# lesson.md: one file in, a teaching site out

The short way to build a guidebook site. You write ONE Markdown file. The script chooses the layouts, draws the charts, builds the practice screens, checks everything and tells you what to fix.

```
node <skill>/scripts/lesson.mjs <folder>
```

- A folder without `lesson.md` gets a worked example. Read it, then replace its content.
- Otherwise it builds `<folder>/site/` and prints `RESULT: OK` or a numbered list `N things to fix`, each with a line number.
- Fix the lines it names, run the same command again, and repeat until `RESULT: OK`. Do not edit files inside `site/`.

## Rules

1. Write `lesson.md` in ONE language and name it first in `languages:` (`languages: zh-Hant` for a lesson in Traditional Chinese; without the line it is English). Each further language needs its own `lesson.<lang>.md` (see Translation): write those files before you build.
2. Every section needs narration: a paragraph that starts with `> `. Write what a teacher would say, 1 to 3 sentences, at most 260 characters per paragraph.
3. Key points are short: `- **Heading**: one sentence`. Use what the source says. Never invent numbers.
4. Do not choose a layout unless you have a reason. The script picks one from what you write (see the table).
5. A practice screen copies the real screen: the same labels, in the product's language. Names, numbers and dates are made up. Never use a real person, a real address or a password.

## The file

```
---
title: Name of the lesson
tagline: One line under the name
tour: on                       (optional: adds the guided narrated tour, see modules/tour/MODULE.md; guidebook only)
languages: en, zh-Hant
---

# Chapter title
One sentence about the chapter.

## Section title
One sentence shown under the title.

> Narration, first paragraph.
>
> Narration, second paragraph.

- **Heading**: explanation

Note: one sentence to remember.
```

The address of a section comes from its title (from the title in `lesson.en.md` when the lesson is not in Latin letters). To choose it, end the heading with `{#short-name}`.

## What you write → what the reader sees

| You write | Result |
|---|---|
| `- **Heading**: text` (bullets) | cards, a list, a mosaic or icons, chosen by number and length |
| `- 🔒 **Heading**: text` | the emoji becomes the icon of the point |
| `1. **Heading**: text` (numbered) | steps in order |
| `- [ ] text` (in every bullet) | a checklist the reader ticks |
| `- ✅ **Heading**: text` and `- ❌ **Heading**: text` | do / do not, in two groups (`⚠️` warn, `⏳` waiting) |
| `- [2024] **Heading**: text` (in every bullet) | a timeline or roadmap; the text in `[ ]` is the date or phase |
| `- **Label**: 46%` (a number in every bullet, same unit) | a chart; `- **Label**: 30 → 0.1` plots before and after. Different units in one list (`38% → 14%` and `0.4 → 1.6`) are shown as big numbers |
| a table with 2 columns | terms and their meanings |
| a table with 3 or more columns | a comparison table (first column = the item) |
| `### Heading` and a paragraph under it | a point with a longer text |
| `Note: text` | the "Remember" box |
| `![text](picture.png)` | a picture or video (a file next to `lesson.md`) |
| `Sources:` then `- [name](https://…)` | the source links |
| `Quiz: question` then `- [x] right` and `- [ ] wrong`, then `Why: reason` | a quiz (one right answer) |
| a ```` ```practice ```` block | a simulated screen with guided steps |

One section holds: one first sentence, narration, one or two groups of points, and at most one table, one quiz and one practice.

### Naming a layout (optional)

Put `Layout: <name>` on its own line before the list or table. Names: grid, list, numbered, spotlight, bento, zigzag, icons, flow, steps, timeline, roadmap, cycle, funnel, stairs, versus, beforeafter, dodont, matrix, spectrum, compare, pairs, defs, layers, pyramid, hub, tree, venn, nested, quote, callout, checklist, annotated, split, stats, kpi, meters, waffle, bars, diverging, dumbbell, stacked, gantt, heatmap, areas, segments, columns, line, scatter. `references/layouts.md` says what each one is for.

`Motion: <name>` (optional, anywhere in a section) picks how the section appears: fade, rise, rise-far, sink, from-left, from-right, zoom, zoom-out, tilt, skew. Without it the layout chooses; the site's theme is in `site.js` (`references/architecture.md` → *Motion*).

Some need one more line: `Center: text` (hub, tree, cycle, venn) · `Axes: low | high ; few | many` (matrix, spectrum). Chart words go after the name: `Layout: bars log` (also `whole`, `pct`, `sort`, `unit=kg`).

## Practice block

A JSON object inside a ```` ```practice ```` fence. You describe screens and steps; you write no code.

```
{
  "title": "Turn on two-step sign-in",
  "window": { "kind": "browser", "url": "https://portal.example/", "title": "Portal" },
  "shared": { "side": [ { "nav": ["Home", "Account"] } ] },
  "screens": {
    "Home":    { "main": [ { "heading": "Welcome" }, { "button": "Help" } ] },
    "Account": { "main": [ { "toggle": "Two-step sign-in", "on": false }, { "button": "Recovery codes" } ] }
  },
  "dialogs": { "Recovery codes": [ { "text": "Keep these codes safe." }, { "button": "Done", "close": true } ] },
  "steps": [
    { "title": "Open your account", "say": "Choose **Account** on the left.", "click": "Account" },
    { "title": "Turn it on", "say": "Switch on **Two-step sign-in**.", "set": "Two-step sign-in", "to": "on" },
    { "title": "Check", "ask": "Where do the codes go?", "answers": ["On the phone", "*On paper at home"], "wrong": "Think again." }
  ]
}
```

- `window.kind`: `browser`, `app`, `phone` (its `side` menu is drawn as the tab bar at the bottom), `terminal` or `plain`. Colours of the product: `"accent": "#0b57d0"`.
- A screen is `{ "side": […], "top": […], "main": […], "aside": […] }` or just a list of parts. `shared` holds regions every screen has.
- A part is an object with one of these keys:
  - words: `text`, `heading`, `banner` (+ `"kind": "info|ok|warn|bad"`), `badge`, `empty`, `code`, `note` (a teaching note, not part of the real screen)
  - things to press: `button`, `nav` (a list), `menu` (a list), `tabs` (a list, or `{ "Tab name": [parts] }` for tabs with content)
  - things to set: `toggle` (+ `"on": false`), `check`, `select` (+ `"options": […]`; it starts on the first option or on `"value"`), `input` (+ `"value"`, `"placeholder"`)
  - data: `list` (rows: `"title"` or `{ "title", "sub", "meta", "unread" }`), `table` (`{ "cols": […], "rows": [[…]] }`), `sheet` (a spreadsheet, written like `table`), `tree` (files and folders: `["README.md", { "Docs": ["Plan", "Notes"] }]`)
  - a chat: `chat` (`[["ai", "text"], ["me", "text"]]`) and `composer` (`"composer": "Ask anything", "send": "Send", "reply": "what the AI answers"`)
  - a command line: `"terminal": ["$ git init", "Initialized"], "commands": { "git status": ["nothing to commit"] }`
  - grouping: `row` (a list of parts in one line), `card` (+ `"parts": […]`), `"space"`
- What a press does: `"goto": "Screen"`, `"open": "Dialog"`, `"close": true`, `"toast": "Saved"`, `"set": { "Amount": "" }` (fills or empties a field, turns a switch on or off). These are written on the part of the screen, not on a step. A button or menu item whose label is the name of a screen or dialog goes there by itself, so name each screen like the menu item or button that opens it. A dialog stays open until its × or a button with `"close": true` is pressed, so give that to the button that finishes the dialog (`{ "button": "Save", "close": true, "toast": "Saved" }`).
- Show a part only on a condition: `"when": "Summarize"` (after that button was pressed), `"when": "Dark mode = on"`, `"when": "Amount > 1000"`. A condition is a label, then `=`, `!=`, `>`, `>=`, `<`, `<=`, `contains`, `is empty` or `is not empty`. Join two with `and` or `or`: `"Days > 5 and Type = Annual"`.
- Show what the learner filled in: write the label in braces inside a `text`, `heading`, `banner`, `toast` or `error`: `"text": "Total: {Quantity * Price} for {Quantity} boxes"`. Sums use `+ - * /` between labels and numbers.
- A press that depends on what was filled in gets `"rules"`. They are read in order and the first one that holds decides:
  `{ "button": "Submit", "goto": "Sent", "rules": [ { "if": "Amount is empty", "error": "Enter the amount." }, { "if": "Amount > 5000", "error": "Over 5,000 needs approval." }, { "if": "Category = Travel", "goto": "Travel desk" } ] }`
  `"error"` refuses the press and shows the message of the real system; `goto`, `open`, `toast` or `set` in a rule happen in place of the usual action. When no rule holds, the press does what the button itself says (here `"goto": "Sent"`), so "every other case" needs no rule. Numbers typed by the learner are compared as numbers. To let the learner meet a refusal, write the steps the way it happens: type the wrong value, click, type the right value, click again.
- A step has `title`, `say` (what to do, `**bold**` the label), optional `ok`, and ONE of: `"click": "Label"` · `"set": "Label", "to": "on"` · `"type": "Label", "text": "words"` · `"choose": "Label", "option": "Value"` (one of its `options`, spelled the same) · `"run": "command"` · `"ask": "question", "answers": ["wrong", "*right"]`.
- A step with only `title` and `say` is one the learner just reads (a screen to look at, a message to notice); they press "Got it" to go on.
- A step names a control by its label. You do not say where it is: the script finds the way and highlights the next thing to press. Only when one label does different things on two screens, write `"Screen > Label"`.
- Everything you draw but do not use answers "not part of this practice", like a real screen with parts the lesson skips.

## Translation

For every language in `languages:` after the first, copy `lesson.md` to `lesson.<lang>.md` (for example `lesson.zh-Hant.md`, or `lesson.en.md` when the lesson is not written in English) and translate it sentence by sentence.

- Keep every line in its place: the same headings, the same number of bullets, table rows and `>` paragraphs.
- Do not translate the words before a colon (`Layout:`, `Motion:`, `Note:`, `Quiz:`, `Why:`, `Sources:`), the `[x]` marks, numbers or emoji.
- In a practice block translate only `title`, `say`, `ok`, `ask`, `answers`, `wrong` and `note`. Labels on the screen stay as the product shows them.

## When the script says something is wrong

Each line names the file, the line and what to change. Change only that, and run again. If the same message comes back twice, read the example again (`templates/lesson/lesson.md`); do not delete the section to make the message go away.
