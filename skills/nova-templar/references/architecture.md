# Architecture — the pattern behind the site

Read this before changing the shell, the loader or the file layout. Everything here exists so the site can be **zipped, e-mailed and opened by double-click**.

## 1. Constraints and the reason for each

| Rule | Why |
|---|---|
| Plain `<script>` tags, no ES modules (`import`) | Browsers block module loading from `file://` (CORS). |
| Text lives in `.js` locale files calling `PF.addLocale(lang, ns, data)`, not `.json` | `fetch()` of a local file fails on `file://`. A `<script>` always works. |
| Other languages load by injecting `<script src="assets/locales/<lang>/<ns>.js">` | Keeps first load small; English is always present as the fallback. |
| One global `window.PF` | No bundler means no import graph; a single namespace keeps load order explicit. |
| No build step, no `npm install` | The maintainer edits a file and refreshes. Nothing to break, nothing to update. |
| Progress in `localStorage` only | No server, no accounts, no telemetry; private mode degrades to "this visit only". |
| Assets stored locally (WebP screenshots, SVG icons) | Offline use; no hot-linking; each image credited. |

## 2. File layout

```
index.html                    entry; the ONLY place that lists scripts, in dependency order
README.md                     how to open, edit, share (plain language)
docs/learning/<site>-plan.md  plan, decisions, change log (see plan-template.md)
assets/
  css/        base.css (theme + pages) · sim.css (the simulated window + guide column)
  js/
    content/  site.js (PF.SITE: id, title, version, langs, namespaces) · course.js (STRUCTURE only)
    core/     util.js · i18n.js · store.js · platform.js (router, pages, ?qa)
    sim/      engine.js · apps-*.js (the imitated system) · labs*.js (step definitions)
  locales/<lang>/  common.js · learn.js · sim.js · …   (WORDS only)
  img/        docs/ (screenshots) · icons/ · brand/
```

**Separation that must hold**
- `content/` says *what exists* (modules, lessons, which lab a lesson carries). No sentences.
- `locales/` says *what is read*. Keys mirror ids: `learn.<lessonId>.title`, `sim.labs.<labId>.steps.<stepId>.title`.
- `core/` and `sim/` say *how it behaves*. No learner-facing sentence is hard-coded; a label of the simulated product (a button the real product has) is the one exception and stays in the product's language, listed in `PF.SITE.keepEnglish`. The site's own controls (Hint, Do it for me) are not product labels and are translated.

## 3. Load order in `index.html`

`site.js` → `util.js` → `i18n.js` → English locale files → `store.js` → `course.js` → `engine.js` → `apps-*.js` → `labs*.js` → `platform.js` (starts on `DOMContentLoaded`). A file may only use what is loaded above it.

**Adding a locale namespace** (e.g. `m1` for a long module): add it to `PF.SITE.namespaces` **and** add its English `<script>` tag to `index.html`. Every other language gets the same file name under `assets/locales/<lang>/`. Forgetting the second half makes English silently miss keys; `?qa` shows `⟦key⟧`.

## 4. Routing

Hash routes, so no server rewrite is needed: `#/<lang>/home`, `#/<lang>/learn/<lessonId>`, `#/<lang>/labs`, `#/<lang>/lab/<labId>`. Adding a page = add a function to `pages` in `platform.js` and a link. Changing the language rewrites the hash and reloads the locale lazily.

Useful URL parameters: `?theme=dark`, `?lang=ja`, `?qa` / `?qa=<lang>`.

**Untranslated copies:** a non-English string identical to the English one (and containing 4+ letters) is reported by `?qa` as `identical to English (untranslated?)`. Intentional identical text goes in `PF.SITE.keepEnglish` (dotted keys, in `content/site.js`). Scaffolded sites start as copies, so expect these findings until each language is translated.

## 5. Extension points (add only when asked)

| Extra | How to add it without breaking the pattern |
|---|---|
| **Organisation settings** (links, teams, names that differ per company) | One `assets/js/content/org-config.js` defining `PF.orgDefaults`; text fields are a string or `{ en, 'zh-Hant', … }`; a settings page edits a **draft copy** in `localStorage` with Export / Import / Restore and "unsaved" detection. Writing back to the file uses the File System Access API (Edge/Chrome) and falls back to a download. |
| **System map / overview diagram** | A data file (e.g. `system-map.js`: boxes, columns, links) separate from the component that draws it; progress is **derived** from lessons and labs, never stored separately. |
| **Per-audience or per-unit requirements** | Tag content (`sectors`/`roles`) and filter the view by the learner's choice; do not build a second lookup table. |
| **Guides that embed a lab** | A guide has a `lab` field pointing at a lab id; the guide page mounts that lab above the text steps. Reuse labs, never fork them. |
| **Guidebook mode** (`scaffold --deck`) | `deck/slides.json` + `deck/text.<lang>.json` built by `scripts/deck-build.mjs` into `content/deck.js` and `locales/<lang>/deck.js`; rendered as chapter pages in the shared shell (top bar, left rail, search, settings), with optional voice (`core/narr.js`, `deck/io.js`, `deck/settings.js`), not a slide player. See `references/guidebook-and-narration.md`. |
| **Glossary / resources / search** | Data files plus one list page; search is a simple substring filter over lesson titles and glossary terms. |
| **Maintainer view** | A flag (`?edit` or a settings toggle) that reveals pending-content notes. Gate, do not delete, and never show it to learners by default. |

## 6. Size and performance targets

Code + styles + all language text under ~1 MB; screenshots WebP ≤ 300 KB each; zero required network requests (only optional outbound links, e.g. official docs or videos).

## 7. Versioning

SemVer in `PF.SITE.version`, mirrored in `index.html` `<title>` and `<meta name="version">`. Every release adds a row to the plan's change log. Content changes in a lab are a minor bump; a new language, a minor; a breaking change to `org-config` shape, a major.
