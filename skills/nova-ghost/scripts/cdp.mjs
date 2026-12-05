// nova-ghost control script: one browser action per call, over the Chrome DevTools Protocol.
// Usage: node cdp.mjs <command> [args]        (run `node cdp.mjs help` for the list)
// Env:   CDP_PORT (9222) · CDP_TAB=<tab id prefix> or CDP_MATCH=<url fragment> (default: first tab)
//        CDP_TIMEOUT ms per protocol call (30000) · CDP_MAX characters printed by text/eval (20000)
//        CDP_DIALOG=dismiss|accept: what to answer when the action opens a JavaScript dialog (default dismiss = the safe choice)
//        CDP_VIEWPORT=<width>x<height>: lay the page out at this size for this one command (e.g. 390x844), then restore it
import fs from 'fs';

const HELP = `commands:
  tabs                         list tabs: id prefix, title, url
  open <url>                   open a new tab
  close                        close the tab named by CDP_TAB or CDP_MATCH
  info                         title, url, readyState, viewport, devicePixelRatio
  text [css]                   visible text of the page (or of one element)
  find <text>                  visible controls whose label contains <text>
  clicktext <text> [n]         click the n-th match of find (default 1)
  wait <text | css=selector> [ms]   wait until it appears (default 10000)
  console [all]                errors and warnings the page has logged so far (all: every message)
  eval <js> | evalfile <file>  run JavaScript in the page (may await)
  shot <file.png>              screenshot (an old file is removed first)
  click|dblclick <x> <y>       mouse click at CSS-pixel coordinates
  type <text> | typefile <file>   insert text at the focus
  key <Enter|Tab|Escape|Backspace|Delete|Space|Home|End|PageUp|PageDown|Arrow*>
  selectall | paste            Ctrl+A / Ctrl+V
  scroll <x> <y> <deltaY>      mouse wheel
  dialog [dismiss|accept]      close a dialog that was already open (one opened by a command is answered at once: see CDP_DIALOG)
  navigate <url>               load a URL in the tab
  front                        bring the tab and window to the front (only when needed)
env: CDP_TAB=<id prefix> | CDP_MATCH=<url part> pick the tab · CDP_VIEWPORT=390x844 lay the page out at that size for this command
     CDP_DIALOG=accept answer a dialog the action opens · CDP_PORT · CDP_TIMEOUT · CDP_MAX`;

const [, , cmd, ...args] = process.argv;
const PORT = process.env.CDP_PORT || 9222;
let TIMEOUT = Number(process.env.CDP_TIMEOUT) || 30000;
const MAX = Number(process.env.CDP_MAX) || 20000;
const base = `http://127.0.0.1:${PORT}`;
const die = (msg, code = 1) => { console.error(msg); process.exit(code); };
const clip = (s) => (s.length > MAX ? s.slice(0, MAX) + `\n… [${s.length - MAX} more characters; narrow the selector or raise CDP_MAX]` : s);
const need = (n, usage) => { if (args.length < n) die(`usage: node cdp.mjs ${usage}`, 2); };

if (!cmd || cmd === 'help' || cmd === '-h' || cmd === '--help') { console.log(HELP); process.exit(0); }

const http = async (path, init) => {
  try { return await fetch(base + path, { signal: AbortSignal.timeout(5000), ...init }); }
  catch { die(`cannot reach a debug browser on 127.0.0.1:${PORT} — run ensure-browser.mjs first`); }
};
const listPages = async () => (await (await http('/json/list')).json()).filter((p) => p.type === 'page');

if (cmd === 'tabs') {
  console.log(JSON.stringify((await listPages()).map((p) => ({ id: p.id.slice(0, 6), title: p.title, url: p.url })), null, 1));
  process.exit(0);
}
if (cmd === 'open') {
  need(1, 'open <url>');
  const u = encodeURIComponent(args[0]);                    // unencoded, a #fragment never reaches the browser
  let r = await http('/json/new?' + u, { method: 'PUT' });
  if (!r.ok) r = await http('/json/new?' + u);
  if (!r.ok) die('could not open a tab: HTTP ' + r.status);
  const p = await r.json(); console.log(JSON.stringify({ id: p.id.slice(0, 6), url: p.url }));
  process.exit(0);
}

const pages = await listPages();
const T = process.env.CDP_TAB, M = process.env.CDP_MATCH;
const page = T ? pages.find((p) => p.id.startsWith(T)) : M ? pages.find((p) => p.url.includes(M)) : pages[0];
if (!page) die(`no matching tab (${T ? 'CDP_TAB=' + T : M ? 'CDP_MATCH=' + M : 'no tabs open'}) — run: node cdp.mjs tabs`);

