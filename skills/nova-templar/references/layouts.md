# Layouts, charts and tables of a guidebook section

A section is not "a title and some cards". Its key points are drawn by the layout that fits what the content **is**. There are 48; all take the same points, so narration, the bubble beside a point, search and `admin.html` work with every one.

See them all, drawn with sample data: `admin.html` → **Layout gallery**. Source: `assets/js/deck/layouts.js`, `charts.js`, `assets/css/layouts.css`.

## The rule

1. Read the section and say what its points are: amounts, the same questions answered for several things, steps, a hierarchy, a judgement, parts of a picture, or independent ideas.
2. Take the layout from the table below. Cards (`grid`) are the answer only for independent ideas of similar weight.
3. Give the layout the data it needs (next section). Split a sentence such as "Model: X. Cost: Y." into cells, in every language.
4. Name it in `deck/slides.json` (`"layout": "compare"`). A section with no name gets one picked from the shape of its data, and `deck-build` says so.
5. Run `deck-build --layouts`. `layout` lists sections whose data does not fit (a gap, fix it). `layoutAdvice` lists repeats and overuse (advice: act on it unless the content is truly parallel; it never blocks).

Variety comes from fit. Do not rotate layouts for looks, and do not hide points behind tabs, accordions or flips: every point is always in view.

## Content → layout

| The points are… | Layout |
|---|---|
| amounts to compare | `bars` (ranked) · `columns` (fixed order) · `areas` (very unequal) · `bars` + `"log": true` (orders of magnitude) |
| parts of one whole | `segments` (≤ 6) · `waffle` (1–4 percentages) · `stacked` (several wholes) |
| each against its own limit | `meters` |
| before and after per item | `dumbbell` · `diverging` (changes around zero) |
| a trend over time | `line` |
| two measures per item | `scatter` · a grid of amounts → `heatmap` |
| when things start and end | `gantt` |
| a few headline numbers | `stats` · with change or trend → `kpi` |
| the same questions for every item | `compare` (a table) |
| two sides per item (in → out, who does → who checks) | `pairs` |
| two options | `versus` · one thing changed → `beforeafter` |
| do / do not, ready / waiting | `dodont` |
| four cases on two axes | `matrix` · positions between two poles → `spectrum` |
| terms and meanings | `defs` |
| steps in order | `flow` (short) · `steps` (long text) · `roadmap` (phases) · `stairs` (levels) |
| dated events | `timeline` · a loop → `cycle` · stages that narrow → `funnel` |
| a stack | `layers` · few on top of many → `pyramid` · one inside another → `nested` |
| one centre and its parts | `hub` · a root and branches → `tree` · overlap → `venn` |
| parts of a screenshot or diagram | `annotated` · a picture beside its points → `split` |
| things to do | `checklist` · one statement → `callout` · a quotation → `quote` |
| independent ideas | `grid` · long text → `list` · rules → `numbered` · one main + support → `spotlight` · unequal weight → `bento` · a walk → `zigzag` · short labels → `icons` |

## Data a layout reads

`deck/slides.json` (structure, same for all languages):

| Where | Field | For |
|---|---|---|
| point | `icon`, `stat` | the mark or figure that leads the point |
| point | `v` | a number, a pair `[a, b]` or a list: what a chart plots |
| point | `tone` | `ok` `bad` `warn` `wait` (`dodont`, `timeline`, `kpi`) |
| point | `delta`, `dir`, `trend` | change and sparkline of a `kpi` tile |
| point | `at` | `[x%, y%]` or a region `[x%, y%, w%, h%]` on the picture (`annotated`) |
| point | `span: "side"` | runs beside all `layers` |
| slide | `chart` | `unit` `prefix` `decimals` `max` `min` `sort` `log` `hi` `whole` `pct` `xy` |
| slide | `hi` | the highlighted column of `compare` |
| slide | `blocks` | several layouts in one section: `[{ "layout": "numbered", "pts": [0, 1] }, { "layout": "areas", "pts": [2, 3, 4], "chart": {…} }]` |
| slide | `lab` | the id of a practice screen shown in the section |
| slide | `wide` | the section takes the whole width (narration above it) |

`deck/text.<lang>.json` (words): per point `h`, `t`, `tag` (date, phase), `c` (cells); per section `cols` (column or group headings), `axes` (`x`, `y`: two ends each), `center`, `chart` (`series`, `x`, `y`, `ticks`). Every language has the same shape as English; `deck-build` checks it.

## Charts and tables

- The job picks the form (table above). A single number is a `stats` tile, not a chart.
- One measure and one axis per chart. Two measures → two blocks.
- Bars start at zero. Amounts that differ by orders of magnitude use `areas` or `"log": true` (dots, never bars).
- No pie, donut, gauge or 3D. A whole → `segments` or `waffle`.
- Every value is readable without hovering: printed on the mark or in the table under the chart.
- Colour is built in: one hue per series in a fixed order, a blue ramp for amounts, status colours only for `tone`. Do not pass colours.
- Use `compare` when a reader looks values up; use a chart when the shape is the message. More than about 6 columns → the `rows` table widget (search and filter).
- Plot only numbers the source gives. Never invent points to fill a chart.

## Practice screens

`"lab": "<id>"` shows a simulated screen inside the section (steps beside or above it). Build the screen from `PF.sim.kit` (browser, app, phone and terminal frames, navigation, lists, tables, chat, forms, sheet, code): see `simulation-and-labs.md`.

## Checking

`index.html?qa` draws every layout and every section in every language; 0 findings is the gate. Then look at the page: a layout that fits the data can still be too tight for long text; shorten the text or take the neighbour in the table (`flow` → `steps`, `grid` → `list`).
