# Content, tone and translation

## 1. Learner text rules

| Do | Don't |
|---|---|
| Start a lesson with what the learner will be able to **do** | Start with history or definitions nobody asked for |
| Short paragraphs, concrete verbs, warm and direct tone | Corporate or process-heavy wording |
| Name real buttons/tabs exactly: **New item**, the **Tasks** tab | Paraphrase UI labels the learner must find |
| When unsure, tell the learner who to ask or what to try | "To be confirmed", "TBD", "placeholder", "will be added", "this simulation follows the confirmed steps", "replace with a screenshot" |
| Explain *why* a step exists in one sentence | A wall of reference text before the first action |
| One idea per lesson (5–10 minutes) | Many ideas with no practice |

The forbidden wording exposes the team's working process, not the product. If the team does not know something yet, that fact belongs in the **plan**'s open items, and the learner sees a useful instruction instead ("Ask the support team").

## 2. Lesson shape

`learn.<lessonId>`: `title`; `body[]` (paragraphs, inline markdown `**bold**`, `` `code` ``, `[label](https://…)`). Optional blocks (callouts, comparison tables, interactive cards) are components registered in `platform.js`/`components/`; add one only when a paragraph cannot do the job.

Typical module rhythm: orientation → concept with a picture → **do it in a lab** → check yourself → where to get help.

## 3. Terminology policy (decide once, in the plan)

| Type | Rule | Example |
|---|---|---|
| Product and feature names | Keep in the original language | the product's own menu names |
| Organisation-internal names | Keep, never translate | internal systems, team names |
| General technical concepts | Local standard term; original in brackets on first use | local term (English) |
| Buttons and menus of the **simulated product** | Keep the product's wording, in bold, and list the key in `PF.SITE.keepEnglish` | **New item** |
| Buttons and text of the **teaching site** (Hint, Do it for me, progress, site title) | Translate. Never keep them in English | 提示, 幫我做 |
| Product or brand names | Keep; list the key in `PF.SITE.keepEnglish` | the product's own name |
| Code, commands, paths | Never translate; translate the comments | — |
| Domain jargon | The word working practitioners actually use in that language | — |

Write the decisions in the plan's glossary table so every language follows them.

## 4. Languages

English is the **source and fallback**. Draft all text in English first, get it reviewed, then translate.

Per-language notes: **Traditional Chinese** — Taiwan usage (資料, 程式, 軟體), not Mainland terms; **Simplified Chinese** — Mainland usage; **Korean** — `word-break: keep-all`; **Japanese** — です・ます, `line-break: strict`; **German** — one register throughout (usually formal *Sie*), text runs ~30% longer than English so check layout; **French/Spanish/Portuguese** — pick formal or informal address once.

Cost is linear in languages: each extra language is a full copy of every string. State the count and the effort before agreeing to add one.

## 5. Translation workflow

1. English finalised and reviewed.
2. Translate with the terminology table in view; keys unchanged, values only.
3. Second pass by a different reviewer (human or another model) who **back-translates** to English and compares meaning; disagreements go to the owner.
4. Native-speaker spot-check where possible — say plainly in the plan when a language has had none.
5. Open `index.html?qa` in a visible browser for each language (`?lang=<code>`): no missing keys, no overflow. `verify.mjs --lang` has an effect only together with `--cdp` or `--run-browser`.

Interpolation (`{n}`, `{done}`) and inline markdown must survive translation. Never translate a key, a variable name or a `data-t` value.

## 6. Confidentiality

- Treat internal material as confidential by default: fictional names, numbers and dates only; no real records, costs, people or internal URLs in labs.
- Screenshots from an internal system are de-identified before use (names, e-mails, accounts, real values, internal URLs) with **solid blocks, not blur**.
- Search queries, prompts and any call to an outside service use public product and technology terms only — never internal system, team or project names.
- Official vendor screenshots/logos: credit the source on each, check the licence, store locally.
- State on the cover and footer what the material is and is not (e.g. "internal training; not official vendor material; trademarks belong to their owners; sample data is fictional").
- Sharing is a folder or zip, not a public site, unless the user decides otherwise.

## 7. Maintainer-only text

Open items live in the plan. If the site must show a maintainer a pending note, put it behind a maintainer flag and keep it out of the learner view and out of `?qa` findings. Remove the note when the content arrives.
