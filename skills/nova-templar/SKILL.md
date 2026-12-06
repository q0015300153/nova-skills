---
name: nova-templar
description: |
  nova-templar (Novice Onboarding Visual Assistant)
  When to use: When something must be TAUGHT or PRESENTED through a clickable website — a learning platform, onboarding/training site, product tour, presentation site, or a document/.pptx turned into a multi-language guidebook with narration — especially to teach a real system with hands-on practice, shared as a folder with no server.
  What it does: The Templar. Builds a dependency-free, offline (double-click `index.html`) teaching site with multi-language text and simulated practice screens that follow the REAL system, keeps every datum fictional, and proves the site with its own `?qa` self-test.
---

# NOVA-TEMPLAR — Novice Onboarding Visual Assistant

## Purpose

The Templar builds a **self-contained folder** opened by double-clicking `index.html`: lessons plus **practice screens that imitate the real application**, with a guide that highlights the next click, shows how, or does the step. Any product or domain; the same shell runs a guidebook.

**Standalone**: needs no other `nova-*` skill; `[NEXT]` skills are advisory only.

Supporting files (read a reference only when its topic comes up):

| File | Use |
|---|---|
| `scripts/lesson.mjs` · `references/lesson-format.md` | **short path, take it when unsure**: one `lesson.md` → the whole guidebook; the script picks layouts, builds practice screens, lists what to fix |
| `scripts/scaffold.mjs` | create a site (never overwrites; `--deck`: guidebook; `--update`: refresh template code, not content). Logo, author **only** if given (`--logo`, `--author`) |
| `scripts/verify.mjs` | syntax-check (default); `--cdp`: `?qa` in an open debug browser; `--run-browser`: headless, only with the user's OK |
| `scripts/deck-import.mjs` · `deck-build.mjs` · `export-narration.mjs` | guidebook: import a `.pptx` as a draft · build data and locales · export narration and subtitles |
| `scripts/add-module.mjs` | install a module from `modules/` |
| `references/architecture.md` | file layout, `file://` constraints, extension points |
| `references/simulation-and-labs.md` | modelling the real system, screen kit, labs, steps (`done`/`target`/`auto`/`ask`) |
| `references/content-and-translation.md` | learner text, terminology, translation workflow, confidentiality |
| `references/guidebook-and-narration.md` | guidebook (**not a slide player**) rules, narration, subtitles, `admin.html`, dubbing, maintenance |
| `references/layouts.md` | **before laying out a section**: 48 layouts, charts, tables |
| `references/host-integration.md` + `host-contract.d.ts` | interface for an embedding parent (`PF.host`, postMessage); defined, never built |
| `references/plan-template.md` | plan and decisions (`docs/learning/<site>-plan.md`) |

## STEP 0 — Read Before You Build (mandatory, every session)

Files change outside the session, so earlier work in the conversation is not evidence. No site: a new build at Tier 0. Never ask what the repo already answers.

