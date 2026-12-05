# nova-ghost — setup, commands and troubleshooting

Read the part you need: the command table when choosing an action, the pitfalls table when something fails.

## 1. How it works

A Chromium-based browser started with a local debugging port lets an outside program drive its tabs over the Chrome DevTools Protocol (CDP: WebSocket + JSON).

```
assistant (shell) → cdp.mjs (Node) → ws://127.0.0.1:9222 → browser tab
```

The human signs in once in that browser; the assistant then does only what a hand could do. No Selenium, Playwright or driver.

| Needs | Note |
|---|---|
| Chrome, Edge or Chromium | found automatically; `NOVA_GHOST_BROWSER=<path>` to choose one |
| Node.js 18+ | Node 22+ needs nothing else; on older Node `ensure-browser.mjs` installs the `ws` package next to the scripts |

## 2. Start (always through the bootstrap)

```bash
node <skill-dir>/scripts/ensure-browser.mjs [startUrl]
```

Prints JSON: `status` (`ready` = a debug browser was already running · `launched` = a new one was started · `error` + `hint`), the browser, the profile folder and the open tabs.

| Variable | Default | Use |
|---|---|---|
| `CDP_PORT` | `9222` | a second browser (another account) uses another port **and** another profile |
| `NOVA_GHOST_PROFILE` | `~/.nova-ghost/profile-<port>` | the dedicated profile folder — never the everyday profile (current Chrome ignores the debug port on the default profile) |
| `NOVA_GHOST_BROWSER` | auto | path to the browser executable |

Manual start, only if the bootstrap cannot be used: start the browser with `--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1 --user-data-dir=<a dedicated folder>`, then check `curl -s http://127.0.0.1:9222/json/version`.

## 3. Commands — `node <skill-dir>/scripts/cdp.mjs <command>`

Tab selection: `CDP_TAB=<id prefix>` or `CDP_MATCH=<url fragment>`; without either, the first tab. Every command exits non-zero on failure and prints the reason.

| Goal | Command |
|---|---|
| List tabs / open one / close one | `tabs` · `open <url>` · `CDP_TAB=AB12 … close` |
| Where am I (title, URL, viewport, `devicePixelRatio`) | `info` |
| Read the page as text (cheapest way to see) | `text` · `text "<css selector>"` |
| Find a control by its label | `find "Save"` → numbered matches with tag, text, centre coordinates |
| Click a control by its label | `clicktext "Save"` · `clicktext "Save" 2` (second match) |
| Wait for something to appear | `wait "Order saved"` · `wait css=#result 15000` |
| Run JavaScript in the page (may `await`) | `eval "document.title"` · `evalfile query.js` |
| Errors the page logged (script errors, failed loads) | `console` · `console all` |
| Screenshot | `shot s.png` (an old file is removed first, so a failed capture never shows a stale picture) |
| Type at the focus | `type "hello"` · long or special text: `typefile text.txt` |
| Keys | `key Enter` (also Tab, Escape, Backspace, Delete, Space, Home, End, PageUp, PageDown, Arrow*) · `selectall` · `paste` |
| Click / scroll by coordinates | `click 320 240` · `dblclick 320 240` · `scroll 400 400 600` |
| Go to a URL | `navigate https://example.com` |
| Bring the tab to the front (only when needed) | `front` |
| A dialog that was already open | `dialog dismiss` |

Layout at another size, for one command: `CDP_VIEWPORT=390x844 … shot phone.png` (also with `eval` / `text`; the window itself is not resized).

Limits: `CDP_TIMEOUT` (ms per protocol call, default 30000) · `CDP_MAX` (characters printed by `text`/`eval`, default 20000 — narrow the selector instead of raising it).

### JavaScript dialogs (alert / confirm / beforeunload)

Only the session that saw a dialog open can answer it, so `cdp.mjs` answers at once and reports it on stderr:

```
DIALOG confirm "Delete this order?" → dismissed (to accept it, the human approves and you repeat the action with CDP_DIALOG=accept)
```

- Default is **dismiss** (Cancel / stay on the page) — the safe answer. An `alert` has one button and is simply closed.
- To accept: get the human's approval for that specific action, then repeat the command with `CDP_DIALOG=accept`.
- A dialog opened by the page itself *before* a command started blocks every command. `dialog dismiss` cancels it (Chrome cancels a dialog when another tab takes the front; the script opens and closes a blank tab to do that). It cannot be *accepted* through the protocol — the human clicks it.

## 4. Techniques and pitfalls

| Situation | Do |
|---|---|
| Need to see the page | `text` first; a screenshot only for layout, colour, canvases or images |
| Click lands in the wrong place | screenshot pixels ÷ `devicePixelRatio` (`info`) = `click` coordinates; better, use `clicktext` |
| `clicktext` reports several matches | read the list, then pass the number; narrow the text |
| Control is not found | it may be in a cross-origin iframe (not readable by `eval`/`find`): use coordinates and `key` |
| Typing does nothing | the field has no focus: `clicktext` its label or placeholder first, then `selectall` and `type` |
| Rich-text or code editor (React, Monaco, CodeMirror) | click to focus, `selectall`, then `typefile` or `paste` |
| Command times out or the page looks blank | background tabs are throttled: `front`, then retry |
| Everything fails with "a dialog was already open" | `dialog dismiss`, or the human answers it |
| Page has unsaved edits | never `navigate` or reload; a `beforeunload` prompt is dismissed by default, which keeps the edits |
| Dropdowns, pop-overs | usually appended at the end of the DOM: `find` their text after opening them |
| Structured data | a same-origin read-only `fetch` inside `eval` is more reliable than parsing the screen; writes still go through the visible UI |
| Tab id no longer works | ids change when tabs close: `tabs` |
| `cannot reach a debug browser` | run `ensure-browser.mjs`; if the port is taken, set `CDP_PORT` and a matching `NOVA_GHOST_PROFILE` |
| Port never opens | another browser instance already uses that profile: close it, or use another profile folder |
| A managed machine forbids the debug port | ask the administrator; never work around the policy |

## 5. Safety

- The debug port is full control of that browser: bound to `127.0.0.1` only, never forwarded or exposed.
- A dedicated profile keeps the assistant away from everyday accounts. Passwords and MFA are typed by the human.
- Never read, print or store cookies, tokens, passwords or storage contents; never log sensitive request headers.
- Deleting, paying, sending, sharing externally and changing permissions are confirmed with the user first, every time.
- When the work is done, tell the user the debug browser is still open so they can close it.
