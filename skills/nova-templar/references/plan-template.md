# Plan template — `docs/learning/<site>-plan.md`

The plan is the record that outlives the conversation. Update it every release; read it at STEP 0. Keep it factual: what exists, what was decided, what is open. Learner-facing wording does not belong here.

````markdown
# <Site name>: implementation plan

| Item | Content |
|---|---|
| Version | vX.Y.Z |
| Created / last updated | YYYY-MM-DD / YYYY-MM-DD |
| Status | one line: what is done, what is open |
| Deliverable | e.g. offline interactive site; double-click `index.html` |
| Audience | who, and what they already know |
| Languages | list; which have had a native review |

## Change log

| Version | Date | Change |
|---|---|---|
| v0.1.0 | YYYY-MM-DD | Scaffold from nova-templar |

## 1. Goals and scope

### 1.1 Goals
After finishing, a learner can: 1. … 2. … 3. …

### 1.2 Non-goals
- Not connected to the real system; every screen is simulated with fictional data.
- Not a replacement for official docs, training or the support team.
- No back end, accounts or telemetry.

### 1.3 Audiences and paths
| Audience | Background | Suggested path |
|---|---|---|

## 2. The real system and how it was observed

| Screen / flow | Source (seen read-only on DATE / documentation URL / screenshot / recording) | Fidelity (`seen` / `[⚠️ INFERRED]`) |
|---|---|---|

Rules followed: read-only; nothing submitted; no real names, IDs or amounts copied.

## 3. Decisions

| # | Decision | Status |
|---|---|---|
| D1 | Audience … | implemented |
| D2 | The simulation follows the real system; only data is fictional | implemented |

Add a row for every choice that would otherwise be re-asked.

## 4. Content structure

- Modules and lessons (ids, one line each), which carry a lab.
- Labs table: id · minutes · real flow it teaches · steps count · status.
- Terminology table (see content-and-translation.md §3).

## 5. Technical notes

Only what differs from the standard architecture (extensions added: org settings, map, deck…).

## 6. Quality checks

| Check | How | Last result |
|---|---|---|
| Text complete, no overflow, labs playable | `node <skill-dir>/scripts/verify.mjs .` | syntax OK; `?qa` findings 0 on DATE (visible browser) |
| Layout | screenshots at 1366×768 and wide | |
| Playtest | two labs by hand using only highlights | |

## 7. Open items

### 7.1 Needs input from the owner (not shown to learners)
- [ ] …

### 7.2 Before sharing
1. Open items above resolved or consciously deferred.
2. `verify.mjs` syntax check passes and `?qa` reports findings 0 in a visible browser.
3. Zip the folder, unzip elsewhere, open `index.html`, complete one lab.
4. Share; ask 2–3 learners to try it and record where they got stuck.

## 8. Maintenance

| When | Do |
|---|---|
| The real system changes | Re-observe the affected screens; update the simulation, labs and text; note the date |
| English text changes | Re-translate the affected keys; run `verify.mjs` |
| Every release | Bump `PF.SITE.version`, add a change-log row |
````
