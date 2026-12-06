# Module: tour (advanced, optional; guidebook sites only)

Not part of the base site and not a separately invocable skill. Read this file **only after the user has said yes** (see SKILL.md → *Advanced modules*). It does **not** change the rule "a guidebook is not a slide player": the reader is never forced onto a timeline. The tour is a full-width dock at the bottom of the screen that they can start, pause, leave, or ignore.

## What it adds
- A **full-width dock** at the bottom: play / pause, a visible **volume slider** and mute, one **progress track** with one segment per chapter and a visible tick at every section (click or drag to jump; a click starts at that section, not at the chapter announcement), elapsed / total time, minimize. Clicking a section in the left menu moves the tour there and switches the voice to it; a language change rebuilds the timeline.
- **Click a narration paragraph** to continue from that cue (the tour jumps there, or starts there when idle). Steps without narration (a chapter title, a blank step) pause only as long as needed to read them, and a widget or table section without narration never waits for the learner (a practice screen always does).
- **Narration plays in order**: a recorded clip from `assets/audio/<lang>/<cueId>.*` when one exists, otherwise a silent timed read-along. The caption turns from grey to dark word by word (character by character in Chinese, Japanese, Korean) as the voice advances.
- **Sound follows the screen**: the card whose heading or code the cue names is outlined; a cue that names none outlines the whole visual on the section's first cue. Entering a chapter reads its title and lead.
- **One player**: “Listen to this chapter” and the dock control the same playhead. Starting the tour cancels standalone narration; switching controls must not restart or overlap the current clip.
- **Video follows reading order**: an opening video plays before the section cues. For a video with text above it, set `media[].afterCue` to the full ID of the last corresponding cue above it (e.g. `s06-c1`). The player waits for the video to end before starting the next cue.
- **It waits for the learner** at every quiz, widget and practice screen ("Your turn…"), reminds gently, and continues by itself when the learner finishes (or on **Continue** / **Skip**).
- **Voice packs only**: a Settings row lists a language only when it has a clip for **every** cue; everything else falls back to English. Recording is done outside the site (admin.html → Author tools: download subtitles, drop the audio back in).
- Interface text in the eight template languages; no learner-read text to translate, no `?qa` findings added.

## Ask first (one batch, state defaults)
| Decision | Default |
|---|---|
| Is the site a guidebook (`--deck` or `lesson.mjs`)? | Required: the module refuses a plain course site |
| Voice | Timed captions until the author supplies recordings via `admin.html` |
| Where the tour starts | The section on screen, else the first |

## Steps
1. With `lesson.mjs`: add `tour: on` to the front matter of `lesson.md`; every build installs it again (the build refreshes `index.html`). With a hand-built site: `node <skill-dir>/scripts/add-module.mjs tour <site-dir>` (`--dry` first if unsure; run `scaffold.mjs <dir> --update` first if it says the site predates the hooks).
2. Open `index.html` in a visible browser, press play, and watch two sections: the outline moves with the narration, the caption fills, a practice screen makes it wait.
3. Cue wording decides what is outlined. Name the point in the cue the way its heading is written ("The cache hit" → a point headed *Cache hit*) or put its code in backticks. Do not say "the table shows" over a layout that is not a table.
4. Switch between the chapter button and dock during a clip to check that pause and resume share position. If the guide includes video, check one opening video and one video with an introduction.
5. `verify.mjs <site-dir>`, then `index.html?qa`: findings 0.

## Rules
- Voice clips and subtitles are produced by the author; never generate voice for the author or upload text to an external service without being asked.
- The module has no stored state apart from the listener's volume, mute, speed and voice choice (one local key); it never touches `PF.store`.
- Respect reduced motion: no smooth scrolling, no movement, content unchanged.
