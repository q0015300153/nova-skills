# Guidebook mode and narration

Use when the source is a **document someone already has** (a `.pptx` talk, a handbook) and the goal is to teach it, not to replay it. The result is an **encyclopedia-style guidebook**: a patient senior colleague walking a newcomer through the material, with things to try.

It is **not a slide player**. No fixed slide frame, no "next slide", no autoplay timeline. The reader scrolls a chapter at their own pace; sound, if any, follows *them*.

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

`deck-import` reads slide order, text, tables, notes, links and media from the pptx; GIFs over 4 MB become mp4 if `ffmpeg` exists (`--ffmpeg <path>`); EMF is skipped. It is a **draft generator**: the import is never the deliverable.

## What the site looks like

Same shell as every nova-templar site, in the style of a documentation portal: top bar (title with `v<version>`, search with `/`, language, theme, settings, and — only when clips exist — voice and subtitle switches), a left rail (progress, chapters, the sections of the current chapter), a home page with hero, stats and chapter cards, chapter pages, and a Settings page. **Each section is two columns: the content (media, hands-on widget, key points, "Remember" note, sources) and, beside it like a margin note, the narration block** (one paragraph per cue, always visible, with or without voice; stacked above the content on narrow screens). There is no overview / details switch: key points always show in full. **No logo and no author line unless the user supplied them.**

## Authoring rules (what makes it a guide, not a player, and not a transcript)

1. **Chapters, not slides.** A `chapter` slide opens a chapter (kicker, title, lead only — no narration of its own); the slides after it are its sections. Source material that only makes sense in a live event (presenter name, date, recording notice, feedback QR, "thank you", an opening video that says "press play") is **dropped or rewritten**, not carried over.
2. **Every section gets 1–3 short explanations** (`cues[]`): plain, warm, specific — why it matters, what to notice, what to do. Not a reading of the slide. Keep each **≤ 260 characters**; it is both the paragraph and the subtitle.
3. **Key points** are cards (`points[]`, heading `h` + text `t`), **always shown in full** (no overview switch). Keep `h` a short label and put the explanation in `t`.
4. **Try it yourself** for anything a learner can do: `quiz`, `calc`, `timeline`, `loop`, `compose`, `spot`, `sort`, `decode`, `table` widgets (`w` in `slides.json`, text in `text.<lang>.json`). Use real numbers from the source; every answer is checkable.
5. **"Remember" note** (`note`) for the one caution or rule of thumb. **Sources** come from the pptx hyperlinks.
6. **Structure vs. words**: `slides.json` is language-neutral; `text.<lang>.json` holds all words. Point counts and **explanation counts must be equal in every language** (`deck-build` reports mismatches; English is the reference).
7. **Fictional or sourced data only.** Numbers come from the source document; do not invent figures.
8. **Read like a person wrote it.** Learner text never mentions how the site was made: no "this slide", "the talk", "the presenter", "placeholder", no process notes, no decision records, no translation status, and none of the source's live-event leftovers ("press play", "before you go", feedback QR, thank-you page). `deck-build` flags obvious phrases in **every** language (and `?qa` in English); still read the English once yourself, and the source language too when it is not English.
9. **A section lead never restates its first explanation.** Say it once: write a different one-line summary or leave the lead out. `deck-build` reports a lead whose wording overlaps the first explanation by 60% or more.

## Voice and subtitles (what the reader sees)

