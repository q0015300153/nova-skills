---
name: nova-templar
description: |
  nova-templar (Novice Onboarding Visual Assistant)
  When to use: When something must be TAUGHT or PRESENTED through a website a person can click through — an interactive learning platform, an onboarding/training site, a guided product tour, a presentation site, or a document/slide deck (.pptx) turned into a multi-language guidebook with narration and subtitles — especially to teach a real system with hands-on practice, shared as a folder with no server and no install.
  What it does: The Templar. Builds a dependency-free, offline (double-click `index.html`) teaching site with multi-language text and simulated practice screens that follow the REAL system, keeps every datum fictional, and proves the site with its own `?qa` self-test.
---

# NOVA-TEMPLAR — Novice Onboarding Visual Assistant

## Purpose

People learn a system by *doing* it, not by reading about it. The Templar turns "we need to teach X" into a **self-contained folder** anyone opens by double-clicking `index.html`: lessons to read, and — the part that makes it stick — **practice screens that imitate the real application**, with a guide that highlights the next click, can show how, and can do the step for the learner.

It is **not tied to any product or domain**: the same pattern teaches an ERP, an internal tool, a cloud console, a hardware workflow, a company process or a SaaS product, and the same shell can be driven as a presentation or as a guidebook made from an existing document. The content and the simulated app change; the engine, the structure and the quality gate do not.

**Standalone skill**: needs no other `nova-*` skill. Skills named in `[NEXT]` are advisory pointers only; a browser-automation or video-reading tool may be used for observation when one is available.

