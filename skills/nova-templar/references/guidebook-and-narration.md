# Guidebook mode and narration

Use when the source is a **document someone already has** (a `.pptx` talk, a handbook) and the goal is to teach it, not to replay it. The result is an **encyclopedia-style guidebook**: a patient senior colleague walking a newcomer through the material, with things to try.

It is **not a slide player**. No fixed slide frame, no "next slide", no autoplay timeline. The reader scrolls a chapter at their own pace; sound, if any, follows *them*. An optional **guided tour** (module `tour`, `tour: on` in lesson.md) lets a reader press play and be walked through the chapters; it is a dock they can ignore, it waits at every practice, and it does not change the rule.

## Pipeline

```
node scripts/scaffold.mjs <dir> --title "<Name>" --id <id> --langs en,zh-Hant,ko,ja,de --deck [--author "<Name>"] [--logo <file>]
node scripts/deck-import.mjs <file.pptx> <dir> --lang <source-lang>     # zero-dependency
   → deck/source.json, deck/_import/slides.draft.json, deck/_import/text.<lang>.draft.json, assets/media/*
(author)  deck/slides.json  +  deck/text.<lang>.json                     # the real work
node scripts/deck-build.mjs <dir>        # → content/deck.js, content/audio.js, locales/<lang>/*.js, deck/translate-todo.*
node scripts/export-narration.mjs <dir>  # → narration/ (script, subtitles, cues.csv, dubbing-manifest.json)
open index.html?qa                       # must report 0 findings
node scripts/scaffold.mjs <dir> --update # later: refresh template code only; then deck-build again
```

**Short path**: `node scripts/lesson.mjs <folder>` does all of the above from one Markdown file (`lesson.md`, plus `lesson.<lang>.md` per language): it creates the site in `<folder>/site/`, writes `deck/slides.json`, `deck/text.<lang>.json` and the practice screens, chooses each layout from what was written, runs `deck-build`, and prints what to fix with line numbers (`references/lesson-format.md`). Take it for a new guidebook written from notes or an outline, and whenever the full pipeline is more than the task or the model at hand can carry. The files it writes are the same ones as below, so a site made this way can later be taken over by hand: remove `"from": "lesson.md"` from `deck/slides.json` and the script no longer writes to it.

`deck-import` reads slide order, text, tables, notes, links and media from the pptx; GIFs over 4 MB become mp4 if `ffmpeg` exists (`--ffmpeg <path>`); EMF is skipped. It is a **draft generator**: the import is never the deliverable.

## What the site looks like

Same shell as every nova-templar site, in the style of a documentation portal: top bar (title with `v<version>`, search with `/`, language, theme, settings, and — only when clips exist — voice and subtitle switches), a left rail (progress, chapters, the sections of the current chapter), a home page with hero, stats and chapter cards, chapter pages, and a Settings page. **Each section is two columns: the content (media, hands-on widget or practice screen, key points in the layout that fits them, "Remember" note, sources) and, beside it like a margin note, the narration block** (one paragraph per cue, always visible, with or without voice; above the content, in columns, when the section is narrower than about 900px or holds a table or a practice screen). There is no overview / details switch: key points always show in full. **No logo and no author line unless the user supplied them.**

## Authoring rules (what makes it a guide, not a player, and not a transcript)

1. **Chapters, not slides.** A `chapter` slide opens a chapter (kicker, title, lead only — no narration of its own); the slides after it are its sections. Source material that only makes sense in a live event (presenter name, date, recording notice, feedback QR, "thank you", an opening video that says "press play") is **dropped or rewritten**, not carried over.
2. **Every section gets 1–3 short explanations** (`cues[]`): plain, warm, specific — why it matters, what to notice, what to do. Not a reading of the slide. Keep each **≤ 260 characters**; it is both the paragraph and the subtitle.
3. **Key points** (`points[]`, heading `h` + text `t`) are **always shown in full** (no overview switch) and **drawn by the layout that fits what they are**: a chart for amounts, a table for the same questions about several things, a stepper for steps, a diagram for structure, pins on a screenshot, cards only for independent ideas. Choose per section from `references/layouts.md` (48 layouts), name it in `"layout"`, and give it the data it reads (`v`, `c` + `cols`, `tag`, `tone`, `at`, `center`…). A page of look-alike card grids is a defect: `deck-build` reports `layout` (data does not fit: fix) and `layoutAdvice` (repeats, overuse: advice). Keep `h` a short label and put the explanation in `t`.
4. **Try it yourself** for anything a learner can do: `quiz`, `calc`, `timeline`, `loop`, `compose`, `spot`, `sort`, `decode`, `table` widgets (`w` in `slides.json`, text in `text.<lang>.json`). Use real numbers from the source; every answer is checkable.
5. **"Remember" note** (`note`) for the one caution or rule of thumb. **Sources** come from the pptx hyperlinks.
6. **Structure vs. words**: `slides.json` is language-neutral; `text.<lang>.json` holds all words. Point counts and **explanation counts must be equal in every language** (`deck-build` reports mismatches; English is the reference).
7. **Fictional or sourced data only.** Numbers come from the source document; do not invent figures.
8. **Read like a person wrote it.** Learner text never mentions how the site was made: no "this slide", "the talk", "the presenter", "placeholder", no process notes, no decision records, no translation status, and none of the source's live-event leftovers ("press play", "before you go", feedback QR, thank-you page). `deck-build` flags obvious phrases in **every** language (and `?qa` in English); still read the English once yourself, and the source language too when it is not English.
9. **A section lead never restates its first explanation.** Say it once: write a different one-line summary or leave the lead out. `deck-build` reports a lead whose wording overlaps the first explanation by 60% or more.