let WebSocket = globalThis.WebSocket;                       // built into Node 22+; older Node uses the ws package
if (!WebSocket) { try { const ws = await import('ws'); WebSocket = ws.WebSocket || ws.default; } catch { die('the "ws" package is missing — run ensure-browser.mjs (it installs it)'); } }
if (cmd === 'close') {
  if (!T && !M) die('close needs CDP_TAB or CDP_MATCH, so the wrong tab is never closed', 2);
  await http('/json/close/' + page.id); console.log('closed', page.id.slice(0, 6), page.url); process.exit(0);
}
const sock = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { sock.addEventListener('open', res, { once: true }); sock.addEventListener('error', () => rej(new Error('websocket failed')), { once: true }); }).catch((e) => die(e.message));
let seq = 0; const pending = new Map();
const dialogs = [], logs = [];
const said = (a) => (a.value !== undefined ? (typeof a.value === 'string' ? a.value : JSON.stringify(a.value)) : a.description || a.type);
sock.addEventListener('message', (ev) => {
  const m = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method === 'Page.javascriptDialogOpening') {   // only the session that saw a dialog open can answer it, so answer now
    const accept = m.params.type === 'alert' || process.env.CDP_DIALOG === 'accept';
    dialogs.push({ type: m.params.type, message: m.params.message, answered: accept ? 'accepted' : 'dismissed' });
    sock.send(JSON.stringify({ id: ++seq, method: 'Page.handleJavaScriptDialog', params: { accept } }));
  } else if (m.method === 'Runtime.consoleAPICalled') logs.push({ type: m.params.type, text: m.params.args.map(said).join(' ').slice(0, 500) });
  else if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; logs.push({ type: 'exception', text: String(d.exception?.description || d.text).split('\n').slice(0, 3).join(' | '), at: d.url ? d.url.split('/').pop() + ':' + (d.lineNumber + 1) : undefined }); }
  else if (m.method === 'Log.entryAdded') logs.push({ type: m.params.entry.level, text: m.params.entry.text.slice(0, 300), at: m.params.entry.url || undefined });
});
const send = (method, params = {}, ms = TIMEOUT) => new Promise((res, rej) => {
  const i = ++seq;
  const timer = setTimeout(() => { pending.delete(i); rej(new Error(`${method} timed out after ${ms} ms — the tab may be throttled in the background (run: front) or busy`)); }, ms);
  pending.set(i, (m) => { clearTimeout(timer); m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result); });
  sock.send(JSON.stringify({ id: i, method, params }));
});
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error('page error: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
};
const blocked = (await send('Page.enable', {}, 1500).then(() => false, () => true));   // stalls while a dialog from earlier is open
if (blocked) TIMEOUT = Math.min(TIMEOUT, 5000);
const view = /^(\d+)x(\d+)$/.exec(process.env.CDP_VIEWPORT || '');
if (view && !blocked) { await send('Emulation.setDeviceMetricsOverride', { width: +view[1], height: +view[2], deviceScaleFactor: 1, mobile: false }); await new Promise((r) => setTimeout(r, 400)); }
const show = (v) => console.log(clip(typeof v === 'string' ? v : JSON.stringify(v, null, 1) ?? 'undefined'));

const KEYS = { Enter: [13, '\r'], Tab: [9], Escape: [27], Backspace: [8], Delete: [46], Space: [32, ' '], Home: [36], End: [35], PageUp: [33], PageDown: [34], ArrowLeft: [37], ArrowUp: [38], ArrowRight: [39], ArrowDown: [40] };
const ctrl = async (key, code, vk) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk, modifiers: process.platform === 'darwin' ? 4 : 2 }); };   // Cmd on macOS, Ctrl elsewhere