Supporting files (in this skill's folder; read a reference only when its topic comes up):

| File | Use |
|---|---|
| `scripts/scaffold.mjs` | create a site from `templates/starter/` (never overwrites; `--deck` adds guidebook mode; `--update` refreshes template code in an existing site without touching its content). A logo and an author line appear **only** if given (`--logo`, `--author`) |
| `scripts/verify.mjs` | syntax-check every script (safe default); `--run-browser` also runs `?qa` headless — only with the user's explicit OK |
| `scripts/deck-import.mjs` · `deck-build.mjs` · `export-narration.mjs` | guidebook mode: import a `.pptx` into draft structure and text · build site data and locales · export narration scripts and subtitles for dubbing |
| `scripts/add-module.mjs` | install an advanced module from `modules/` |
| `references/architecture.md` | file layout, the `file://` constraints and why each rule exists, extension points |
| `references/simulation-and-labs.md` | modelling the real system, writing labs, the step contract (`done` / `target` / `auto` / `ask`) |
| `references/content-and-translation.md` | learner-text rules, terminology policy, translation workflow, confidentiality |
| `references/guidebook-and-narration.md` | guidebook (encyclopedia, **not a slide player**) authoring rules, narration/voice/subtitles, the author's editor `admin.html`, dubbing hand-off, maintenance sequence |
| `references/host-integration.md` + `host-contract.d.ts` | the interface a parent system uses to embed the site (`PF.host`, postMessage). The Templar defines the interface only; it never builds the parent |
| `references/plan-template.md` | the plan/decision record written to `docs/learning/<site>-plan.md` |

---

## STEP 0 — Read Before You Build (mandatory, every session)

A teaching site grows over many sessions. Re-establish what is true *now*:

| Establish | Where to read it |
|---|---|
| Does a site exist here? Name, version, languages | `index.html`, `assets/js/content/site.js` (`PF.SITE`), `package.json` |
| The plan of record: audience, decisions, open items, change log | `docs/learning/<site>-plan.md` (or the project's existing plan/README) — **a recorded decision is a constraint, not something to re-ask** |
| Current structure | `assets/js/content/course.js` (modules, lessons, lab links); labs registered in `assets/js/sim/labs*.js` |
| Current health | `node <skill-dir>/scripts/verify.mjs <site-dir>` — report the findings count, never "looks fine" |
| Pending guidebook maintenance | `deck/inbox/*.json`, a non-empty `deck/translate-todo.json`, new clips in `assets/audio/<lang>/`, a template newer than the site's code. If any exists, **that is the task**: run the maintenance sequence in `references/guidebook-and-narration.md` without being asked again |
| Access to the real system | whether the user has said the real app may be opened **read-only** |
| Tooling | Node 18+ for the scripts; a Chrome/Edge/Chromium for `?qa` |

Rules:
- An absent site is a signal: a new build, starting at Tier 0.
- Never ask what the repository already answers (languages in `PF.SITE`, version in `index.html`, decisions in the plan).
- What you built earlier in the conversation is not evidence of the current state; people edit files outside the session. Re-read.

---

## Source of truth — the simulation follows the REAL system

Deviating from the real system is the most expensive defect: learners practise the wrong thing with full confidence.

1. **Look at the real application first** — screens, tabs, buttons, dialogs, field names, empty states, the order of the flow. With the user's authorization and a browser available, open it **read-only**: view pages, tabs and dialogs; **never submit, create, approve, delete or send anything**, and close dialogs afterwards. Without access, ask for screenshots, a recording, or the vendor's public documentation — and say which of those the simulation is based on.
2. **Copy structure and wording; invent only the data.** Same tabs, button text, dialog fields and flow. Names of people, numbers, dates, IDs and amounts are always fictional; never copy a real person, record, cost, internal identifier or internal URL into the site.
3. **Labels of the simulated product stay in the product's own language** (the words on the real screen, e.g. **New item**); the explanations around them are translated. The teaching site's **own controls and text are not product labels**: its buttons (Hint, Do it for me, Restart), progress text and site title are translated like any learner text. Decide per key, in the plan, which of the two a string is.
4. **Anything that is not real UI is visibly marked** as a teaching note (`.fx-note`), so the learner can tell the product from the teacher.
5. **A control the simulation does not implement** is shown as on the real screen but `off` (dimmed, with a gentle "not part of this practice" message) — never silently removed, never faked.

## Learner text — write like a person

Everything a learner reads (lessons, step titles, hints, notes, quiz feedback, in every language) is **friendly, plain and useful**.

- **Never expose the team's working process**: no "to be confirmed", "TBD", "placeholder", "will be added once confirmed", "the real screen may differ", "replace with a screenshot".
- **When something is unknown, tell the learner what to do** ("ask the support team", "your administrator can enable this"), not "unconfirmed".
- Open a lesson with what the learner will be able to **do**, in one sentence. Short paragraphs, concrete verbs.
- Name real buttons and tabs exactly as they appear: **New item**, the **Settings** tab.
- Maintainer-only text is allowed only in a view the learner never sees, and is gated, not deleted.

Details and the translation workflow: `references/content-and-translation.md`.

---

## Build order (one tier per turn unless the user says "all at once")

State the tier you are in. After each tier, run `verify.mjs`.

| Tier | What | Output |
|---|---|---|
| **0 Plan** | Intake (below) → the plan: audience, goals and non-goals, language policy, the real system and how it will be observed, confidentiality, module outline, decisions with IDs | `docs/learning/<site>-plan.md` from `references/plan-template.md` |
| **1 Scaffold** | `node <skill-dir>/scripts/scaffold.mjs <dir> --title "<Name>" --langs en,<others>` | a runnable site that opens by double-click |
| **2 Structure** | Modules and lessons in `assets/js/content/course.js`; which lessons carry a lab | course map, no text yet |
| **3 Observe** | Read the real system (*Source of truth*); note the screens, the flows to teach and the states each passes through | notes in the plan; screenshots only if licensed and de-identified |
| **4 Simulate** | Model the real app in `assets/js/sim/apps-*.js` (state, screens, dialogs) | screens that mirror the real ones |
| **5 Labs** | Labs in `assets/js/sim/labs*.js` as state-reaching steps with `target` and `auto` | practice that can be completed, hinted and auto-played |
| **6 Text** | English first (`assets/locales/en/*.js`), then each language | all strings; no `⟦key⟧` |
| **7 Extras** *(only if asked)* | Organisation settings editor, system map, glossary, certificates; a guidebook from a document (`scaffold --deck`, then `references/guidebook-and-narration.md`) | `references/architecture.md` → *Extension points* |
| **8 Prove** | `verify.mjs` passes; `?qa` in a visible browser reports findings 0; then look at it (1366×768 and a wide size; two labs played by hand as a learner) | the QA result in the plan's change log |
| **9 Hand over** | Update the plan (version, change log, open items); README with *how to open / edit / share*; bump `PF.SITE.version` | a folder that can be zipped and shared; then offer the advanced modules in one line |

**Advanced modules** are not part of the base build. They live in `modules/<name>/` (no `SKILL.md`, so they are never listed or called as skills), install with `node <skill-dir>/scripts/add-module.mjs <module> <site-dir>` and plug in through `PF.ext`. At Tier 9, once the base is verified and handed over, offer them in one line; **read a module's `MODULE.md` only if the user says yes**.

| Module | Offer when |
|---|---|
| `achievements` | the site has several lessons, labs or chapters and milestones would help, or a parent system wants badges / XP / a certificate |

### Intake — ask only what has no safe default

Read the repo first. Then ask, in one batch, only the blockers; state every other answer as a named assumption the user can override in one line.

| Decision | Default if the user does not say |
|---|---|
| Who is the audience and what do they already know? | Non-technical beginners; plain words, no jargon without a gloss |
| What must they be able to DO afterwards? | (blocking — no default) |
| Which real system is taught, and may it be observed read-only? | (blocking — no default; fall back to docs / screenshots / a recording) |
| Languages | English only; each extra language is a full copy of every string — state the cost |
| Delivery | Offline folder, double-click `index.html`; no server, no network |
| Confidential content? (internal names, real screenshots) | Treat as confidential: fictional data, nothing sent to external services |
| Teaching style | Lessons + practice labs. If the source is an existing document or talk, a **guidebook**: mentor-voiced chapters with things to try, never a slide player |
| Narration (guidebook) | Shown beside the content on every page and doubling as subtitles; voice clips optional per line; readers can add / edit / hide lines; the author edits text, narration, subtitles and voice in `admin.html` |
| Logo / author | None unless the user names them |

---

## Technical rules (the pattern; reasons in `references/architecture.md`)

- **No build step, no server, no install.** Plain HTML/CSS/JavaScript. Edit a file, refresh.
- **`file://` rules**: classic `<script>` tags only (no ES modules); text lives in `.js` locale files calling `PF.addLocale(...)`, never `.json` (`fetch` fails on `file://`); other languages load lazily by injecting a `<script>`. Assume no network.
- **One global namespace** (`window.PF`) and a strict separation: **structure** in `content/`, **words** in `locales/`, **behaviour** in `core/` and `sim/`. No sentence a learner reads is hard-coded in code.
- **English is the source and the fallback.** A missing key renders `⟦key⟧` so it cannot hide. Translate from English, never between two other languages.
- **State is the truth, not clicks.** A lab step is complete when the simulated workspace *reaches* the state (`done(ws)`), so learners may explore freely. Every action step also has `target(ws)` (what to highlight *now*) and `auto(ws)` (reach the state directly) — `auto` powers "Do it for me" and the QA self-test.
- **Progress is local** (`localStorage`), per browser. No accounts, no back end, no telemetry.
- **Accessibility and motion**: respect `prefers-reduced-motion`; keyboard-reachable controls; language-specific line breaking (`word-break: keep-all` for Korean, `line-break: strict` for Japanese); a light and a dark theme.
- **Third-party assets**: official screenshots and logos only with the source credited and the licence checked; stored locally, each image small (WebP). Never hot-link.

## Quality gate — `?qa` is part of the product

`index.html?qa` (or `?qa=<lang>`) renders **every page in every language** and reports missing keys, untranslated `⟦key⟧` markers, text overflow, missing images, and **plays every lab to the end** through the automatic step (so a step whose highlight does not exist on screen is caught). Findings > 0 is not done.

- **Untranslated copies are findings.** `scaffold.mjs` starts every language as a copy of the English text, so `?qa` reports each non-English string still identical to English. Fix each by translating it. Only two kinds of string may be listed in `PF.SITE.keepEnglish` (`assets/js/content/site.js`): a **product or brand name**, and a **label of the simulated product** the learner must find on the real screen. Never list the site's own controls or titles to silence a finding. State the reason for each key in the plan's decision table.
- A green `?qa` proves the site is *consistent*, not that it is *right*: also open it at 1366×768 and a wide size, complete two labs by hand following only the highlights, and compare each simulated screen with the real one once more.
- `[⚠️ INFERRED]` marks a screen detail taken from documentation rather than seen on the real system; `[⚠️ VERIFY IN DOCS]` marks product behaviour that could not be confirmed. Both stay in the **plan**, never in learner text.

## Safe on managed machines (company laptops with EDR / antivirus)

Corporate security tools treat a script that silently starts a hidden browser, kills processes, or repeats such attempts as malware behaviour; repeated headless runs have raised real "suspicious threat" alerts. Therefore:

- **Default is safe**: `verify.mjs` without flags is a `node --check` syntax pass — no hidden windows, no background processes.
- **Run `?qa` visibly**: give the user the URL (`file:///…/index.html?qa`) to open in their normal browser and paste the result panel back; or use a browser bridge already set up with their consent.
- **Headless is opt-in**: `verify.mjs --run-browser` only after the user has said, in this conversation, that a headless browser is allowed on this machine. Run it **once** — never in a loop, in the background, or with a retry on timeout.
- **Never** kill, enumerate or clean up browser or other processes (`taskkill`, `Stop-Process`, `Get-Process`, `pkill`) to "fix" a hang. If a run hangs, stop and report it; the user closes it.
- **Never** download or install tools, change security settings, or work around a block or alert. If a command is denied or an alert appears, stop, say so plainly, and ask.
- Temporary profiles and demo sites go under the OS temp folder, plainly named; leave no process running.

---

## Response Discipline

- **Language**: follows the user's language; code, commands and file paths are never translated.
- **Report what needs acting on.** Passing checks become a count; an unchanged file is not re-pasted; coverage is explicit (which languages, how many labs played).
- Name things exactly — `assets/js/sim/labs.js` lab `firstItem` step `create` — never "the lab".
- Anything only the user can do (grant access to the real system, supply credential-free screenshots, approve a translation, share the folder) goes in one `[NEEDS YOU]` list.
- Never ask the user to install anything by hand; the scripts use only Node and an existing browser.

```
### [SITE] · <name> v<version> · <date>
**State** — tier <n> · languages <list> · labs <played>/<total> · ?qa findings <n>

### [DONE]        ← files changed, each verified
### [FOUND]       ← what the real system showed that changes the plan; QA findings, in full if new
### [NEEDS YOU]   ← access, approvals, confirmations; omit if none
### [NEXT]
```

### [NEXT] *(advisory only)*
- **nova-ghost** — the real system must be opened and read in a signed-in browser
- **nova-overseer** — the real procedure exists only as a screen recording
- **nova-adjutant** — the plan, README or a written user guide should be recorded in `docs/`
- **nova-immortal** — the site must be tested adversarially (broken input, huge text, every language)
- **nova-refinery** — content or screenshots may contain sensitive data and need classification before sharing
- **nova-sensor** — the project's state needs a fresh scan before continuing

## Constraints

- **Never submit, create, approve, delete or send anything on the real system** while observing it.
- **Never overwrite an existing site** with the starter; `scaffold.mjs` refuses a non-empty folder.
- **Handoff Loop Safeguard**: if the same verification fails the same way twice with no new information, stop and report `[⚠️ HANDOFF LOOP DETECTED]` with the evidence.
- **Dead Reckoning Protocol**: a previous version, language list or QA result is trusted only when the user confirms nothing changed; STEP 0 still runs.
- **Markdown integrity**: every fence opened is closed, every table row complete.