## Voice and subtitles (what the reader sees)

- **Subtitles** are the narration cues themselves, always readable in the narration block beside the content — voice or no voice. While a clip plays, the same text also shows at the bottom of the screen (subtitle switch).
- **index.html is for learning, so it has no maintenance.** No download, export, format picker, edit, delete or add on the reader's page; the site's text is changed only through `admin.html`.
- **Narration also appears beside what it explains** (a bubble, in addition to the margin block): click or press Enter on a key-point card and its cue opens right under that card; in a hands-on widget each use of a control opens the next cue beside that control; while a clip plays the bubble follows the card being spoken about. Esc, ✕ or a click elsewhere closes it. A section with no cue shows none.
- **Voice is optional per line.** A clip is `assets/audio/<lang>/<cueId>.mp3|m4a|ogg|wav`, named exactly like its subtitle file (`<cueId>`), so the pair matches by name and plays by default with no setting, added by the author in `admin.html` or copied into the folder. Listen buttons, "Listen to this chapter", "Read aloud as I scroll", and the top-bar voice / subtitle switches appear **only for a language that has at least one clip**. With no clips the site is simply a well-written guide. `deck-build` writes `content/audio.js` (a page on disk cannot list a folder), so **run it after copying clips in by hand** (`admin.html` writes `audio.js` itself).
- With the optional tour module, the chapter listen button delegates to the dock rather than starting a separate narration session. Follow the [tour module’s instructions](../modules/tour/MODULE.md) for video order and shared playback.
- Browsers block audio before the first click; a "click to hear" button appears when that happens.
- Cue ids: `<sectionId>-c<n>` (built), `<sectionId>-a<n>` (added by the author in `admin.html`), `lab-<labId>-<stepId>`. An id is never renumbered, because audio files are named after it.

## Settings: general only

Settings hold what **every reader** may set, nothing an author needs:

- **Display** — language, theme.
- **Voice and subtitles** — the two switches; the card appears only for a language that has clips.
- **Your data** — reset progress, plus a row for clips an earlier version left in this browser, shown only when it exists.

Subtitle and voice **files** are the author's work and live in `admin.html` → Author tools. Do not put import / export, file pickers or build tools in Settings.

## The author's editor — admin.html

