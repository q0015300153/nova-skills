# Module: achievements (advanced, optional)

Not part of the base site and not a separately invocable skill. Read this file **only after the user has said yes** to it (see SKILL.md → *Advanced modules*).

## What it adds
- A **Achievements** page (`#/<lang>/badges`) and rail link, game style: **one achievement per chapter** (guidebook) or **lesson module** (course), made automatically from the course with the chapter title (nothing to write or translate), plus **general** ones (getting started, first practice, 25 / 50 / 75 / 100 %, every chapter, every practice, two languages, a hidden collector badge). Locked / unlocked state, progress bars, XP, hidden badges.
- **Rarity:** "x% of learners have this" on each badge, the rarest one you hold, and a rare highlight (< 10 %). The numbers come from outside (a single browser cannot know them): the parent system sends them with the host command `setAchievementStats`, or the maintainer pastes `PF.ACH_STATS` into `content/achievements.js`. Without numbers nothing is shown.
- Unlock **toasts** (several at once collapse into one), computed from the learner's own progress; stored only in this browser.
- An optional printable **certificate** (name typed by the learner, kept in the browser) once every unit is complete.
- Host interface additions (only when installed): `xp` and `achievements[]` in Progress, `achievements{}` in State, the event `achievement.unlocked` — see `references/host-integration.md`.
- `?qa` checks: rule can never be met here · duplicate id · missing name or description in any language.

## Ask first (one batch, state defaults)
| Decision | Default |
|---|---|
| Which achievements? | Twelve general ones ship (see above) and chapter / module ones are automatic. Add course-specific ones only where they mean something: an important lab (`lab {ref}`), a key section (`section {ref}`), a milestone count |
| XP values | 10–50 per badge, higher for harder ones; XP is a plain sum, not a level system |
| Certificate | Shown only after everything is complete; no logo, no author unless the site already has them |
| Hidden badges | None |

## Steps
1. `node <skill-dir>/scripts/add-module.mjs achievements <site-dir>` (use `--dry` first if unsure). It copies the files, adds the tags to `index.html`, adds `'ach'` to `PF.SITE.namespaces`, installs only the languages the site has and starts any extra language from the English text. Run `scaffold.mjs <dir> --update` first if it says the site predates the hooks.
2. Edit `assets/js/content/achievements.js` only to add, remove or re-weight general badges (chapter / module ones need no entry). Rule kinds: `lesson|lab|section {ref}` · `module|chapter {ref}` · `count {of: lessons|labs|sections|units, n}` · `percent {n}` · `all` · `langs {n}`.
3. For every id add `name` and `desc` to `assets/locales/<lang>/ach.js` in **every** site language (English first). Names are short and factual ("Halfway there"); the description says what to do, not how the site works. No pressure wording, no comparisons with other people.
4. `verify.mjs <site-dir>`, then open `index.html?qa` in a visible browser: findings 0 in every language.
5. Prove it by hand: finish something and see the toast and the badge; reload and see it kept; use *Reset my progress* and see it cleared; print the certificate preview once everything is done.

## Rules
- **Local only.** No server, no accounts, no leaderboard. A parent system may read badges through the host interface; it decides what they mean.
- **Idempotent.** XP is computed from the unlocked set; merging keeps the earlier time and never removes a badge.
- **Do not edit the module's engine for one site's needs.** Rules and words are the customisation points; the engine is replaced by re-running `add-module.mjs` (the old file is backed up to `.templar-backup/`).
- Not included (offer separately if asked): levels and prerequisites, spaced review, per-lab scores and hint tracking.