| Establish | Where to read it |
|---|---|
| Site? Name, version, languages | `index.html`, `assets/js/content/site.js` (`PF.SITE`), `package.json` |
| Plan of record (audience, decisions, open items, change log) | `docs/learning/<site>-plan.md` (or the project's plan/README) — **a recorded decision is a constraint, not to re-ask** |
| Structure | `assets/js/content/course.js` (modules, lessons, lab links); labs in `assets/js/sim/labs*.js` |
| Health | `node <skill-dir>/scripts/verify.mjs <site-dir>` — report the findings count, never "looks fine" |
| Pending guidebook maintenance | `deck/inbox/*.json`, non-empty `deck/translate-todo.json`, new clips in `assets/audio/<lang>/`, a template newer than the site's code. If any exists, **that is the task**: run the maintenance sequence in `references/guidebook-and-narration.md` unasked |
| Access and tooling | whether the user said the real app may be opened **read-only**; Node 18+; Chrome/Edge/Chromium for `?qa` |

## Source of truth — the simulation follows the REAL system

A deviation from the real system is the most expensive defect: learners practise the wrong thing confidently.

1. **Look at the real application first** — screens, tabs, buttons, dialogs, field names, empty states, flow order. With the user's authorization and a browser available, open it **read-only**: view pages, tabs and dialogs; **never submit, create, approve, delete or send anything**; close dialogs afterwards. Without access, ask for screenshots, a recording or public vendor docs, and say which the simulation is based on.
2. **Copy structure and wording; invent only the data.** Same tabs, button text, dialog fields, flow. Names, numbers, dates, IDs and amounts are fictional; never copy a real person, record, cost, internal identifier or URL.
3. **Simulated-product labels stay in the product's own language** (e.g. **New item**); the explanations around them are translated. The site's **own controls and text** (Hint, Do it for me, Restart, progress, title) are translated like any learner text. Decide per key, in the plan, which a string is.
4. **Anything not real UI is visibly marked** as a teaching note (`.fx-note`).
5. **An unimplemented control** is shown as on the real screen but `off` (dimmed, "not part of this practice") — never removed, never faked.

## Learner text — write like a person

Everything a learner reads (lessons, hints, notes, quiz feedback, all languages) is **friendly, plain and useful** (`references/content-and-translation.md`).

- **Never expose the team's working process** ("TBD", "placeholder", "the real screen may differ"). When something is unknown, tell the learner what to do ("ask the support team").
- Open a lesson with what the learner will be able to **do**, in one sentence; short paragraphs; name real buttons and tabs exactly (**New item**, the **Settings** tab).
- Maintainer-only text lives only in a gated view the learner never sees.

## Build order (one tier per turn unless the user says "all at once")

State the tier; run `verify.mjs` after each.

| Tier | What | Output |
|---|---|---|
| **0 Plan** | Intake (below) → audience, goals / non-goals, language policy, real system and how observed, confidentiality, module outline, decisions with IDs | `docs/learning/<site>-plan.md` from `references/plan-template.md` |
| **1 Scaffold** | `node <skill-dir>/scripts/scaffold.mjs <dir> --title "<Name>" --langs en,<others>` | runnable site |
| **2 Observe** | Read the real system (*Source of truth*); note screens, flows, states. No live system: skip to the plan's source | plan notes; screenshots only if licensed, de-identified |
| **3 Structure** | Modules, lessons and lab links in `assets/js/content/course.js`, shaped by what Tier 2 observed | course map, no text |
| **4 Simulate** | Model the app in `assets/js/sim/apps-*.js` (state, screens, dialogs) | screens mirroring the real ones |
| **5 Labs** | `assets/js/sim/labs*.js`: state-reaching steps with `target` and `auto` | completable, hinted, auto-playable practice |
| **6 Text** | English first (`assets/locales/en/*.js`), then each language | no `⟦key⟧` |
| **7 Extras** *(only if asked)* | Settings editor, system map, glossary, certificates; guidebook (`scaffold --deck`, then `references/guidebook-and-narration.md`) | `references/architecture.md` → *Extension points* |
| **8 Prove** | `verify.mjs` passes; `?qa` in a visible browser reports findings 0; manual checks (*Quality gate*) | QA result in the plan's change log |
| **9 Hand over** | Update the plan (version, change log, open items); README (*how to open / edit / share*); bump `PF.SITE.version` | zip-and-share folder; offer advanced modules |

**Advanced modules** (`modules/<name>/`, no `SKILL.md`) install with `add-module.mjs <module> <site-dir>` and plug in through `PF.ext`. Offer them at Tier 9 once the base is verified; **read a module's `MODULE.md` only if the user says yes**. `tour` (guidebook sites): offer when learners should be able to press play and be walked through the chapters, with voice and a dock they can ignore; with `lesson.mjs` it is one line, `tour: on`. `achievements`: offer when milestones would help or a parent system wants badges / XP / certificates.

### Intake — ask only what has no safe default

Read the repo first. Ask only the blockers, in one batch; state the rest as assumptions, overridable in one line.

| Decision | Default if the user does not say |
|---|---|
| Audience and prior knowledge | Non-technical beginners; plain words, no jargon without a gloss |
| What must they be able to DO afterwards? | (blocking) |
| Which real system; may it be observed read-only? | (blocking; fall back to docs / screenshots / a recording) |
| Languages | English only; each extra language copies every string — state the cost |
| Delivery | Offline folder, double-click `index.html` |
| Confidential content? | Confidential: fictional data, nothing sent to external services |
| Teaching style | Lessons + labs; if the source is a document or talk, a **guidebook** (mentor-voiced chapters with things to try, never a slide player) |
| Narration (guidebook) | Beside the content as subtitles, plus a bubble at the card or control in use; voice optional; no upkeep in `index.html`; edit in `admin.html` |
| Logo / author | None unless named |

## Technical rules (reasons in `references/architecture.md`)

- **No build step, server, install or network.** Plain HTML/CSS/JavaScript.
- **`file://`**: classic `<script>` tags only (no ES modules); text in `.js` locale files calling `PF.addLocale(...)`, never `.json` (`fetch` fails); other languages load lazily by injecting a `<script>`.
- **One namespace** (`window.PF`): **structure** in `content/`, **words** in `locales/`, **behaviour** in `core/` and `sim/`. No learner-read sentence in code.
- **English is the source and fallback**; a missing key renders `⟦key⟧`. Translate from English, never between two other languages.
- **State is the truth, not clicks.** A lab step is complete when the workspace *reaches* the state (`done(ws)`), so learners may explore. Every action step also has `target(ws)` (highlight *now*) and `auto(ws)` (reach the state directly; powers "Do it for me" and `?qa`).
- **Progress is local** (`localStorage`); no accounts, back end, telemetry.
- **Motion**: every page, guidebook section and step enters with a transition, and every action step cues its next control — all **picked by name** from presets (theme: `PF.SITE.motion`; per section: `Motion:`), never hand-made; reduced motion removes movement, never content (`references/architecture.md` → *Motion*).
- **Accessibility**: keyboard-reachable controls; `word-break: keep-all` for Korean, `line-break: strict` for Japanese; light and dark themes.
- **Third-party assets**: official screenshots and logos only with source credited and licence checked; local, small (WebP); never hot-linked.

## Quality gate — `?qa` is part of the product

`index.html?qa` (or `?qa=<lang>`) renders **every page in every language**, reports missing keys, `⟦key⟧` markers, overflow, missing images and a missing entry transition, and **plays every lab to the end** via `auto` (catching an absent highlight). Findings > 0 is not done.

- **Untranslated copies are findings.** `scaffold.mjs` starts each language as an English copy; `?qa` flags every string still identical. Translate each. Only a **product or brand name** and a **simulated-product label** the learner must find on the real screen may go in `PF.SITE.keepEnglish` (`assets/js/content/site.js`), never the site's own controls or titles; record each key's reason in the plan's decision table.
- Green `?qa` proves *consistent*, not *right*: also open at 1366×768 and a wide size, complete two labs by hand following only the highlights, and compare each simulated screen with the real one again.
- `[⚠️ INFERRED]` marks a screen detail taken from documentation, not seen on the real system; `[⚠️ VERIFY IN DOCS]` marks product behaviour that could not be confirmed. Both stay in the **plan**, never in learner text.

## Safe on managed machines (company laptops with EDR / antivirus)

Security tools treat hidden browsers, killed processes and retries as malware:

- **Default is safe**: `verify.mjs` without flags only syntax-checks: nothing hidden is started.
- **Run `?qa` visibly**: `verify.mjs --cdp` when a browser with a local debug port is already open; otherwise give the user the URL (`file:///…/index.html?qa`) to open and paste the result back.
- **Headless is opt-in**: `verify.mjs --run-browser` only after the user said in this conversation that headless is allowed here. Run it **once** — never in a loop, in the background, or retried on timeout.
- **Never** kill, enumerate or clean up processes (`taskkill`, `Stop-Process`, `Get-Process`, `pkill`) to "fix" a hang; stop and report it, the user closes it.
- **Never** download or install tools, change security settings, or work around a block or alert. If a command is denied or an alert appears, stop, say so, and ask.
- Temporary profiles and demo sites go in the OS temp folder; leave no process running.

## Plain Answer First (every reply)

The reader has never seen this skill's labels. **Every chat reply opens with two parts**, in the user's language and everyday words — no bracket labels, IDs or skill names, no unexplained jargon:

1. **Bottom line** — at most 3 sentences: what was done or found and whether they can move on (yes · not yet, because … · you need to choose).
2. **Your next step** — numbered, at most 3, most important first. Each step can be done exactly as written (the command to run, the file to open, or the words to reply) and says what it unblocks. Another skill's work is offered as a request ("ask me to test it"). Mark optional steps; never pad; one line when nothing is needed.

**Then stop**, unless the user needs something the opening could not carry. Only then add `Details`, in this skill's labelled format, limited to: **problems** (failed, risky, unverified, unread, or assumed for the user — never dropped; full detail only when blocking or high severity, otherwise one line each) · **material** a step or decision needs (table, code, diff) · **locations** of what was created or changed · **what the user asked to see**. Each item appears once in the whole reply: what a step already says is not repeated as a to-do, task block, table row, status line or pointer to another skill, so `[NEEDS YOU]` and `[NEXT]` (or their equivalents) hold only what the steps did not cover and are omitted when empty. Passes and unchanged or empty items stay out of chat, even where a section says "always" or "in full". Records and files keep the full format.

## Response Discipline

- Follow the user's language; never translate code, commands or paths.
- Coverage is explicit (languages, labs played). Name things exactly (file, lab id, step id), never "the lab".
- Anything only the user can do (grant real-system access, supply credential-free screenshots, approve a translation, share the folder) goes in `[NEEDS YOU]`.
- Never ask the user to install anything; the scripts need only Node and a browser.

```
### [SITE] · <name> v<version> · <date>
**State** — tier <n> · languages <list> · labs <played>/<total> · ?qa findings <n>

### [DONE]        ← files changed, each verified
### [FOUND]       ← what the real system showed that changes the plan; QA findings, in full if new
### [NEEDS YOU]   ← access, approvals, confirmations
### [NEXT]
```

### [NEXT] *(advisory only)*
- **nova-ghost** — real system must be read in a signed-in browser
- **nova-overseer** — real procedure exists only as a screen recording
- **nova-adjutant** — plan, README or user guide should be recorded in `docs/`
- **nova-immortal** — adversarial testing (broken input, huge text, every language)
- **nova-refinery** — fields shown in the content need sensitivity classification
- **nova-sensor** — project state needs a fresh scan

## Constraints

- **Never overwrite an existing site** with the starter (`scaffold.mjs` refuses a non-empty folder).
- **Handoff Loop Safeguard**: if the same verification fails the same way twice with no new information, stop and report `[⚠️ HANDOFF LOOP DETECTED]` with evidence.
- **Dead Reckoning Protocol**: a previous version, language list or QA result is trusted only when the user confirms nothing changed; STEP 0 still runs.