// Runs in the page: visible controls whose label contains q (open shadow roots included), best match first.
const FIND = `(q, pick) => {
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  const want = norm(q).toLowerCase();
  const all = []; const walk = (root) => { for (const el of root.querySelectorAll('*')) { all.push(el); if (el.shadowRoot) walk(el.shadowRoot); } }; walk(document);
  const seen = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const control = 'a,button,input,select,textarea,label,summary,[onclick],[tabindex],' + ['button', 'link', 'tab', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'checkbox', 'radio', 'switch', 'treeitem', 'combobox', 'textbox', 'searchbox'].map((r) => '[role=' + r + ']').join(',');
  const field = (el) => /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(button|submit|reset)$/.test(el.type);
  const names = (el) => (field(el)   // a form field is known by its label, placeholder or name, not by what is typed in it
    ? [el.getAttribute('aria-label'), ...[...(el.labels || [])].map((l) => l.innerText), el.placeholder, el.getAttribute('title'), el.name]
    : [el.getAttribute('aria-label'), el.tagName === 'INPUT' ? el.value : el.innerText || el.textContent, el.getAttribute('title')]).map(norm).filter(Boolean);
  const label = (el) => { const n = names(el); return n.find((s) => s.toLowerCase().includes(want)) || n[0] || ''; };
  const own = (el) => norm([...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join(' '));
  let hits = all.filter((el) => el.matches(control) && seen(el)).map((el) => ({ el, t: label(el) })).filter((h) => h.t.length <= 200 && h.t.toLowerCase().includes(want));
  if (!hits.length) hits = all.filter((el) => seen(el) && own(el).toLowerCase().includes(want)).map((el) => ({ el, t: own(el) }));
  hits = hits.filter((h) => !hits.some((o) => o !== h && h.el.contains(o.el) && o.el.matches(control)));   // keep the innermost control
  hits.sort((a, b) => (b.t.toLowerCase() === want) - (a.t.toLowerCase() === want) || a.t.length - b.t.length);
  const out = hits.slice(0, 20).map((h, i) => { const r = h.el.getBoundingClientRect(); return { n: i + 1, tag: h.el.tagName.toLowerCase(), role: h.el.getAttribute('role') || undefined, text: h.t.slice(0, 80), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), disabled: h.el.disabled || h.el.getAttribute('aria-disabled') === 'true' || undefined }; });
  if (!pick) return { matches: hits.length, shown: out };
  const h = hits[pick - 1]; if (!h) return { clicked: false, matches: hits.length, shown: out };
  if (out[pick - 1].disabled) return { clicked: false, reason: 'the control is disabled', target: out[pick - 1] };
  h.el.scrollIntoView({ block: 'center', inline: 'center' }); if (h.el.focus) h.el.focus(); h.el.click();
  return { clicked: true, matches: hits.length, target: out[pick - 1] };
}`;

