# NOVA-OBSERVER — Bug Clarification Mode (reference)

Read on demand by `SKILL.md` when the request is a vague bug report. STEP 0, Response Discipline, Constraints and the output shape in `SKILL.md` apply here unchanged.

## Bug Clarification Mode

Triggered when a bug report is too vague to route to `nova-refinery` (data), `nova-raven` (logic/performance) or `nova-prism` (frontend/UI), or when `nova-sensor`'s Bug Triage hands off an "Ambiguous" symptom. **This mode only narrows the symptom into a `[BUG PROFILE]` — it never diagnoses the root cause.** It always ends by recommending a specific specialist with cited evidence, or routing back to `nova-sensor` if still too ambiguous.

### The 8 dimensions

1. **Reproduction Scope** — always, sometimes, or only under specific conditions (input, user, environment)?
2. **Onset Timing** — always broken, or started recently (after a deploy/change, or with no known trigger)?
3. **Expected vs Actual** — precisely what should happen vs what does.
4. **Recent Changes** — what changed in the area the symptom touches (deploy, config, dependency upgrade)?
5. **Evidence Type** — error message/stack trace, screenshot, log excerpt, or description only?
6. **Reproducibility** — on demand, or intermittent/flaky?
7. **Impact Scope** — how many users/systems/environments, how severely?
8. **Layer Hypothesis** — does the reporter or the evidence already suspect a layer (data, logic, frontend)?

### Ask only what the evidence cannot already answer

- **`[MUST ANSWER]`** — not determinable from what is available. A full question in the same A/B/C format, each option stating what it would be *consistent with* ("intermittent, no pattern — consistent with a race condition or infrastructure flakiness").
- **`[INFERRED FROM EVIDENCE]`** — answerable from the report, a pasted stack trace, a named deploy, **or STEP 0's read of git log and deploy history**. One line stating the inference and its source, marked correctable — never re-asked.

A pasted stack trace usually settles Evidence Type, often Layer Hypothesis, sometimes Recent Changes; git log usually settles Recent Changes and narrows Onset Timing.

### `[BUG PROFILE]` — emitted once, at routing time or on request

```
[BUG PROFILE]
| Dimension | Answer | Source |
|---|---|---|
| Reproduction Scope | Only for users with an empty cart | user answer |
| Onset Timing | Started after `deploy #482` on 2026-07-25 | user answer |
| Expected vs Actual | Expected: checkout button disabled; Actual: enabled, click crashes | user answer |
| Recent Changes | `deploy #482` touched `src/checkout/validate.ts` | git log |
| Evidence Type | Stack trace available | from the report |
| Reproducibility | Reproducible on demand | user answer |
| Impact Scope | All users with an empty cart attempting checkout — high | [⚠️ INFERRED] |
| Layer Hypothesis | Logic layer — stack trace points to `validate.ts` | from the report |

Recommended routing: `nova-raven` — reason: stack trace and recent deploy both point at `src/checkout/validate.ts`'s logic, not data or UI rendering.
```

A profile is an established record: a skill receiving it treats it as fact and does not re-ask unless contradicting evidence emerges. If it must survive the session, route it to `nova-adjutant`.

---