- **Subtitles** are the narration cues themselves, always readable in the narration block beside the content — voice or no voice. While a clip plays, the same text also shows at the bottom of the screen (subtitle switch). The block has a download button (the section's subtitles) and a **format picker (VTT / SRT / CSV)** in the chapter bar, used by every download.
- **Readers can edit the narration** (kept in their browser only): add a line, edit any line ("Edited by you", with restore), delete any line ("Show n hidden" brings them back). These are the reader's own layer; the site's text is changed only through `admin.html`.
- **Voice is optional per line.** A clip is `assets/audio/<lang>/<cueId>.mp3|m4a|ogg|wav`, or imported by the reader in Settings (kept in the browser, IndexedDB). Listen buttons, "Listen to this chapter", "Read aloud as I scroll", and the top-bar voice / subtitle switches appear **only for a language that has at least one clip**. With no clips the site is simply a well-written guide. `deck-build` writes `content/audio.js` (a page on disk cannot list a folder), so **run it after adding clips**.
- Browsers block audio before the first click; a "click to hear" button appears when that happens.
- Cue ids: `<sectionId>-c<n>` (built), `<sectionId>-a<n>` (added by the author in `admin.html`), `<sectionId>-u<n>` (added by a reader), `lab-<labId>-<stepId>`. An id is never renumbered, because audio files are named after it.

## Settings: import / export

Everything is client-side (works on `file://`), per current language:

- **Choose the lines** — every cue with a checkbox, grouped by chapter; **default = the lines that have no voice yet**; quick buttons: all / none / only without voice.
- **Subtitles** — export the selection as VTT, SRT, CSV or a script (`md`); import VTT / SRT / CSV (matched by cue id) to replace text for that language.
- **Voice** — import files named `<cueId>.<ext>`, a folder, or a zip; export the selected clips as a zip laid out as `assets/audio/<lang>/<cueId>.<ext>`.
- Every section also has a download button for its own subtitles, and every paragraph one for itself.

## The author's editor — admin.html

`index.html` is the release version for learners. **`admin.html`** (next to it, scaffolded for every guidebook site, and regenerated from `index.html`'s own template on `--update`) is **the same site**: the same top bar, rail, chapters, sections and styles, with editing added on top. Open it by double-click. The author reads the site as a learner would and edits in place. The editor's own text follows the site language (English, Traditional Chinese, Korean, Japanese, German; English for other languages; `?ui=ko` forces one).

| Where | What the author can do |
|---|---|
| Top bar | an **Editor** mark, the count of unsaved changes, and **Download update (.zip)** |
| Each section | edit buttons on the title, kicker (cover), lead, "Remember" note and each key point's heading and text (add a lead / note when missing); "restore built text" for a section that was changed |
| Narration block | every line shows its id; edit, move up / down, delete, add a line (new ids `<section>-a<n>`; existing ids never change, because clips are named after them); each line shows its voice (play, choose a file, remove) and accepts a dropped audio file; a button downloads the section's subtitles |
| Rail → **Author tools** | the drop zone and the report of the last upload, subtitle download for the whole language (VTT / SRT / CSV), choosers for subtitle and voice files, the save button |
| Not here | pictures, video, hands-on widgets, layout, new sections: those need the AI (`deck/slides.json` + `deck-build`) |

**Drag and drop.** Anything can be dropped anywhere on the page: subtitle files (`.vtt` `.srt` `.csv`), voice files made from them with the author's own tools (`.mp3` `.m4a` `.ogg` `.wav` `.webm` `.aac`), a `.zip` of them, or whole folders. **Different languages can be dropped together**: the language comes from the name or the folder (`ja.vtt`, `s04-c1.ja.mp3`, `ja/s04-c1.mp3`, `s04-c1.zh-Hant.mp3`); a file without a language uses the language selected in the top bar. A voice file belongs to the line whose id is in its name (`s04-c1`); a file dropped on a single line belongs to that line whatever it is called. Nothing is recorded in the page. A report lists what was applied and what was not recognised.

**Saving.** The page cannot write into a folder opened from disk, so **Download update (.zip)** gives the changed files: `assets/js/content/overrides.js` (`PF.OVERRIDES`: `text` per language and key, `cues` per language and section), `assets/js/content/audio.js` and `assets/audio/<lang>/<cueId>.<ext>`. Unzip it over the site folder (keep the folders, overwrite) and open `index.html`. The zip also lists old clips that can be deleted.

**Layers**, lowest to highest: built text (`deck-build`) < the author's changes (`overrides.js`) < a reader's own edits (their browser; `admin.html` does not show them). A rebuild never deletes `overrides.js` and reports it as `authorChanges` in its JSON; `export-narration` writes the dubbing files from the author's text. The author's change wins over rebuilt text, so to take new built wording, restore that section in `admin.html` and download the update.

## Readers add their own explanation (and the next skill run finishes it)

On any section a reader can add a paragraph (stored in the browser, written in the current language). Settings → "Your added explanations" exports `additions-<id>.json`. The maintainer drops it into `<site>/deck/inbox/`, then:

1. `deck-build.mjs` folds it into `deck/additions.json` (stable id `<section>-u<n>`; the inbox file moves to `inbox/done/`) and writes `deck/translate-todo.md` + `.json` listing, per addition, the source text and the **languages still missing**. Status is `gaps`.
2. **The agent translates** every missing language into the same `text` map in `deck/additions.json` (≤ 260 chars, same meaning), keeping the id.
3. `deck-build.mjs` again (status `ok`: the paragraph now appears as an ordinary paragraph in all languages) → `export-narration.mjs` (subtitle and dubbing files include it) → `?qa`.

## Maintenance sequence (what "run the skill again" means)

1. `scaffold.mjs <dir> --update` — refreshes template code only. Any template file it changes is first copied to `<dir>/.templar-backup/<timestamp>/`; `index.html` is never regenerated, only missing script tags are inserted (anything it cannot place is listed as `indexNeedsManualTags`).
2. `deck-build.mjs <dir>` — folds in `deck/inbox/*.json`, rescans `assets/audio/`, writes `translate-todo.*` and any `wording` warnings.
3. Translate every item of `deck/translate-todo.md` into `deck/additions.json`; fix every `wording` warning.
4. `deck-build.mjs` until status is `ok`, then `export-narration.mjs`, then `?qa`.
New clips: put them in `assets/audio/<lang>/<cueId>.<ext>`, then run step 2 (or `export-narration.mjs`, which also rewrites `content/audio.js`; it is the one that works for a site without a deck).

## Dubbing hand-off (`export-narration.mjs`)

Writes `narration/<lang>/{script.md, subtitles.vtt, subtitles.srt, cues.csv}`, `narration/dubbing-manifest.json` and `README.txt`. Give the folder to a person or another AI; they deliver one clip per cue named as in `cues.csv`; the author drops the clips onto `admin.html` and unpacks the update zip, or the maintainer copies them into `assets/audio/<lang>/` and runs `deck-build` (readers can also import clips for themselves in Settings). If clips exist, durations are measured with `ffprobe`; otherwise estimated. Re-run after any text change; a changed line needs a re-recorded clip.

## Languages

Per language: `deck/text.<lang>.json` translated **from English**, same keys. Product names, tool names and acronyms (for example API, SDK or a product name) stay in English; list identical-by-design strings in `slides.json` → `keepEnglish` (dotted path without the `deck.` prefix, e.g. `s46.points.0.h`). Everything else identical to English is a `?qa` finding. Check CJK line breaking and German length visually. AI translations still need a native reader before release.

## Done means

`deck-build` status `ok` (no `wording`, no pending translations) for every language · `?qa` 0 findings in every language · a chapter read in a real browser per language, plus the Settings page · one test clip proved **both ways** (dropped in `assets/audio/<lang>/` + `deck-build`, and imported in Settings → listen button and subtitle appear with a real click → export → removed again) · `narration/` exported · no drafts, decision notes or process files left in the delivered folder.