let code = 0;
try {
  if (cmd === 'eval' || cmd === 'evalfile') {
    need(1, `${cmd} <${cmd === 'eval' ? 'js' : 'file'}>`);
    show(await evaluate(cmd === 'eval' ? args[0] : fs.readFileSync(args[0], 'utf8')));
  } else if (cmd === 'info') {
    show(await evaluate(`({ title: document.title, url: location.href, readyState: document.readyState, viewport: innerWidth + 'x' + innerHeight, devicePixelRatio, visible: document.visibilityState })`));
  } else if (cmd === 'text') {
    const v = await evaluate(`(() => { const el = ${args[0] ? `document.querySelector(${JSON.stringify(args[0])})` : 'document.body'}; return el ? el.innerText : null; })()`);
    if (v === null) { console.error('no element matches ' + args[0]); code = 1; } else show(v.replace(/\n{3,}/g, '\n\n').trim());
  } else if (cmd === 'find' || cmd === 'clicktext') {
    need(1, `${cmd} <text>${cmd === 'clicktext' ? ' [n]' : ''}`);
    const r = await evaluate(`(${FIND})(${JSON.stringify(args[0])}, ${cmd === 'clicktext' ? Number(args[1]) || 1 : 0})`);
    show(r); if (r.clicked === false || (cmd === 'find' && !r.matches)) code = 1;
  } else if (cmd === 'wait') {
    need(1, 'wait <text | css=selector> [ms]');
    const css = args[0].startsWith('css=') ? args[0].slice(4) : null, ms = Number(args[1]) || 10000, t0 = Date.now();
    const probe = css ? `!!document.querySelector(${JSON.stringify(css)})` : `document.body.innerText.toLowerCase().includes(${JSON.stringify(args[0].toLowerCase())})`;
    let ok = false;
    while (!(ok = await evaluate(probe).catch(() => false)) && Date.now() - t0 < ms) await new Promise((r) => setTimeout(r, 250));   // a probe fails while the page is changing: keep waiting
    console.log(JSON.stringify({ found: ok, waited_ms: Date.now() - t0 })); if (!ok) code = 1;
  } else if (cmd === 'console') {
    // The browser keeps what a page logged and replays it when these domains are switched on.
    await send('Runtime.enable'); await send('Log.enable'); await new Promise((r) => setTimeout(r, 500));
    const rows = args[0] === 'all' ? logs : logs.filter((l) => /^(error|warning|assert|exception)$/.test(l.type));
    show(rows.length ? rows.slice(-100) : (args[0] === 'all' ? 'the page has logged nothing' : 'no errors or warnings'));
  } else if (cmd === 'shot') {
    need(1, 'shot <file.png>');
    fs.rmSync(args[0], { force: true });                    // a failed capture must not leave a stale picture behind
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(args[0], Buffer.from(r.data, 'base64')); console.log('saved', args[0]);
  } else if (cmd === 'click' || cmd === 'dblclick') {
    need(2, `${cmd} <x> <y>`);
    const [x, y] = args.map(Number), n = cmd === 'dblclick' ? 2 : 1;
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    for (let c = 1; c <= n; c++) for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: c });
    console.log(cmd, x, y);
  } else if (cmd === 'type') { need(1, 'type <text>'); await send('Input.insertText', { text: args[0] }); console.log('typed'); }
  else if (cmd === 'typefile') { need(1, 'typefile <file>'); await send('Input.insertText', { text: fs.readFileSync(args[0], 'utf8') }); console.log('typed file'); }
  else if (cmd === 'key') {
    need(1, 'key <name>');
    const k = KEYS[args[0]]; if (!k) throw new Error('unknown key ' + args[0] + ' — one of: ' + Object.keys(KEYS).join(', '));
    const key = args[0] === 'Space' ? ' ' : args[0];
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: args[0], windowsVirtualKeyCode: k[0], ...(k[1] ? { text: k[1] } : {}) });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: args[0], windowsVirtualKeyCode: k[0] });
    console.log('key', args[0]);
  } else if (cmd === 'selectall') { await ctrl('a', 'KeyA', 65); console.log('selectall'); }
  else if (cmd === 'paste') { await ctrl('v', 'KeyV', 86); console.log('paste'); }
  else if (cmd === 'scroll') {
    need(3, 'scroll <x> <y> <deltaY>');
    const [x, y, dy] = args.map(Number);
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy }); console.log('scrolled', dy);
  } else if (cmd === 'dialog') {
    // A dialog that was open before this call belongs to no session: the protocol cannot answer it. Chrome cancels it when another tab takes the front.
    if (!blocked) console.log('no dialog is open');
    else if (args[0] === 'accept') throw new Error('this dialog was open before the command started, so it can only be accepted in the browser window by the human (or cancel it with: dialog dismiss)');
    else {
      sock.close();                                         // an attached session keeps the dialog alive
      const r = await http('/json/new?about:blank', { method: 'PUT' }); const tmp = r.ok ? await r.json() : null;
      await new Promise((res) => setTimeout(res, 800));
      const probe = new WebSocket(page.webSocketDebuggerUrl);
      const free = await new Promise((res) => {
        const timer = setTimeout(() => res(false), 3000);
        probe.addEventListener('open', () => probe.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: '1' } })), { once: true });
        probe.addEventListener('message', () => { clearTimeout(timer); res(true); }, { once: true });
        probe.addEventListener('error', () => { clearTimeout(timer); res(false); }, { once: true });
      });
      probe.close();
      if (tmp) await http('/json/close/' + tmp.id); await http('/json/activate/' + page.id);
      if (!free) throw new Error('the dialog is still open: close it in the browser window');
      console.log('dialog dismissed');
    }
  } else if (cmd === 'navigate') { need(1, 'navigate <url>'); const r = await send('Page.navigate', { url: args[0] }); if (r.errorText) throw new Error('navigation failed: ' + r.errorText); console.log('navigated'); }
  else if (cmd === 'front') { await send('Page.bringToFront'); console.log('brought to front'); }
  else { console.error(`unknown command "${cmd}"\n${HELP}`); code = 2; }
} catch (e) { console.error('ERR', e.message + (blocked && cmd !== 'dialog' ? ' — a dialog was already open in this tab: run `dialog dismiss`, or let the human answer it' : '')); code = 1; }
if (view && !blocked) await send('Emulation.clearDeviceMetricsOverride', {}, 3000).catch(() => {});
for (const d of dialogs) console.error(`DIALOG ${d.type} "${d.message}" → ${d.answered}` + (d.answered === 'dismissed' ? ' (to accept it, the human approves and you repeat the action with CDP_DIALOG=accept)' : ''));
sock.close();
process.exit(code);