`index.html` is the release version for learners. **`admin.html`** (next to it, scaffolded for every guidebook site, and regenerated from `index.html`'s own template on `--update`) is **the same site**: the same top bar, rail, chapters, sections and styles, with editing added on top. Open it by double-click. The author reads the site as a learner would and edits in place. The editor's own text follows the site language (English, Traditional Chinese, Korean, Japanese, German; English for other languages; `?ui=ko` forces one).

| Where | What the author can do |
|---|---|
| Top bar | an **Editor** mark, the save state (not connected · n unsaved · saving · saved in the site folder) and one button: **Save** (with author mode it is already connected; without, **Connect the site folder** first) |
| Each section | edit buttons on the title, kicker (cover), lead, "Remember" note and each key point's heading and text (add a lead / note when missing); "restore built text" for a section that was changed |
| Narration block | every line shows its id; edit, move up / down, delete, add a line (new ids `<section>-a<n>`; existing ids never change, because clips are named after them); each line shows its voice (play, choose a file, remove) and accepts a dropped audio file; a button downloads the section's subtitles |
| Rail → **Author tools** | **Site folder** (connect, save, change folder, the zip fallback) · the drop zone and the report of the last upload · **Subtitles** (download as one zip, **one file per narrated line for every language**, `<lang>/<lineId>.<vtt|srt|csv|md>`, all lines or only those without voice; choose files to upload) · **Voice** (choose files, a zip or a folder) · **Hand over to readers** |
| Not here | pictures, video, hands-on widgets, practice screens, the choice of layout, chart numbers, new sections: those need the AI (`deck/slides.json` + `deck-build`). The pen edits every word a layout draws (heading, text, label, table cells); **Layout gallery** in the rail shows all layouts with sample data |

**Drag and drop.** Anything can be dropped anywhere on the page: subtitle files (`.vtt` `.srt` `.csv`), voice files made from them with the author's own tools (`.mp3` `.m4a` `.ogg` `.wav` `.webm` `.aac`), a `.zip` of them, or whole folders. **Different languages can be dropped together**: the language comes from the name or the folder (`ja.vtt`, `s04-c1.ja.mp3`, `ja/s04-c1.mp3`, `s04-c1.zh-Hant.mp3`); a file without a language uses the language selected in the top bar. A voice file belongs to the line whose id is in its name (`s04-c1`); a file dropped on a single line belongs to that line whatever it is called. Nothing is recorded in the page. A report lists what was applied and what was not recognised.

**Author mode (the default way to edit): double-click `author.cmd`** (Windows: runs the built-in PowerShell, nothing to install; Mac / Linux: `node author.mjs`, Node 18+). It serves the site folder on `127.0.0.1` (writes only under `assets/js/content/` and `assets/audio/`, same-origin only) and opens `admin.html` from it. The page finds the server by itself, so **there is no folder to pick**: every change is saved into the folder the page came from, and `index.html` reads the same files. Without the server (plain `admin.html` on `file://`), fall back to the next paragraph.

**Saving writes into the site folder**, so `index.html` (same folder) shows the change on its next load — never tell the author to download and unzip something when the browser can write. A page may only write to a folder its user picked (File System Access API: Chrome, Edge; it works on `file://`), so the author clicks **Connect the site folder** once and picks the folder that holds `index.html` (the editor checks it is this site: `index.html` + `site.js` with the site id). The browser keeps the choice (IndexedDB); a later visit needs one click to allow it again, or none. From then on **every change is saved by itself** about half a second later: `assets/js/content/overrides.js` (`PF.OVERRIDES`: `text` per language and key, `cues` per language and section), `assets/js/content/audio.js`, new clips as `assets/audio/<lang>/<cueId>.<ext>`; removed or replaced clips are deleted. **Fallback** (Firefox, Safari, or to send changes to someone): **Download update (.zip)** gives the same files to unpack over the site folder.

**Handing over.** Delete `admin.html` and the `author.*` files and share the folder; readers open `index.html`. Nothing else has to be removed (the maintainer may also drop `deck/`, `narration/` and `.templar-backup/`, which readers never load).

**Layers**, lowest to highest: built text (`deck-build`) < the author's changes (`overrides.js`). A rebuild never deletes `overrides.js` and reports it as `authorChanges` in its JSON; `export-narration` writes the dubbing files from the author's text. The author's change wins over rebuilt text, so to take new built wording, restore that section in `admin.html`.

## Contributions from readers

Readers cannot add or edit anything on `index.html`. A suggestion reaches the author outside the site; the author adds it in `admin.html` (`<section>-a<n>`). `deck-build` still folds a legacy `deck/inbox/*.json` into `deck/additions.json` and lists the languages still to translate (`translate-todo.*`, status `gaps`).

## Maintenance sequence (what "run the skill again" means)

1. `scaffold.mjs <dir> --update` — refreshes template code only. Any template file it changes is first copied to `<dir>/.templar-backup/<timestamp>/`; `index.html` is never regenerated, only missing script tags are inserted (anything it cannot place is listed as `indexNeedsManualTags`).
2. `deck-build.mjs <dir>` — folds in `deck/inbox/*.json`, rescans `assets/audio/`, writes `translate-todo.*` and any `wording` warnings.
3. Translate every item of `deck/translate-todo.md` into `deck/additions.json`; fix every `wording` warning.
4. `deck-build.mjs` until status is `ok`, then `export-narration.mjs`, then `?qa`.
New clips: put them in `assets/audio/<lang>/<cueId>.<ext>`, then run step 2 (or `export-narration.mjs`, which also rewrites `content/audio.js`; it is the one that works for a site without a deck).

## Dubbing hand-off (`export-narration.mjs`)

Writes `narration/<lang>/{script.md, subtitles.vtt, subtitles.srt, cues.csv}`, `narration/dubbing-manifest.json` and `README.txt`. Give the folder to a person or another AI; they deliver one clip per cue named as in `cues.csv`; the author drops the clips onto `admin.html` (saved into the folder), or the maintainer copies them into `assets/audio/<lang>/` and runs `deck-build`. If clips exist, durations are measured with `ffprobe`; otherwise estimated. Re-run after any text change; a changed line needs a re-recorded clip.

## Languages

Per language: `deck/text.<lang>.json` translated **from English**, same keys. Product names, tool names and acronyms (for example API, SDK or a product name) stay in English; list identical-by-design strings in `slides.json` → `keepEnglish` (dotted path without the `deck.` prefix, e.g. `s46.points.0.h`). Everything else identical to English is a `?qa` finding. Check CJK line breaking and German length visually. AI translations still need a native reader before release.

## Done means

`deck-build` status `ok` (no `wording`, no pending translations) for every language · `?qa` 0 findings in every language · a chapter read in a real browser per language, plus the Settings page · one test clip proved **both ways** (copied into `assets/audio/<lang>/` + `deck-build`, and dropped on `admin.html` with the folder connected → the file is in the folder and `index.html` plays it after a reload → removed again) · Settings shows only Display, Voice and subtitles, Your data · `narration/` exported · no drafts, decision notes or process files left in the delivered folder.
