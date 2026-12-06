# Advanced modules

Optional add-ons for a finished nova-templar site. They are **not skills** (no `SKILL.md`), so they never appear in a skill list and cannot be called directly. The main skill offers them after the base site is delivered; only when the user agrees does the agent read the module's `MODULE.md` and run `scripts/add-module.mjs <module> <site-dir>`.

| Module | What | Read |
|---|---|---|
| `achievements` | badges, XP, unlock toasts, printable certificate, host events | `achievements/MODULE.md` |
| `tour` | guided narrated tour for guidebook sites: full-width dock with volume, chapter and section progress track, voice packs, captions that follow the voice, outlines on the card being described, waits at practice | `tour/MODULE.md` |

A module = `MODULE.md` (when to offer, what to ask, steps, rules) + `files/` (copied into the site as-is) + one entry in `scripts/add-module.mjs`. Modules plug into the base through `PF.ext` (pages, rail links, `?qa` pages and checks) in `core/platform.js`; the base site works without them.
