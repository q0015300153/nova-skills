# Host integration (for a parent system)

The site is complete on its own. A parent system (portal, LMS, app shell) that **embeds** it can read progress and drive it. nova-templar only defines this interface (`assets/js/core/host.js`, types in `host-contract.d.ts`); it never builds the parent.

Embed: `<iframe src=".../index.html?lang=en">`. The site announces itself with a `ready` event; the parent talks to it with `postMessage`. Nothing is sent unless the page is embedded (or opened by a window that can receive it).

## Messages (JSON, protocol `nova-templar`, version 1)

| parent → site (`type:'command'`, with an `id`) | reply `data` |
|---|---|
| `ping` | `{protocol, version, siteId, siteVersion}` |
| `getProgress` | **Progress** — `{schema, siteId, siteVersion, lang, last, total, done, percent, complete, units:[{id,kind,done}]}` |
| `getManifest` | **Manifest** — chapters → sections (id, title in the current language, `exercise`, `cues[]`, `route`), lessons, labs, languages, voice availability |
| `getState` / `setState {state}` | **State** — what to store and hand back later (merged, never lowers existing progress) |
| `goto {route}` | open `#/<lang>/home|deck/<id>|learn/<id>|lab/<id>|settings` |
| `setLang {lang}` / `setVoice {on}` | change language / voice switch |
| `reset` | clear learner progress (keeps the language) |

Replies: `{type:'reply', id, ok:true, data}` or `{ok:false, error}`.
Events (site → parent, `type:'event'`): `ready` (with Progress), `progress` (debounced, on any change), `complete` (every unit done), `route` (`{hash, lang}`).

```js
const f = document.querySelector('iframe');
addEventListener('message', (e) => { if (e.source !== f.contentWindow) return; const m = e.data; if (m && m.nova === 'nova-templar' && m.type === 'event' && m.name === 'progress') save(m.data); });
f.contentWindow.postMessage({ nova: 'nova-templar', type: 'command', id: 1, cmd: 'getManifest' }, '*');
```

## Rules

- **Origins.** The site only accepts commands from the window that embeds it. Set `PF.SITE.hostOrigins` in `site.js` (for example `['https://portal.example']`) to accept only those origins and to post only to them; `[]` accepts any embedding parent. A page opened from disk has origin `null`, so outbound messages use `'*'` unless origins are configured.
- **Same page.** The same API exists as `PF.host` (`progress()`, `manifest()`, `getState()`, `setState()`, `goto()`, `setLang()`, `setVoice()`, `reset()`, `on(name, fn)`).
- **Units.** A unit is a deck section (done = opened and read), a lesson (done = marked) or a lab (done = finished). Ids are language-neutral and stable as long as the author does not rename a section.
- **Achievements (optional module).** When the achievements module is installed, Progress also carries `xp` and `achievements[]`, State carries `achievements{id: time}` (merged, the earlier time wins, nothing is removed), and the site emits `achievement.unlocked` `{id, unlockedAt, xp, total}`. Without the module these fields are simply absent. One achievement per chapter / lesson module is made automatically (ids `ch-<chapterId>`, `mod-<moduleId>`), plus the general ones. **Rarity:** a single browser cannot know how common a badge is. The parent counts the `achievements[]` it receives from every learner and sends the shares back with `setAchievementStats {percent:{<id>: 0..100}, learners}`; the site then shows "x% of learners have this" on each badge (and highlights the rare ones). `getAchievements` lists every badge id so the parent knows what to count.
- **Not in the contract:** imported audio and reader notes stay in the learner's browser; the parent gets them only if the learner exports a file in Settings.
- **Out of scope here:** identity, scoring rules, certificates, storage and reporting belong to the parent. The site reports facts (`done`, `percent`, `complete`, `updatedAt`); the parent decides what they mean.
