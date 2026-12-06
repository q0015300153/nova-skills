# Simulation and labs — how to model a real system and teach on it

## 1. The idea

A **lab** is a short guided task (3–9 minutes, 4–12 steps) performed on a **simulated window** that imitates the real application. The learner clicks the simulated screen; a guide column lists the steps; the engine highlights the next control, shows a coach bubble, and offers **Hint** (highlight + cursor, no change) and **Do it for me** (the cursor moves and the step is performed).

Steps are completed by **reaching a state**, not by clicking one exact path. This is what lets a learner explore and still progress, and it is what makes the automated QA possible.

## 2. Model the real system first (Tier 2 → 4)

Before writing code, write down — in the plan — for each flow you will teach:

1. **Screens**: every screen/tab the flow touches, with the real names (exact tab labels, e.g. "Overview", "Tasks").
2. **Controls**: buttons, menus, dialogs, fields, with their real wording and the order they appear.
3. **States**: what changes when the flow runs (an item appears, a stage advances, a field becomes required). These become the workspace state.
4. **Branches**: what the real system does when input is missing or invalid (disabled button, inline error). Reproduce the ones a learner will hit.
5. **What you could not see**: mark it `[⚠️ INFERRED]` in the plan and keep the simulation of it minimal and clearly marked as a teaching note.

If the user allows the real system to be opened **read-only**, do the observation through a signed-in browser (`nova-ghost`): open pages, tabs and dialogs; never submit, create, approve, delete or send; close dialogs afterwards. Copy structure and wording; never names, IDs, amounts or internal URLs.

Rule of thumb for fidelity: **if a learner would meet it on the real screen in this flow, it is on the simulated screen** — same tab count, same stage list, same dialog fields. Controls you do not implement are drawn but `off`.

## 3. The workspace (`ws`)

`S.freshWorkspace()` returns the app's starting state — plain data. Everything the window renders and every step checks comes from it. Keep it serialisable (`PF.util.clone` must work).

- `ws.ui` — which screen and modal are open (`{ screen, modal }`) plus any per-screen UI state.
- `ws.flags` — milestones set with `api.flag('name')`.
- App data — items, drafts, selections.

Per-app state for several apps can live under `ws.px.<appKey>`, created lazily by a helper, so apps do not collide.

**Earlier labs pre-build later ones.** `S.prepare(lab)` runs every earlier lab's `complete(ws)` before starting this one, so lab 3 begins with the results of labs 1–2 in place. Give each lab a `complete(ws)` that sets the finished state, and an optional `start(ws)` for lab-specific setup.

## 4. Screens, modals, controls

```js
S.screens.board = (api, ws) => h('div', {class:'fx-page'}, … );   // returns an Element
S.modals.newItem = (api, ws) => h('div', null, … );               // shown over the window
```

- **Every clickable thing a step may point at carries `data-t="<key>"`.** The key is what `target(ws)` returns. Use stable, descriptive keys (`new-item`, `item-name`, `tab-overview`), and per-row keys with the id (`item-42`).
- Use the primitives in `S.ui` (`btn`, `input`, `card`, …) so buttons honour `off` and inputs redraw correctly while typing (`liveRender` keeps focus and caret).
- State changes go through the object and `api.render()`; call `api.check()` (or `api.flag`) when a milestone is reached outside a render.
- A control the simulation does not implement: `ui.btn('Export', { off: true })` — visible, dimmed, with the "not part of this practice" toast.
- A **teaching note** (not real UI) uses `.fx-note` (`kit.note(text)`). Never style a note like a product element.

### The kit: build the screen from the same parts as the real one

`PF.sim.kit` (`assets/js/sim/kit.js`, its header lists every part and option) draws the usual parts of an application, so a copy has the regions, labels and controls of the real screen instead of a generic form:

| Part | Use |
|---|---|
| `frame(kind, o, …)` | the window: `browser` (tabs, address bar), `app` (title bar, menu), `phone`, `terminal`, `plain`; `o.skin` = `{ accent, bg, panel, text, line, radius, font }` gives it the product's look |
| `shell({ side, top, main, aside })` | navigation on the left, a bar on top, content, an optional right pane |
| `nav` `tabs` `bar` `menu` | navigation and toolbars |
| `list` `table` `sheet` `tree` | mail, chats, files, tickets, records, a spreadsheet grid, folders |
| `chat` `composer` | a conversation and its input |
| `toggle` `check` `select` `field` | settings and forms |
| `code` `term` | an editor pane and a terminal |
| `banner` `badge` `avatar` `empty` `note` | status and small parts |

Everything a step may point at takes `t: '<key>'`; a control the practice does not implement takes `off: true`. A dialog whose content is a kit frame is drawn wide (a settings window with its own tabs).

### Several applications in one site, and practice inside a guidebook section

- One site can imitate several systems: `S.apps.<name> = { fresh: () => workspace }`, a lab names its app (`app: '<name>'`), and screen names carry the app (`S.screens['mail.inbox']`). Earlier labs are pre-built only for labs of the same app.
- A guidebook section shows a lab with `"lab": "<labId>"` in `deck/slides.json`. Its words live in `deck/text.<lang>.json` under `sim` (`sim.labs.<id>…`, plus any text of the screens); `deck-build` writes them to `assets/locales/<lang>/sim.js` together with the simulator's own buttons, already translated.
- Several practice screens can be on one page; the one the learner touches is the current one.

## 5. The step contract

```js
S.LABS.push({
  id: 'firstItem', minutes: 3,
  start(ws) {},           // optional: lab-specific starting state
  complete(ws) {},        // optional: the state when the lab is done (used to pre-build later labs)
  steps: [
    { id: 'ask', ask: () => [{ label, ok:false }, { label, ok:true }, { label, ok:false }] },
    { id: 'open',
      done:   (ws) => ws.ui.modal === 'newItem' || ws.items.length > 0,   // state reached? (include "already past it")
      target: (ws) => ['new-item'],                                        // what to highlight NOW
      auto:   (ws) => { ws.ui.modal = 'newItem'; } },                      // reach the state directly
  ],
});
```

**`done(ws)`** — return true when the state is reached, **including when the learner has already gone further** (`|| ws.items.length > 0`). Otherwise a learner who skipped ahead is stuck on a step they have already passed.

**`target(ws)`** — an ordered list of `data-t` keys; the first one visible is highlighted. It must follow the state: if the dialog is closed, point at the button that opens it; once open, point at the field. Return `[]` only for steps with nothing to point at (and expect a QA finding).

**`auto(ws, api)`** — set the state directly, as if the learner had done it. It must make `done` true. QA calls it for every step; if `done` is still false afterwards, QA reports it.

**`ask`** — a quick multiple-choice question: exactly one `ok: true`. Use it to check understanding of a *concept* the screen cannot show (when to use this, what happens next), 1–2 per lab.

**Texts** for a step: `sim.labs.<labId>.steps.<stepId>.title` (imperative, short), `.desc` (one or two sentences, may use `**bold**`), `.ok` (a warm one-line confirmation), and for `ask`: `.a1 .a2 .a3` and `.wrong` (a hint, not a scolding).

## 6. Writing a good lab

- **One idea per lab**; name it after the outcome ("Request access to a project"), not the screen.
- **Start from a situation**: the first line of `desc` gives the reason ("Your manager asks you to…").
- **Steps are verbs the learner performs**, one control each; 4–12 steps. Merge steps that are one click; split steps that hide a decision.
- **Quizzes sparingly** and only on decisions, e.g. "Which team do you ask?".
- **Errors teach**: reproduce the real validation (button stays dimmed until a field is long enough) and say why in `desc`.
- **Finish with the result visible** on the simulated screen, not only a toast.
- Cross-link: a lesson can carry a lab (`lab: '<id>'` in `course.js`); a guide can embed one.

## 7. Self-test and playtest

`node scripts/verify.mjs <site>` is a syntax check by default (`?qa` runs with `--cdp` in an already open debug browser, or with `--run-browser` headless after the user's OK). Open `index.html?qa` in a visible browser: it plays **every lab to the end through `auto()`** and flags: a step with no `target`, a `target` key that does not exist on screen, an `auto()` that throws, a step still not done after `auto()`, or a lab that never finishes. Fix these before anything else.

Then playtest by hand: follow only the highlights, once with **Hint**, once with **Do it for me**, and once by clicking around freely (a wrong click must not break the lab).

### Practice screens as data (no app file)

`PF.sim.declare({ … })` (`assets/js/sim/declared.js`; its header is the reference) takes screens, dialogs and steps as data:

- parts of the kit by name (`button`, `nav`, `tabs`, `toggle`, `input`, `list`, `table`, `chat` + `composer`, `terminal` + `commands`, `code`, `note`…), regions `side` / `top` / `main` / `aside`, and `shared` regions every screen has;
- actions `goto` / `open` / `close` / `toast` / `set`, and `when` / `unless` to show a part only on a condition (`"Amount > 1000"`, `"Category = Travel"`, `"Title is empty"`, two joined with `and` / `or`);
- `{Label}` in a text, heading, banner, toast or error shows what that control holds now, and `{Quantity * Price + 60}` is worked out;
- `rules` on anything clickable, read in order: `{ "if": "Amount > 5000", "error": "…" }` refuses the click and shows the message at the field; a rule with `goto` / `open` / `toast` / `set` does that in place of the usual action;
- steps `click` / `set` + `to` / `type` + `text` / `choose` + `option` / `run` / `ask` + `answers`, each naming a control by the label the learner sees. The same control may be clicked in several steps (try, be refused, fix, try again).

What to highlight next and "Do it for me" are worked out from the screens (the control may be on another screen, in a dialog or behind a tab). A part that no step uses is drawn like the real one and answers "not part of this practice".

When a practice does not say where a press leads, the build takes it from the steps (the screen the next step works on, the screen the next step talks about, or the screens nothing opens, in order) and prints an `ADVICE` line for each guess. A guess decides by which press it is, not by what was filled in. When you see such a line, write the real check as a rule on the button; the line gives one to copy.

Use it when the practice is navigation, settings, forms with their checks and refusals, a branch on what was filled in, a chat or a command line. Write an app file (above) when a screen needs logic a rule cannot say: content worked out from data (a filtered or sorted list, a chart), state that changes over time (a timer, a job that finishes), free text the screen has to understand. Both kinds can live in one site.

`scripts/lesson.mjs` writes these calls from the ```practice blocks of `lesson.md` and plays every practice from start to end (`declared.play`) before the site is built, so a step that cannot be reached or is already done is reported with its line. The format for authors is in `references/lesson-format.md`.
