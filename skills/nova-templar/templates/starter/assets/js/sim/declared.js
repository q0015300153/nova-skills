/* Declared practice: a simulated application described as DATA, with no code. PF.sim.declare(def).
 *
 * Meant for authors (and simple AI models) that cannot write an app file by hand. scripts/lesson.mjs writes these calls from the
 * ```practice blocks of lesson.md; a call can also be written by hand in assets/js/sim/labs.js.
 *
 *   def = { id, title, minutes?, window, start?, screens, dialogs?, steps }
 *   window  = { kind: 'browser' | 'app' | 'phone' | 'terminal' | 'plain', url?, title?, tabs?, menu?, accent?, bg?, panel?, text?, font? }
 *   screens = { '<name>': [part…]  |  { side: [part…], top: [part…], main: [part…], aside: [part…] } }
 *   dialogs = { '<name>': [part…] }                       opened by "open": '<name>'; a × that closes it is added
 *   shared  = { side: [part…], top: [part…] }             regions every screen has (a screen that gives its own wins; false leaves one out)
 *   A button, menu item or row whose label IS the name of a screen or dialog leads there without writing "goto" / "open".
 *
 *   part (an object with ONE of these keys; a plain string is a paragraph, 'space' pushes what follows to the right):
 *     text · heading · banner (+kind: info|ok|warn|bad) · badge · empty · image (+alt) · note  (a teaching note, NOT real UI; it is translated)
 *     button (+primary) · nav: [item…] · menu: [item…] · tabs: [item…]  or  tabs: { '<tab>': [part…], … }  (tabs with their own content)
 *     toggle (+desc, on) · check (+on) · select (+options, value) · input (+placeholder, value)
 *     list: [row…]  row = 'title' | { title, sub?, meta?, unread?, avatar? }
 *     table: { cols: [..], rows: [[..] | { cells: [..], …action }] }      sheet: { cols, rows }      tree: ['file', { label, items: […], open? }]
 *     chat: [['me' | 'ai' | 'sys', 'text']…]      composer: '<placeholder>' (+send: 'Send', reply: 'what the AI answers')
 *     code: 'text' (+title, highlight: [line…])      terminal: ['$ command', 'output'…] (+commands: { 'git status': ['output'…] })
 *     row: [part…] (a toolbar row)      card: 'title' (+parts: [part…])
 *   Any part may carry  when: '<condition>'  (shown only then)  and  unless: … (the opposite).
 *   condition = '<label>' (it was used / has a value) · '<label> = <value>' · != · > · >= · < · <= (numbers) · contains · is empty · is not empty
 *               two or more joined with  and  /  or  ("and" binds tighter):  'Days > 5 and Type = Annual'
 *   A text, heading, banner, badge, toast or error may show a value: 'Total: {Quantity * Price}' · 'Hello {Name}' (+ - * / between labels and numbers).
 *   Anything clickable (button, nav / menu / tab item, list or table row, tree node) may carry an action:
 *     goto: '<screen>' · open: '<dialog>' · close: true · toast: 'message' · set: { '<label>': value }
 *   and rules, read in order, the first whose condition holds decides what the click does:
 *     rules: [ { if: 'Amount is empty', error: 'Enter the amount' },      the click is refused and the message is shown
 *              { if: 'Amount > 5000', goto: 'Needs approval' } ]          this action happens in place of the usual one
 *   A clickable thing with no action that no step uses is drawn like the real one but answers "not part of this practice".
 *
 *   step = { title, say?, ok? } plus ONE of  (with none of them the learner only reads the step and presses "Got it")
 *     click: '<label>'   ·   set: '<label>', to: 'on' | 'off' | '<value>'   ·   type: '<label>', text: 'what to type'
 *     choose: '<label>', option: '<option>'   ·   run: '<command>'   ·   ask: 'question', answers: ['wrong', '*right', 'wrong'], wrong?: 'hint'
 *   A step names a control by the label the learner sees; '<screen> > <label>' when the same label is on two screens (or give the part an "id").
 *
 * What to highlight next is worked out from the screens: when the control of the current step is on another screen, in a dialog or
 * behind a tab, the thing that leads there is highlighted. declared.play(def) plays a practice without a browser (used by lesson.mjs).
 * Learner-facing words come from the locale (sim.labs.<id>…): title, steps.<stepId>.{title, desc, ok, wrong, a1…}, notes.n<k>. */
(function () {
  'use strict';
  const PF = window.PF;
  const S = (PF.sim = PF.sim || {});
  const D = (S.declared = { defs: {} });
  const FRAMES = ['browser', 'app', 'phone', 'terminal', 'plain'];
  const KINDS = ['text', 'heading', 'button', 'nav', 'tabs', 'menu', 'toggle', 'check', 'select', 'input', 'list', 'table', 'chat', 'composer', 'code', 'terminal', 'sheet', 'tree', 'banner', 'badge', 'note', 'empty', 'row', 'card', 'space', 'image'];
  const ACTIONS = ['goto', 'open', 'close', 'toast', 'set', 'off'];
  const SKIN = ['accent', 'bg', 'panel', 'text', 'line', 'radius', 'font', 'ink', 'side'];
  const VALUE = { toggle: 1, check: 1, select: 1, input: 1, terminal: 1 };
  const WORDS = ['text', 'heading', 'empty', 'banner', 'badge', 'note'];
  // Other words small models use for the action of a step.
  const VERBS = { press: 'click', tap: 'click', push: 'click', select: 'choose', pick: 'choose', fill: 'type', input: 'type', enter: 'type', write: 'type', toggle: 'set', check: 'set', switch: 'set', command: 'run' };
  const str = (x) => (x == null ? '' : String(x));
  const low = (x) => str(x).trim().toLowerCase();
  const arr = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);
  const onoff = (x) => (x === true || /^(on|true|yes|1|checked|ticked|enabled)$/i.test(str(x).trim()) ? true : x === false || /^(off|false|no|0|unchecked|unticked|disabled)$/i.test(str(x).trim()) ? false : null);
  const num = (x) => { const t = str(x).replace(/[^0-9.-]/g, ''); return t === '' || isNaN(+t) ? NaN : +t; };
  const tot = (o, ts) => ts.reduce((n, t) => n + (o[t] || 0), 0);
  // "{Label}" in a text on the screen shows what that control holds now; "{Price * Quantity}" and "{Subtotal + 60}" are worked out (+ - * /).
  const BRACE = /\{([^{}\n]{1,80})\}/g;
  const worked = (def, v, body) => {
    const whole = def.names[low(body)];
    if (whole) return str(v[whole]).trim() || '—';
    const bits = str(body).trim().split(/\s+([+\-*\/×÷])\s+/), ns = [];
    if (bits.length < 3) return null;
    for (let i = 0; i < bits.length; i += 2) { const s = bits[i].trim(), t = def.names[low(s)]; if (t) ns.push(num(v[t])); else if (/^-?\d[\d,]*(\.\d+)?$/.test(s)) ns.push(+s.replace(/,/g, '')); else return null; }
    if (ns.some(isNaN)) return '—';
    const sum = [ns[0]], sign = [];
    for (let i = 1; i < bits.length; i += 2) { const op = bits[i], b = ns[(i + 1) / 2]; if (op === '*' || op === '×') sum[sum.length - 1] *= b; else if (op === '/' || op === '÷') sum[sum.length - 1] /= b; else { sign.push(op === '+' ? 1 : -1); sum.push(b); } }
    const r = sum.slice(1).reduce((a, b, i) => a + sign[i] * b, sum[0]);
    return isFinite(r) ? (Math.round(r * 100) / 100).toLocaleString('en-US') : '—';
  };
  const fill = (def, v, text) => (def.names && str(text).includes('{') ? str(text).replace(BRACE, (all, body) => { const r = worked(def, v, body); return r == null ? all : r; }) : str(text));
  D.KINDS = KINDS;

  /** Check a definition and turn it into the form the player uses. Returns { def, errors: [text…], text: learner-facing words }. */
  D.normalize = function (raw) {
    raw = raw || {};
    const errors = [], err = (m) => errors.push(m);
    const def = { id: str(raw.id), minutes: +raw.minutes || 3, window: {}, screens: {}, dialogs: {}, ctl: {}, steps: [], notes: [], init: {}, names: {}, adv: [], start: null };
    const text = { title: str(raw.title), steps: {}, notes: {} };
    if (!/^[A-Za-z][\w-]*$/.test(def.id)) err('"id" must be a short name of letters, digits and "-" (got "' + def.id + '")');
    if (!text.title) err('add "title": what the learner practises, in a few words');
    const w = typeof raw.window === 'string' ? { kind: raw.window.trim().split(/\s+/)[0], url: raw.window.trim().split(/\s+/)[1] } : Object.assign({}, raw.window);
    if (!w.kind) w.kind = 'browser';
    if (!FRAMES.includes(w.kind)) { err('window "kind" is "' + w.kind + '": use one of ' + FRAMES.join(', ')); w.kind = 'plain'; }
    w.skin = Object.assign({}, w.skin); SKIN.forEach((k) => { if (w[k]) w.skin[k] = w[k]; });
    def.window = w;

    const byLabel = {}, conds = [], said = [], named = new Set([...Object.keys(raw.screens || {}), ...Object.keys(raw.dialogs || {})]);
    let auto = 0;
    const aka = {}, optsOf = {}, refs = new Set(); let condText = '';
    arr(raw.steps).forEach((s) => { if (s && typeof s === 'object') Object.keys(s).forEach((k) => { if (k === 'click' || k === 'set' || k === 'type' || k === 'choose' || k === 'run' || VERBS[k]) { const v = s[k] && typeof s[k] === 'object' ? s[k].label : s[k]; if (typeof v === 'string') refs.add(low(v.split('>').pop())); } }); });
    (function scan(o) { if (Array.isArray(o)) o.forEach(scan); else if (o && typeof o === 'object') Object.keys(o).forEach((k) => { if ((k === 'if' || k === 'when' || k === 'unless') && typeof o[k] === 'string') condText += ' ' + low(o[k]); else scan(o[k]); }); })([raw.screens, raw.dialogs, raw.shared]);
    const addCtl = (kind, label, where, src, extra) => {
      label = str(label).trim(); src = src || {};
      let t = str(src.id).trim() || label || kind + ' ' + (++auto);
      t = t.replace(/["\\[\]]/g, '');   // a key is used inside a selector
      if (def.ctl[t]) t = where + ' > ' + (label || kind);
      if (def.ctl[t]) { let k = 2; while (def.ctl[t + ' #' + k]) k++; t = t + ' #' + k; }
      const pick = (o) => { const a = {}; ACTIONS.forEach((k) => { if (o[k] != null && o[k] !== false) a[k] = o[k]; }); return a; };
      const act = pick(src), rules = arr(src.rules != null ? src.rules : src.rule).map((r) => (r && typeof r === 'object' ? { src: r, error: str(r.error).trim() ? str(r.error) : str(r.say).trim() ? str(r.say) : null, act: pick(r) } : { src: {} }));
      const c = (def.ctl[t] = Object.assign({ t, kind, label, where, act, rules, live: !!VALUE[kind] }, extra));
      if (label) (byLabel[low(label)] = byLabel[low(label)] || []).push(t);
      if (src.aka) (aka[low(src.aka)] = aka[low(src.aka)] || []).push(t);
      return c;
    };
    const items = (list, kind, where) => arr(list).map((it) => {
      if (it === '---' || (it && it.sep)) return { sep: true };
      if (it && it.head) return { head: str(it.head) };
      const o = typeof it === 'object' && it ? it : { label: it };
      return { c: addCtl(kind, o.label != null ? o.label : o.title, where, o), icon: o.icon, badge: o.badge };
    });
    const grid = (v, p) => {   // { cols, rows } or [[header…], [row…]…]
      const g = Array.isArray(v) ? { cols: v[0], rows: v.slice(1) } : Object.assign({}, v);
      if (!g.cols && p.cols) { g.cols = p.cols; g.rows = p.rows; }
      // Also read: "columns" / "headers", a column written as { "title": … }, a row written as { "<column>": value }.
      const cols = arr(g.cols || g.columns || g.headers || g.header).map((c) => str(c && typeof c === 'object' ? (c.title != null ? c.title : c.label != null ? c.label : c.name) : c));
      return { cols, rows: arr(g.rows).map((r) => (r && typeof r === 'object' && !Array.isArray(r) && r.cells == null && cols.some((c) => r[c] !== undefined) ? Object.assign({}, r, { cells: cols.map((c) => r[c]) }) : r)) };
    };
    // A tree is read in every way it is commonly written: "file", { label, items }, { "Folder": [ … ] }, or a list right after a name.
    const nodes = (list, where) => {
      const out = [];
      arr(list).forEach((x) => {
        if (Array.isArray(x)) { const last = out[out.length - 1]; if (last) last.kids = (last.kids || []).concat(nodes(x, where)); else out.push(...nodes(x, where)); return; }
        let o = typeof x === 'object' && x ? x : { label: x };
        const ks = Object.keys(o);
        if (ks.length === 1 && Array.isArray(o[ks[0]]) && !['items', 'kids', 'children'].includes(ks[0])) o = { label: ks[0], items: o[ks[0]] };
        const kids = o.items || o.kids || o.children;
        out.push({ c: addCtl('node', o.label != null ? o.label : o.folder != null ? o.folder : o.name, where, o), icon: o.icon, open: o.open !== false, kids: kids ? nodes(kids, where) : null });
      });
      return out;
    };
    const walk = (parts, where) => arr(parts).map((p) => {
      if (typeof p === 'string') p = p === 'space' ? { space: true } : { text: p };
      if (!p || typeof p !== 'object') return null;
      let kind = KINDS.find((k) => p[k] !== undefined);
      const named = [p.type, p.kind, p.component].find((x) => KINDS.includes(x));
      if (!kind || (kind === 'text' && named && named !== 'text')) {
        // Two other ways small models write a part: wrapped in one more key ({ "data": { "table": … } }), or with its kind as a value ({ "type": "button", "label": "Save" }).
        const ks = Object.keys(p), inner = ks.length === 1 && p[ks[0]] && typeof p[ks[0]] === 'object' && !Array.isArray(p[ks[0]]) ? p[ks[0]] : null;
        const innerNamed = inner && !named ? [inner.type, inner.kind, inner.component].find((x) => KINDS.includes(x)) : null;
        if (inner && KINDS.some((k) => inner[k] !== undefined)) p = inner;
        else if (innerNamed) { const words = [inner.label, inner.text, inner.title, inner.name].find((x) => x != null); p = Object.assign({}, inner, { [innerNamed]: words != null ? words : inner }); delete p.type; if (innerNamed !== 'text') delete p.text; }
        else if (named) { const words = [p.label, p.text, p.title, p.name].find((x) => x != null); p = Object.assign({}, p, { [named]: words != null ? words : p }); delete p.type; if (named !== 'text') delete p.text; }
        kind = KINDS.find((k) => p[k] !== undefined);
      }
      if (!kind) { err(where + ': a part needs one of these keys: ' + KINDS.join(', ') + ' (got ' + JSON.stringify(p).slice(0, 70) + ')'); return null; }
      if ((kind === 'input' || kind === 'select') && typeof p.label === 'string' && p.label.trim() && typeof p[kind] !== 'object' && low(p.label) !== low(p[kind])) {
        const other = str(p[kind]).trim(), opts = kind === 'select' && Array.isArray(p.options) && p.options.length ? p.options.map((o) => low(o && typeof o === 'object' ? o.label : o)) : null;
        const code = other && !/^[\d.,\s]+$/.test(other) && (opts ? !opts.includes(low(other)) : refs.has(low(other)) || (other.length > 1 && condText.includes(low(other))));
        p = Object.assign({}, p, { [kind]: p.label }, code ? { aka: other } : { value: p.value != null ? p.value : p[kind] });
      }
      if ((kind === 'input' || kind === 'select') && p.value == null) { const held = [p.default, p.selected, p.initial].find((x) => x != null && typeof x !== 'object'); if (held != null) p = Object.assign({}, p, { value: held }); }
      let v = p[kind]; const n = { k: kind };
      if (v && typeof v === 'object' && !Array.isArray(v) && WORDS.includes(kind)) { p = Object.assign({}, v, p); v = v.text != null ? v.text : v.label != null ? v.label : v.title != null ? v.title : ''; }
      if (WORDS.includes(kind) && str(v).trim()) said.push([str(v).trim(), where]);
      if (p.when != null) conds.push([n, 'when', p.when, where]);
      if (p.unless != null) conds.push([n, 'unless', p.unless, where]);
      if (kind === 'text' || kind === 'heading' || kind === 'empty') n.text = str(v);
      else if (kind === 'banner' || kind === 'badge') { n.text = str(v); n.tone = str(p.kind || p.tone) || null; }
      else if (kind === 'note') { n.n = def.notes.push(str(v)) - 1; text.notes['n' + n.n] = str(v); }
      else if (kind === 'image') { n.src = str(v); n.alt = str(p.alt); }
      else if (kind === 'button') { n.c = addCtl('button', v, where, p); n.primary = !!p.primary; }
      else if (kind === 'nav' || kind === 'menu') { n.items = items(v, 'item', where); n.current = p.current; }
      else if (kind === 'tabs') {
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          n.tabsId = where + ' /tabs ' + (++auto); n.first = Object.keys(v)[0]; n.panels = {};
          n.items = Object.keys(v).map((name) => ({ c: addCtl('item', name, where, {}, { tabOf: n.tabsId }) }));
          n.items.forEach((it) => { it.c.act.tab = [n.tabsId, it.c.label]; });
          Object.keys(v).forEach((name) => { n.panels[name] = walk(v[name], where); });
        } else { n.items = items(v, 'item', where); n.current = p.current; }
      }
      else if (kind === 'toggle' || kind === 'check') { n.c = addCtl(kind, v, where, p); n.desc = str(p.desc); def.init[n.c.t] = onoff(p.on) === true; delete n.c.act.off; }
      else if (kind === 'select') { n.c = addCtl('select', v, where, p); n.options = arr(p.options).map(str); optsOf[n.c.t] = n.options; def.init[n.c.t] = p.value != null ? str(p.value) : n.options[0] || ''; n.fixed = p.value != null; }
      else if (kind === 'input') { n.c = addCtl('input', v, where, p); n.placeholder = str(p.placeholder); n.hint = str(p.hint); def.init[n.c.t] = str(p.value); }
      else if (kind === 'list') n.rows = arr(v).map((r) => { const o = typeof r === 'object' && r ? r : { title: r }; return { c: addCtl('row', o.title, where, o), sub: o.sub, meta: o.meta, unread: !!o.unread, avatar: o.avatar, icon: o.icon }; });
      else if (kind === 'table') { const g = grid(v, p); n.cols = g.cols; n.rows = g.rows.map((r) => { const o = Array.isArray(r) ? { cells: r } : r || {}; const cells = arr(o.cells).map(str); return { c: addCtl('row', cells[0], where, o), cells }; }); }
      else if (kind === 'sheet') { const g = grid(v, p); n.cols = g.cols; n.rows = g.rows.map((r) => arr(r).map(str)); }
      else if (kind === 'tree') n.nodes = nodes(v, where);
      else if (kind === 'chat') n.msgs = arr(v).map((m) => { const o = Array.isArray(m) ? { who: m[0], text: m[1] } : typeof m === 'object' && m ? m : { who: 'ai', text: m }; const who = low(o.who); return { who: /^(me|user|you)$/.test(who) ? 'me' : /^sys/.test(who) ? 'sys' : 'ai', text: str(o.text), name: o.name }; }), n.chatId = where;
      else if (kind === 'composer') {
        n.placeholder = str(v === true ? '' : v);
        n.c = addCtl('input', p.label || n.placeholder || 'Message', where, { id: p.id }); def.init[n.c.t] = '';
        n.send = addCtl('send', p.send || 'Send', where, { id: p.sendId }, { input: n.c.t, reply: str(p.reply), chat: where }); n.send.live = true; n.sendLabel = p.send ? str(p.send) : '↑';
      }
      else if (kind === 'code') { n.text = str(v); n.title = p.title; n.hi = arr(p.highlight || p.hi); }
      else if (kind === 'terminal') {
        n.lines = arr(v).map((s) => (/^\$\s/.test(str(s)) ? { k: 'cmd', text: str(s).slice(2) } : { k: 'out', text: str(s) })); n.prompt = p.prompt || '$';
        if (p.commands) { const cmds = {}; Object.keys(p.commands).forEach((k) => { cmds[k.trim()] = arr(p.commands[k]).map(str); }); n.c = addCtl('terminal', '', where, { id: p.id || 'terminal' }, { commands: cmds }); }
      }
      else if (kind === 'row') n.parts = walk(v, where);
      else if (kind === 'card') { n.title = v === true ? '' : str(v); n.parts = walk(p.parts, where); }
      return n;
    }).filter(Boolean);

    const shared = raw.shared && typeof raw.shared === 'object' ? raw.shared : {};
    Object.keys(raw.screens || {}).forEach((name) => {
      const s = raw.screens[name]; let o = Array.isArray(s) || typeof s === 'string' ? { main: s } : s || {};
      // Other names for the four regions (a dialog has "parts", so a screen is often written that way too).
      const OTHER = { parts: 'main', content: 'main', body: 'main', center: 'main', items: 'main', left: 'side', sidebar: 'side', nav: 'side', header: 'top', toolbar: 'top', right: 'aside', panel: 'aside' };
      Object.keys(o).forEach((k) => { const to = OTHER[low(k)]; if (to && Array.isArray(o[k]) && (o[to] === undefined || Array.isArray(o[to]))) { o = Object.assign({}, o, { [to]: (o[to] || []).concat(o[k]) }); delete o[k]; } });
      ['title', 'name', 'label', 'id', 'url'].forEach((k) => { if (typeof o[k] === 'string') { o = Object.assign({}, o); delete o[k]; } });   // a caption of the screen, not a region
      const extra = Object.keys(o).filter((k) => !['side', 'top', 'main', 'aside'].includes(k));
      if (extra.length) err('screen "' + name + '": unknown region "' + extra[0] + '". A screen is a list of parts, or { side, top, main, aside }');
      // A region the screen does not give comes from "shared". So does one given as an empty list (small models write "side": [] as filler); false leaves it out.
      const part = (r) => walk(o[r] !== undefined && !(Array.isArray(o[r]) && !o[r].length) ? o[r] : shared[r], name);
      def.screens[name] = { side: part('side'), top: part('top'), main: part('main'), aside: part('aside') };
    });
    const twin = {};
    Object.keys(raw.dialogs || {}).forEach((name) => {
      const d = raw.dialogs[name], o = Array.isArray(d) ? { parts: d } : d || {};
      // A dialog named like a screen: both are kept. "open" means the dialog, "goto" the screen.
      const dn = def.screens[name] ? name + ' (dialog)' : name;
      if (dn !== name) { twin[name] = dn; named.add(dn); def.adv.push('"' + name + '" is both a screen and a dialog. "open": "' + name + '" shows the dialog and "goto": "' + name + '" the screen; give them different names to be sure'); }
      def.dialogs[dn] = { title: str(o.title || name), parts: walk(o.parts, dn), close: addCtl('close', '', dn, { id: '× ' + dn, close: true }) };
    });
    const screens = Object.keys(def.screens), dialogs = Object.keys(def.dialogs);
    if (!screens.length) err('add "screens": at least one screen, e.g. "screens": { "Home": [ { "heading": "Inbox" }, { "button": "New" } ] }');
    def.start = raw.start != null ? str(raw.start) : screens[0] || '';
    if (screens.length && !def.screens[def.start]) { err('"start" is "' + def.start + '" but the screens are: ' + screens.join(', ')); def.start = screens[0]; }

    const near = (ref) => { const all = [...new Set(Object.values(def.ctl).map((c) => c.label).filter(Boolean))]; const hit = all.filter((l) => low(l).includes(low(ref)) || low(ref).includes(low(l))); return ' Labels on the screens: ' + (hit.length ? hit : all).slice(0, 12).map((l) => '"' + l + '"').join(', '); };
    const sig = (t) => (VALUE[def.ctl[t].kind] ? def.ctl[t].kind : 'press') + JSON.stringify([def.ctl[t].act, def.ctl[t].rules]);
    const find = (ref, what, many) => {
      ref = str(ref).trim();
      const m = byLabel[low(ref)] || aka[low(ref)] || [];
      if (def.ctl[ref] && !(many && m.length > 1)) return ref;
      if (m.length === 1) return m[0];
      if (m.length > 1 && many) { const live = m.filter((t) => def.ctl[t].live), pool = live.length ? live : m; if (pool.every((t) => sig(t) === sig(pool[0]))) return pool; }
      if (m.length > 1) { err(what + ': "' + ref + '" is on more than one screen and does not do the same thing on each (' + [...new Set(m.map((t) => def.ctl[t].where))].join(', ') + '). Write "<screen> > ' + ref + '", e.g. "' + def.ctl[m[0]].where + ' > ' + ref + '"'); return m[0]; }
      const k = Object.keys(def.ctl).find((t) => low(def.ctl[t].where + ' > ' + def.ctl[t].label) === low(ref).replace(/\s*>\s*/, ' > '));
      if (k) return k;
      const place = [...named].find((x) => low(x) === low(ref));
      if (place) { const opener = Object.values(def.ctl).find((c) => c.act.goto === place || c.act.open === place); err(what + ': "' + place + '" is a ' + (def.screens[place] ? 'screen' : 'dialog') + ', not something to press. ' + (opener ? 'Name what opens it: "' + opener.label + '"' : 'Nothing opens it yet: add "' + (def.screens[place] ? 'goto' : 'open') + '": "' + place + '" to a button or menu item, then name that button in the step')); return null; }
      // "Menu > Item", or a screen named by what its menu item says: the last name is the thing to press.
      if (ref.includes('>')) return find(ref.slice(ref.lastIndexOf('>') + 1), what, many);
      err(what + ': nothing on the screens is labelled "' + ref + '".' + near(ref));
      return null;
    };
    // A condition: "<label>", or "<label> <sign> <value>". The label may itself hold a sign ("Settings > Amount"), so the split that leaves a known label wins.
    const known = (ref) => { ref = str(ref).trim(); return !!(def.ctl[ref] || (byLabel[low(ref)] || []).length || (aka[low(ref)] || []).length || Object.keys(def.ctl).some((t) => low(def.ctl[t].where + ' > ' + def.ctl[t].label) === low(ref).replace(/\s*>\s*/, ' > '))); };
    const cutsOf = (e) => {
      const re = /\s*(>=|<=|!=|<>|==|=|>|<|≥|≤|≠)\s*|\s+(is\s+not|isn't|is|contains|has)\s+/gi, cuts = [];
      let m;
      while ((m = re.exec(e))) cuts.push({ left: e.slice(0, m.index), op: low(m[1] || m[2]).replace(/\s+/g, ' '), val: e.slice(re.lastIndex).trim().replace(/^["']|["']$/g, '') });
      return cuts;
    };
    // Several conditions in one: "A > 5 and B = Travel", "A is empty or B is empty" ("and" binds tighter than "or").
    // A label or a value may itself hold such a word ("Terms and conditions"): a piece that names nothing known is joined to its neighbour.
    const cond = (expr, what) => {
      const e = str(expr).trim(), bits = known(e) ? [e] : e.split(/(\s+(?:and|or|&&|\|\||且|並且|而且|或|或者)\s+)/i), ok = (x) => known(x) || cutsOf(x).some((c) => known(c.left)), leaves = [];
      for (let i = 0; i < bits.length; i += 2) {
        let j = i, text = bits[i];
        while (!ok(text) && j + 2 < bits.length) { j += 2; text += bits[j - 1] + bits[j]; }
        const or = i > 0 && /or|\|\||或/i.test(bits[i - 1]);
        if (ok(text)) { leaves.push({ text, or }); i = j; }
        else if (leaves.length && !cutsOf(bits[i]).length) leaves[leaves.length - 1].text += bits[i - 1] + bits[i];
        else leaves.push({ text: bits[i], or });
      }
      const got = leaves.map((l) => { const c = cond1(l.text, what); return c ? Object.assign({ or: l.or }, c) : null; });
      if (got.some((c) => !c)) return null;
      if (got.length === 1) { delete got[0].or; return got[0]; }
      const any = [[]];
      got.forEach((c) => { if (c.or) any.push([]); any[any.length - 1].push({ t: c.t, op: c.op, val: c.val }); });
      return { t: got[0].t, any };
    };
    const cond1 = (expr, what) => {
      const e = str(expr).trim(), cuts = known(e) ? [] : cutsOf(e);
      const cut = cuts.slice().reverse().find((x) => known(x.left)) || cuts[0], t = find(cut ? cut.left : e, what);
      if (!t) return null;
      def.ctl[t].live = true;
      if (!cut) return { t };
      let op = { '==': '=', is: '=', '<>': '!=', '≠': '!=', 'is not': '!=', "isn't": '!=', '≥': '>=', '≤': '<=', has: 'contains' }[cut.op] || cut.op, val = cut.val;
      if (/^(empty|blank|not filled)$/i.test(val) && (op === '=' || op === '!=')) { op = op === '=' ? 'empty' : 'filled'; val = ''; }
      else if (/^(filled|not empty)$/i.test(val) && (op === '=' || op === '!=')) { op = op === '=' ? 'filled' : 'empty'; val = ''; }
      else if (/^[<>]/.test(op) && isNaN(num(val))) err(what + ': "' + e + '" compares with "' + val + '", which is not a number. Use a number after ' + op + ', or "=" for a word');
      else if (op === '=' || op === '!=') {
        // A value the control can never hold makes the condition dead: say so.
        const k = def.ctl[t].kind, opts = k === 'select' ? (partOf(def, t) || {}).options || [] : [];
        if (opts.length && !opts.some((o) => low(o) === low(val))) err(what + ': "' + e + '" compares "' + def.ctl[t].label + '" with "' + val + '", which is not one of its options (' + opts.map((o) => '"' + o + '"').join(', ') + ')');
        if ((k === 'toggle' || k === 'check') && onoff(val) === null) err(what + ': "' + e + '": "' + def.ctl[t].label + '" is a switch, so compare it with on or off, e.g. "' + def.ctl[t].label + ' = on"');
      }
      return { t, op, val };
    };
    // Actions: a place that exists, whichever of "goto" / "open" was written.
    Object.values(def.ctl).forEach((c) => {
      const a = c.act, what = '"' + (c.label || c.t) + '" (' + c.where + ')';
      if (!VALUE[c.kind] && c.kind !== 'close' && c.kind !== 'send' && !a.goto && !a.open && !a.close && !a.tab && !a.off) { const hit = [...named].find((x) => low(x) === low(c.label)); if (hit) a.goto = hit; }
      const places = (a, what) => {
        for (const k of ['goto', 'open']) {
          if (a[k] == null) continue;
          const asked = str(a[k]), name = named.has(asked) ? asked : [...named].find((x) => low(x) === low(asked));
          delete a[k];
          if (!name) { err(what + ': "' + k + '" names "' + asked + '", which is not a screen or dialog. Screens: ' + (screens.join(', ') || 'none') + '. Dialogs: ' + (dialogs.join(', ') || 'none')); continue; }
          const nm = k === 'open' && twin[name] ? twin[name] : name;
          a[def.screens[nm] ? 'goto' : 'open'] = nm;
        }
        if (a.set && typeof a.set === 'object') { const src = a.set; a.set = Object.keys(src).map((k) => [find(k, what + ' "set"'), src[k]]).filter((x) => x[0]); } else delete a.set;
      };
      places(a, what);
      {
        const lefts = (e) => (known(e) ? [e] : cutsOf(e).map((k) => k.left.trim()).filter(known));
        const asked = [...new Set(c.rules.flatMap((r) => lefts(str(r.src.if).trim())).map(low))];
        if (asked.length === 1) c.rules.forEach((r, i) => {
          const e = str(r.src.if).trim(), cuts = cutsOf(e);
          if (!e || known(e) || !cuts.length || lefts(e).length || /\s(and|or|&&|\|\||且|並且|而且|或|或者)\s/i.test(e)) return;
          const field = c.rules.flatMap((x) => lefts(str(x.src.if).trim()))[0], was = cuts[0].left.trim();
          r.src = Object.assign({}, r.src, { if: field + e.slice(cuts[0].left.length) });
          def.adv.push(what + ' rule ' + (i + 1) + ': nothing on the screens is labelled "' + was + '", so "' + field + '" was read, the field the other rules of this button ask about. Write the label as the screen shows it');
        });
      }
      c.rules = c.rules.map((r, i) => {
        const w = what + ' rule ' + (i + 1), sample = '{ "if": "Amount > 5000", "error": "what the real system says" }';
        // "Otherwise" (or a last rule without "if") is what the button does when no rule holds: that is the button's own action.
        if ((r.src.if == null && i === c.rules.length - 1 && Object.keys(r.act).length) || /^(otherwise|else|default|always|true|其他|其餘|否則|預設)$/i.test(str(r.src.if).trim())) {
          places(r.act, w); Object.keys(r.act).forEach((k) => { if (a[k] == null) a[k] = r.act[k]; });
          return null;
        }
        if (r.src.if == null) { err(w + ': a rule starts with "if", e.g. ' + sample); return null; }
        const cd = cond(r.src.if, w + ' "if"');
        const had = Object.keys(r.act).length;
        places(r.act, w);
        if (r.error == null && !had) { err(w + ': say what happens then, with "error": "message" (the click is refused) or with "goto" / "open" / "toast" / "set". E.g. ' + sample); return null; }
        return cd ? { cond: cd, error: r.error, act: r.act } : null;
      }).filter(Boolean);
      if (a.goto || a.open || a.close || a.tab || a.toast || a.set || c.rules.length) c.live = true;
    });
    conds.forEach(([n, key, expr, where]) => { const cd = cond(expr, where + ' "' + key + '"'); if (cd) n[key] = cd; });
    // "{Label}" in a text: the controls it may name, and a word to the author when the braces name nothing.
    Object.values(def.ctl).forEach((c) => { if (!VALUE[c.kind] || c.kind === 'terminal' || !c.label) return; const k = low(c.label); if (!def.names[k]) def.names[k] = c.t; def.names[low(c.where + ' > ' + c.label)] = c.t; });
    const texts = [], grab = (parts, where) => parts.forEach((n) => { if (typeof n.text === 'string' && n.k !== 'code') texts.push([n.text, where]); if (n.k === 'card' && n.title) texts.push([n.title, where]); if (n.parts) grab(n.parts, where); if (n.panels) Object.values(n.panels).forEach((p) => grab(p, where)); });
    screens.forEach((s) => ['side', 'top', 'main', 'aside'].forEach((r) => grab(def.screens[s][r], s)));
    dialogs.forEach((d) => grab(def.dialogs[d].parts, d));
    Object.values(def.ctl).forEach((c) => { [c.act].concat(c.rules.map((r) => r.act)).forEach((a) => { if (a.toast) texts.push([str(a.toast), c.where]); }); c.rules.forEach((r) => { if (r.error != null) texts.push([r.error, c.where]); }); });
    const fields = [...new Set(Object.values(def.ctl).filter((c) => def.names[low(c.label)] === c.t).map((c) => '"' + c.label + '"'))];
    texts.forEach(([text, where]) => {
      for (const m of text.matchAll(BRACE)) {
        const body = m[1].trim(), ops = body.split(/\s+[+\-*\/×÷]\s+/).map((x) => x.trim());
        if (worked(def, def.init, body) != null) (def.names[low(body)] ? [body] : ops).forEach((x) => { const t = def.names[low(x)]; if (t) def.ctl[t].live = true; });
        else if (body && !/["':;=<>[\]]/.test(body)) { const miss = ops.find((x) => !def.names[low(x)] && !/^-?\d[\d,]*(\.\d+)?$/.test(x)) || body; def.adv.push('"' + where + '": "{' + body + '}" will be shown with its braces, as written, because "' + miss + '" is not the label of a field, list or switch on the screens' + (fields.length ? ' (they are: ' + fields.slice(0, 12).join(', ') + ')' : '') + '. Fine if the braces are meant to be seen'); }
      }
    });

    const kindOf = ['click', 'set', 'type', 'choose', 'run'], chosen = {};
    arr(raw.steps).forEach((s, i) => {
      s = s || {};
      const what = 'step ' + (i + 1), id = /^[A-Za-z][\w-]*$/.test(str(s.id)) ? str(s.id) : 's' + (i + 1);
      const n = { id, title: str(s.title || s.step), kind: null, t: null, ts: [] };
      const tx = (text.steps[id] = { title: n.title, desc: str(s.say || s.desc), ok: str(s.ok) });
      if (!n.title) err(what + ': add "title" (a few words for the step list)');
      if (s.ask != null || s.answers) {
        n.kind = 'ask';
        const ans = arr(s.answers).map(str), marked = ans.map((a, k) => (/^\s*\*/.test(a) ? k : -1)).filter((k) => k >= 0);
        n.answers = ans.map((a) => a.replace(/^\s*\*\s*/, ''));
        n.right = marked.length === 1 ? marked[0] : typeof s.right === 'number' ? s.right - 1 : -1;
        if (ans.length < 2) err(what + ': "answers" needs at least two answers');
        else if (marked.length > 1 || n.right < 0 || n.right >= ans.length) err(what + ': mark exactly ONE right answer with a * in front, e.g. "answers": ["Yes", "*No", "Sometimes"]');
        tx.desc = [str(s.say || s.desc), str(s.ask === true ? '' : s.ask)].filter(Boolean).join(' ');
        if (s.wrong) tx.wrong = str(s.wrong);
        n.answers.forEach((a, k) => { tx['a' + (k + 1)] = a; });
      } else {
        // A target written as an object ({ "click": { "label": "Save" } }, { "type": { "label": "Days", "text": "8" } }): its name is the target, the rest belongs to the step.
        { const v = kindOf.concat(Object.keys(VERBS)).find((x) => s[x] && typeof s[x] === 'object' && !Array.isArray(s[x])), o = v ? s[v] : null, name = o ? [o.label, o.name, o.target, o.control, o.field, o.button].find((x) => typeof x === 'string' && x.trim()) : null; if (name) s = Object.assign({ text: o.text, to: o.to, option: o.option, value: o.value }, s, { [v]: name }); }
        if (!kindOf.some((x) => s[x] != null)) { const alias = Object.keys(VERBS).find((x) => typeof s[x] === 'string' && s[x].trim()); if (alias) { s = Object.assign({}, s, { [VERBS[alias]]: s[alias] }); if (s.text == null && s.value != null) s.text = s.value; if (s.option == null && s.value != null) s.option = s.value; if (s.to == null && s.value != null) s.to = s.value; } }
        let k = kindOf.find((x) => s[x] != null);
        const placeOf = (x) => { x = str(x).trim(); return x ? (named.has(x) ? x : [...named].find((y) => low(y) === low(x)) || null) : null; };
        if (k === 'click' && typeof s.click === 'string' && !known(s.click) && placeOf(s.click)) {
          const other = kindOf.find((x) => x !== 'click' && s[x] != null);
          if (other) { def.adv.push(what + ': "' + s.click.trim() + '" is a screen, and the practice takes the learner there by itself, so the step was read as its "' + other + '". Write one action in a step'); s = Object.assign({}, s); delete s.click; k = other; }
        }
        // A step that points at words on the screen, or names no action: the learner reads it and presses "Got it".
        const words = k === 'click' && !known(s.click) ? said.find((x) => low(x[0]) === low(s.click)) || said.find((x) => low(x[0]).includes(low(s.click)) || low(s.click).includes(low(x[0]))) : null;
        if (words || (!k && (tx.desc || n.title))) {
          n.kind = 'look'; n.at = words ? words[1] : placeOf(s.screen != null ? s.screen : s.goto != null ? s.goto : s.open != null ? s.open : s.at);
          if (!tx.desc) err(what + ': add "say": what the learner should notice here');
          def.steps.push(n); return;
        }
        if (!k) { err(what + ': say what the learner does with ONE of "click", "set" + "to", "type" + "text", "choose" + "option", "run", or "ask" + "answers"'); def.steps.push(n); return; }
        n.kind = k;
        if (k === 'run') {
          n.cmd = str(s.run).trim();
          const c = Object.values(def.ctl).find((x) => x.commands && Object.keys(x.commands).some((y) => low(y) === low(n.cmd)));
          if (c) { n.t = c.t; n.cmd = Object.keys(c.commands).find((y) => low(y) === low(n.cmd)); }
          else { const all = Object.values(def.ctl).flatMap((x) => (x.commands ? Object.keys(x.commands) : [])); err(what + ': no terminal knows the command "' + n.cmd + '". ' + (all.length ? 'The commands it knows: ' + all.map((x) => '"' + x + '"').join(', ') + '. Use one of them, or add this one to "commands"' : 'Add it to a terminal part: { "terminal": [], "commands": { "' + n.cmd + '": ["what it prints"] } }')); }
        } else {
          let ref = s[k];
          if (k !== 'click' && typeof ref === 'string' && ref.trim() && !known(ref)) {
            const held = Object.values(def.ctl).filter((c) => (c.kind === 'input' || c.kind === 'select') && (low(def.init[c.t]) === low(ref) || (optsOf[c.t] || []).some((o) => low(o) === low(ref))));
            if (held.length === 1) { def.adv.push(what + ': no field is labelled "' + ref.trim() + '", so "' + held[0].label + '" was read, the field that holds it. A step names a field by its label'); ref = held[0].t; }
          }
          n.ts = arr(find(ref, what, k === 'click')).filter(Boolean); n.t = n.ts[0] || null;
        }
        if (!n.ts.length && n.t) n.ts = [n.t];
        n.ts.forEach((t) => { def.ctl[t].live = true; delete def.ctl[t].act.off; });
        const c = n.t && def.ctl[n.t];
        // Written on the step and not on the button: where this press leads.
        if (c && k === 'click') { const asked = str(s.goto != null ? s.goto : s.open != null ? s.open : ''); const to = asked && (named.has(asked) ? asked : [...named].find((x) => low(x) === low(asked))); if (to) n.to = to; }
        if (c) {
          if (k === 'set') {
            const b = onoff(s.to);
            if (s.to == null) err(what + ': "set" needs "to", e.g. "set": "' + c.label + '", "to": "off"');
            else if (c.kind === 'toggle' || c.kind === 'check') { if (b === null) def.adv.push(what + ': "' + c.label + '" is a switch, so "to" is "on" or "off"; "' + str(s.to) + '" was read as "on". For a list of choices, make that part a "select" with "options"'); n.want = b === null ? true : b; }
            else if (c.kind === 'select') { n.kind = 'choose'; n.option = str(s.to); }
            else if (c.kind === 'input') { n.kind = 'type'; n.text = str(s.to); }
            else err(what + ': "' + c.label + '" cannot be set (it is a ' + c.kind + '). Use "click"');
          }
          if (k === 'type') { if (c.kind !== 'input') err(what + ': "' + c.label + '" is not a text field (it is a ' + c.kind + '). Use "click", or make the part an "input"'); n.text = str(s.text); }
          if (k === 'choose') { n.option = str(s.option != null ? s.option : s.to); if (c.kind !== 'select') err(what + ': "' + c.label + '" is not a "select"'); }
          if (n.kind === 'choose') { const p0 = partOf(def, c.t); if (p0 && (!p0.options.length || p0.made)) { if (!p0.made) { def.adv.push(what + ': the list "' + c.label + '" has no "options", so it only holds what the steps choose. Give it all the choices of the real list: { "select": "' + c.label + '", "options": ["' + n.option + '", "…"] }'); p0.made = true; p0.options = [def.init[c.t]].filter(Boolean); } if (n.option && !p0.options.some((o) => low(o) === low(n.option))) p0.options.push(n.option); } }
          if (n.kind === 'choose') { const p = partOf(def, c.t); if (p && !p.options.some((o) => low(o) === low(n.option))) err(what + ': "' + n.option + '" is not one of the options of "' + c.label + '": ' + p.options.join(', ')); else if (p && !chosen[c.t] && low(def.init[c.t]) === low(n.option)) { def.init[c.t] = ''; p.blank = true; } chosen[c.t] = true; }
          // A field that already holds what the step asks to type leaves the learner nothing to do: it starts empty, as the form they fill in does.
          if (n.kind === 'type') { if (!chosen[c.t] && str(def.init[c.t]).trim() && low(def.init[c.t]) === low(n.text)) { def.init[c.t] = ''; def.adv.push(what + ': "' + c.label + '" already held "' + n.text + '", so it now starts empty. Take "value" off that field'); } chosen[c.t] = true; }
        }
      }
      def.steps.push(n);
    });
    const nth = {};
    def.steps.forEach((s) => { if (s.kind === 'click' && s.t) { const k = s.ts.join('|'); s.nth = nth[k] = (nth[k] || 0) + 1; } });
    if (!def.steps.length) err('add "steps": what the learner does, e.g. "steps": [ { "title": "Open settings", "click": "Settings" } ]');
    // What "Do it for me" types before it presses Send.
    Object.values(def.ctl).forEach((c) => { if (c.kind === 'send') { const s = def.steps.find((x) => x.kind === 'type' && x.t === c.input); c.fill = (s && s.text) || 'Hello'; } });
    // Drawn like the real thing, but not part of this practice.
    Object.values(def.ctl).forEach((c) => { if (!c.live) c.act.off = true; });
    // Also when something else is still to fix: else a place that would be found from the steps is reported as out of reach, and the author chases that.
    try { linkBySteps(def); } catch (e) { /* the errors already say what is wrong */ }
    // A click that a rule refuses on the way the steps go (the learner is meant to see the message) is a step of its own kind.
    if (!errors.length && Object.values(def.ctl).some((c) => c.rules.length)) { const ws = D.fresh(def); def.steps.forEach((s) => { if (!s.t || s.kind === 'ask') return; const before = tot(ws.no, s.ts); try { D.auto(def, ws, s); } catch (e) { /* reported by play() */ } if (s.kind === 'click' && tot(ws.no, s.ts) > before) s.stop = true; }); }
    if (!errors.length) linkLoose(def, text, said);
    return { def, errors, text };
  };
  /** Small models write where a press leads on the step, or not at all. The steps still say it: take it from them, and tell the author. */
  function linkBySteps(def) {
    const free = (c) => !c.rules.length && !c.act.goto && !c.act.open && !c.act.close && !c.act.tab && !c.seq, key = (P) => (def.screens[P] ? 'goto' : 'open');
    // The same words lead to the same place: a menu item or button that leads nowhere takes the place its namesake opens (a "Request leave" in the menu and one on the first screen).
    const same = {};
    Object.values(def.ctl).forEach((c) => { const P = c.act.goto || c.act.open; if (P && c.label && !c.rules.length) (same[low(c.label)] = same[low(c.label)] || new Set()).add(P); });
    Object.values(def.ctl).forEach((c) => { const to = same[low(c.label)]; if (!to || to.size !== 1 || (c.kind !== 'item' && c.kind !== 'button') || !free(c) || c.act.toast || c.act.set || c.tabOf) return; const P = [...to][0]; c.act[key(P)] = P; delete c.act.off; c.live = true; });
    const groups = {};
    def.steps.forEach((s, i) => { if (s.kind === 'click' && s.t) (groups[s.ts.join('|')] = groups[s.ts.join('|')] || []).push({ s, i }); });
    Object.values(groups).forEach((g) => {
      const cs = g[0].s.ts.map((t) => def.ctl[t]), tos = g.map((x) => x.s.to || null);
      if (!tos.some(Boolean) || !cs.every(free)) return;
      if (new Set(tos.filter(Boolean)).size === 1) { const P = tos.find(Boolean); cs.forEach((c) => { if (c.where !== P) c.act[key(P)] = P; }); return; }
      // The same button, pressed in several steps, leads to different places: the first press to the first, the second to the second.
      cs.forEach((c) => { c.seq = tos.map((P) => (P ? { [key(P)]: P } : null)); c.group = g[0].s.ts; });
      const c = cs[0], f = Object.values(def.ctl).find((x) => x.where === c.where && x.kind === 'input'), last = tos.filter(Boolean).pop(), first = tos.find(Boolean);
      def.adv.push('steps ' + g.map((x) => x.i + 1).join(' and ') + ' press "' + c.label + '" and name different places (' + [...new Set(tos.filter(Boolean))].map((x) => '"' + x + '"').join(', ') + '), so the first press goes to the first and the next press to the next. The real system decides by what was filled in. Say that with rules on the button: { "button": "' + c.label + '", "goto": "' + last + '", "rules": [ { "if": "' + (f ? f.label : 'Amount') + ' > 5", "goto": "' + first + '" } ] }');
    });
    // A press that leads nowhere, followed by a step on a screen nothing opens: that press opens it.
    for (let pass = 0; pass < 12; pass++) {
      const ws = D.fresh(def); let fixed = false, last = null;
      for (let i = 0; i < def.steps.length; i++) {
        const s = def.steps[i], now = place(def, ws);
        if (s.kind === 'look' && s.at && (now.modal || now.screen) !== s.at && last) {
          const cs = last.s.ts.map((t) => def.ctl[t]);
          if (cs.every(free)) { cs.forEach((c) => { c.act[key(s.at)] = s.at; c.guess = s.at; }); def.adv.push('step ' + (last.i + 1) + ' presses "' + cs[0].label + '" and step ' + (i + 1) + ' is about "' + s.at + '", which nothing opened, so "' + cs[0].label + '" now opens "' + s.at + '". To say it yourself, add "' + key(s.at) + '": "' + s.at + '" to that button'); fixed = true; }
          break;
        }
        if (s.kind === 'ask' || !s.t) continue;
        if (!route(def, ws, s.ts)) {
          const P = def.ctl[s.t].where, cs = last ? last.s.ts.map((t) => def.ctl[t]) : [];
          if (cs.length && cs.every(free) && (def.screens[P] || def.dialogs[P])) {
            cs.forEach((c) => { c.act[key(P)] = P; c.guess = P; });
            def.adv.push('step ' + (last.i + 1) + ' presses "' + cs[0].label + '" and step ' + (i + 1) + ' works on "' + P + '", which nothing opened, so "' + cs[0].label + '" now opens "' + P + '". To say it yourself, name the ' + (def.screens[P] ? 'screen' : 'dialog') + ' "' + cs[0].label + '" (a button or menu item with the name of a screen opens it), or add "' + key(P) + '": "' + P + '" to that button');
            fixed = true;
          }
          break;
        }
        const at = JSON.stringify(place(def, ws));
        try { D.auto(def, ws, s); } catch (e) { break; }
        last = s.kind === 'click' && JSON.stringify(place(def, ws)) === at && !ws.err ? { s, i } : null;
      }
      if (!fixed) break;
    }
  }
  /** The screens and dialogs that no press leads to: they are never shown. */
  function unshown(def) {
    const got = new Set([def.start]), all = Object.values(def.ctl);
    for (let grew = true; grew;) { grew = false; all.forEach((c) => { if (!got.has(c.where)) return; [c.act].concat(c.rules.map((r) => r.act), c.seq || []).forEach((a) => { const P = a && (a.goto || a.open); if (P && !got.has(P)) { got.add(P); grew = true; } }); }); }
    return Object.keys(def.screens).concat(Object.keys(def.dialogs)).filter((P) => !got.has(P));
  }
  /** Presses that do nothing at all, and places that are never shown: the author meant those presses to open them. In the order both were written; undone when the steps can no longer be played. */
  function linkLoose(def, text, said) {
    const lone = unshown(def);
    if (!lone.length || D.play(def).length) return;
    const idle = (c) => !c.rules.length && !c.seq && !Object.keys(c.act).some((k) => c.act[k]), ws = D.fresh(def), key = (P) => (def.screens[P] ? 'goto' : 'open');
    let dead = []; const pressed = {};
    for (let i = 0; i < def.steps.length; i++) {
      const s = def.steps[i];
      if (s.kind === 'ask' || !s.t) continue;
      try { D.auto(def, ws, s); } catch (e) { break; }
      if (s.kind !== 'click') continue;
      const cs = s.ts.map((t) => def.ctl[t]), again = (pressed[s.ts.join('|')] = (pressed[s.ts.join('|')] || 0) + 1) > 1;
      // A press that does nothing, or a second press of a button whose place was itself taken from the steps (unless the next step works on that very place: then the press does its job).
      const next = def.steps.slice(i + 1).find((x) => x.t && x.kind !== 'ask'), used = next && cs.some((c) => def.ctl[next.t].where === c.guess);
      if (cs.every(idle) || (again && !used && cs.every((c) => c.guess && !c.rules.length && !c.seq))) dead.push({ s, i });
    }
    if (!dead.length) return;
    // Which press opens which place: what the step says (and the reading steps after it) is looked up in the name and the words of each place.
    // Without such a hint: in the order both were written, the last presses first.
    const heavy = (t) => [...t].reduce((n, ch) => n + (ch.charCodeAt(0) > 0x2e7f ? 2 : ch.trim() ? 1 : 0), 0);
    const share = (a, b) => { let best = 0; for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) { let k = 0; while (i + k < a.length && j + k < b.length && a[i + k] === b[j + k]) k++; if (k > 1) best = Math.max(best, heavy(a.slice(i, i + k))); } return best; };
    const wordsOf = (P) => [P].concat(said.filter((x) => x[1] === P).map((x) => x[0])).map(low);
    dead.forEach((d) => {
      // What the step itself says, and what comes after it: the reading steps, and the first lines of the next thing to do ("You now see …; press …").
      const strip = (t) => d.s.ts.reduce((all, k) => all.split(low(def.ctl[k].label)).join(' | '), low(t));   // the name of the button itself says nothing about the place
      const own = text.steps[d.s.id] || {}; let after = '';
      for (let i = d.i + 1; i < def.steps.length; i++) { const x = def.steps[i], tx = text.steps[x.id] || {}, reads = x.kind === 'look' || x.kind === 'ask'; after += ' ' + (reads ? str(tx.title) + ' ' : '') + str(tx.desc); if (!reads) break; }
      d.own = strip(str(own.title) + ' ' + str(own.desc)); d.after = strip(after);
      d.menu = d.s.ts.every((k) => def.ctl[k].kind === 'item');
    });
    // What a later step says about a place tells where the press before it led: those words count in full, the words of the step itself a little less, and the earlier press wins a tie.
    const left = lone.slice(), fits = (d, P) => Math.max(...wordsOf(P).map((w) => Math.max(share(d.after, w), share(d.own, w) * 0.9)));
    for (;;) {
      let best = null;
      dead.forEach((d) => { if (!d.P) left.forEach((P) => { const sc = fits(d, P); if (sc >= 6 && (!best || sc > best.sc)) best = { d, P, sc }; }); });
      if (!best) break;
      best.d.P = best.P; left.splice(left.indexOf(best.P), 1);
    }
    const groups = {}, undo = [], tell = [];
    // A menu item does not open the page that answers a form. Without words that say where it leads it is left alone; the first item of a menu leads back to the first screen when nothing else does.
    const lost = !Object.values(def.ctl).some((c) => c.act.goto === def.start);
    dead.forEach((d) => {
      if (d.P || !d.menu) return;
      const cs = d.s.ts.map((k) => def.ctl[k]);
      if (!lost || !cs.every((c) => Object.values(def.ctl).find((x) => x.kind === 'item' && x.where === c.where) === c)) return;
      cs.forEach((c) => { const was = Object.assign({}, c.act); undo.push(() => { c.act = was; }); c.act.goto = def.start; });
      tell.push('step ' + (d.i + 1) + ' presses "' + cs[0].label + '", which leads nowhere; as the first item of the menu it now opens the first screen, "' + def.start + '". To say it yourself, name that screen "' + cs[0].label + '"');
    });
    if (left.length) dead.filter((d) => !d.P && !d.menu).slice(-left.length).forEach((d, n) => { d.P = left[n]; });
    dead = dead.filter((d) => d.P);
    dead.forEach((d) => { (groups[d.s.ts.join('|')] = groups[d.s.ts.join('|')] || []).push(d); });
    Object.values(groups).forEach((g) => {
      const ts = g[0].s.ts, cs = ts.map((t) => def.ctl[t]), all = def.steps.filter((s) => s.kind === 'click' && s.t && s.ts.join('|') === ts.join('|')), tos = all.map((s) => (g.find((d) => d.s === s) || {}).P || null);
      const guess = cs[0].guess;
      cs.forEach((c) => { const was = Object.assign({}, c.act); undo.push(() => { delete c.seq; delete c.group; c.act = was; }); });
      if (all.length === 1) cs.forEach((c) => { c.act[key(tos[0])] = tos[0]; });
      else cs.forEach((c) => { c.seq = tos.map((P) => (P ? { goto: null, open: null, [key(P)]: P } : null)); c.group = ts; });
      const f = Object.values(def.ctl).find((x) => x.where === cs[0].where && x.kind === 'input'), names = g.map((d) => '"' + d.P + '"').join(' and ');
      const first = guess || g[0].P;
      tell.push((g.length > 1 ? 'steps ' : 'step ') + g.map((d) => d.i + 1).join(' and ') + (g.length > 1 ? ' press "' : ' presses "') + cs[0].label + (guess ? '" again, and ' : '", which leads nowhere, and ') + names + (g.length > 1 ? ' are' : ' is') + ' never shown, so ' + (g.length > 1 ? 'the first of these presses opens the first and the next press the next' : 'that press now opens it') + '. Say it on the button: ' + (g.length > 1 || guess
        ? '{ "button": "' + cs[0].label + '", "goto": "' + g[g.length - 1].P + '", "rules": [ { "if": "' + (f ? f.label : 'Amount') + ' > 5", "goto": "' + first + '" } ] } (the real system decides by what was filled in, not by which press it is)'
        : '{ "button": "' + cs[0].label + '", "' + key(g[0].P) + '": "' + g[0].P + '" }'));
    });
    if (D.play(def).length) { undo.forEach((u) => u()); return; }
    tell.forEach((m) => def.adv.push(m));
  }
  function partOf(def, t) {
    let hit = null;
    const go = (parts) => parts.forEach((n) => { if (n.c && n.c.t === t) hit = n; if (n.parts) go(n.parts); if (n.panels) Object.values(n.panels).forEach(go); });
    Object.values(def.screens).forEach((s) => ['side', 'top', 'main', 'aside'].forEach((r) => go(s[r])));
    Object.values(def.dialogs).forEach((d) => go(d.parts));
    return hit;
  }

  // ---------------------------------------------------------------------------------------------------------------------------
  // State and rules (no page needed).
  const pre = (def) => def.id + '.';
  D.fresh = (def) => ({ ui: { screen: pre(def) + def.start, modal: null }, flags: {}, v: Object.assign({}, def.init), did: {}, n: {}, no: {}, base: {}, err: null, tabs: {}, sent: {}, term: {} });
  const place = (def, ws) => ({ screen: str(ws.ui.screen).slice(pre(def).length), modal: ws.ui.modal ? str(ws.ui.modal).slice(pre(def).length) : null, tabs: Object.assign({}, ws.tabs) });
  const holds = (ws, c) => {
    if (c.any) return c.any.some((g) => g.every((x) => holds(ws, x)));
    const v = ws.v[c.t], has = v === true || (typeof v === 'string' && !!v.trim());
    if (!c.op) return !!(ws.did[c.t] || has);
    if (c.op === 'empty' || c.op === 'filled') return (c.op === 'filled') === has;
    if (c.op === 'contains') return low(v).includes(low(c.val));
    if (c.op === '=' || c.op === '!=') { const same = typeof v === 'boolean' && onoff(c.val) !== null ? v === onoff(c.val) : /^[\d\s.,-]+$/.test(c.val) && !isNaN(num(v)) ? num(v) === num(c.val) : low(v) === low(c.val); return (c.op === '=') === same; }
    const a = num(v), b = num(c.val);
    return !isNaN(a) && !isNaN(b) && (c.op === '>' ? a > b : c.op === '<' ? a < b : c.op === '>=' ? a >= b : a <= b);
  };
  /** What a click does now: the first rule whose condition holds decides (null = the click is refused), else the usual action. */
  const ruleOf = (ws, c) => (c.rules || []).find((r) => holds(ws, r.cond)) || null;
  /** The fields a refusal is about: the parts of the condition that hold. It is shown at the first one the learner types in, and goes when any of them changes. */
  const spot = (def, ws, c) => { const ts = c.any ? (c.any.find((g) => g.every((x) => holds(ws, x))) || c.any[0]).map((x) => x.t) : [c.t]; return { t: ts.find((t) => def.ctl[t].kind === 'input') || ts[0], ts }; };
  const actOf = (ws, c) => {
    const r = ruleOf(ws, c);
    if (r) return r.error != null ? null : Object.assign({}, r.act, c.act.tab ? { tab: c.act.tab } : null);
    if (!c.seq) return c.act;
    const P = c.seq[Math.min(tot(ws.n, c.group), c.seq.length - 1)];
    return P ? Object.assign({}, c.act, P) : c.act;
  };
  const shown = (ws, n) => ['when', 'unless'].every((key) => {
    const c = n[key]; if (!c) return true;
    const ok = holds(ws, c);
    return key === 'when' ? ok : !ok;
  });
  /** Every control the learner can see in a place (screen, open dialog, chosen tabs). */
  function seen(def, st, ws) {
    const out = [];
    const tree = (list) => list.forEach((x) => { out.push(x.c); if (x.kids) tree(x.kids); });
    const go = (parts) => parts.forEach((n) => {
      if (!shown(ws, n)) return;
      if (n.c) out.push(n.c);
      if (n.send) out.push(n.send);
      (n.items || n.rows || []).forEach((it) => { if (it.c) out.push(it.c); });
      if (n.nodes) tree(n.nodes);
      if (n.panels) go(n.panels[st.tabs[n.tabsId] || n.first] || []);
      if (n.parts) go(n.parts);
    });
    const d = st.modal && def.dialogs[st.modal], s = def.screens[st.screen];
    if (d) { out.push(d.close); go(d.parts); } else if (s) ['side', 'top', 'main', 'aside'].forEach((r) => go(s[r]));
    return out;
  }
  const move = (st, c, ws) => move0(st, actOf(ws, c));
  const move0 = (st, a) => {
    if (!a || a.off) return null;
    if (a.tab) return { screen: st.screen, modal: st.modal, tabs: Object.assign({}, st.tabs, { [a.tab[0]]: a.tab[1] }) };
    if (a.goto) return { screen: a.goto, modal: null, tabs: st.tabs };
    if (a.open) return { screen: st.screen, modal: a.open, tabs: st.tabs };
    if (a.close) return { screen: st.screen, modal: null, tabs: st.tabs };
    return null;
  };
  /** The clicks that bring control t into view from where the learner is: { path: [key…], st } or null when nothing leads there. */
  function route(def, ws, ts) {
    const start = place(def, ws), queue = [{ st: start, path: [] }], done = new Set([JSON.stringify(start)]);
    for (let i = 0; i < queue.length && i < 600; i++) {
      const { st, path } = queue[i], cs = seen(def, st, ws);
      const hit = cs.find((c) => ts.includes(c.t));
      if (hit) return { path, st, hit };
      for (const c of cs) { const nx = move(st, c, ws); if (!nx) continue; const key = JSON.stringify(nx); if (!done.has(key)) { done.add(key); queue.push({ st: nx, path: path.concat(c.t) }); } }
    }
    return null;
  }
  const goTo = (def, ws, st) => { ws.ui = { screen: pre(def) + st.screen, modal: st.modal ? pre(def) + st.modal : null }; ws.tabs = st.tabs; };
  /** What happens when a control is used. */
  D.fire = function (def, ws, c, arg) {
    if (c.act.off) return null;
    ws.err = null;
    const rule = ruleOf(ws, c), act = actOf(ws, c);
    if (rule && rule.error != null) { ws.err = Object.assign({ by: c.t, text: fill(def, ws.v, rule.error) }, spot(def, ws, rule.cond)); ws.no[c.t] = (ws.no[c.t] || 0) + 1; return null; }
    ws.did[c.t] = true; ws.n[c.t] = (ws.n[c.t] || 0) + 1;
    if (c.kind === 'toggle' || c.kind === 'check') ws.v[c.t] = arg === undefined ? !ws.v[c.t] : !!arg;
    if (c.kind === 'send') {
      const said = str(ws.v[c.input]).trim(), log = (ws.sent[c.chat] = ws.sent[c.chat] || []);
      if (said) { log.push({ who: 'me', text: said }); if (c.reply) log.push({ who: 'ai', text: c.reply }); ws.did[c.input] = true; }
      ws.v[c.input] = '';
    }
    (act.set || []).forEach(([t, v]) => { const k = def.ctl[t].kind; ws.v[t] = k === 'toggle' || k === 'check' ? onoff(v) === true : str(v); });
    const st = move0(place(def, ws), act);
    if (st) goTo(def, ws, st);
    return act;
  };
  D.run = function (def, ws, c, cmd) {
    const key = Object.keys(c.commands).find((k) => low(k) === low(cmd)), log = (ws.term[c.t] = ws.term[c.t] || []);
    log.push({ k: 'cmd', text: str(cmd).trim() });
    if (key) { c.commands[key].forEach((text) => log.push({ k: 'out', text })); ws.did['run:' + key] = true; ws.did[c.t] = true; } else log.push({ k: 'err', text: null });
  };
  D.done = function (def, ws, s) {
    const v = ws.v[s.t];
    if (s.kind === 'click') {
      // The first click on a control may come early. A later click on the same control, and a click that is meant to be refused, count from the moment the step is the current one.
      const n = tot(ws.n, s.ts) + (s.stop ? tot(ws.no, s.ts) : 0);
      if (!(s.nth > 1) && !s.stop) return n > 0;
      if (ws.base[s.id] == null) ws.base[s.id] = n;
      return n > ws.base[s.id];
    }
    if (s.kind === 'set') return !!v === s.want;
    if (s.kind === 'type') return s.text ? low(v).includes(low(s.text)) : str(v).trim().length > 0;
    if (s.kind === 'choose') return low(v) === low(s.option);
    if (s.kind === 'run') return !!ws.did['run:' + s.cmd];
    return false;
  };
  D.target = function (def, ws, s) {
    const r = s.t && route(def, ws, s.ts);
    return r ? [r.path.length ? r.path[0] : r.hit.t] : [];
  };
  D.auto = function (def, ws, s) {
    const r = s.t ? route(def, ws, s.ts) : null, c = r ? r.hit : def.ctl[s.t];
    if (!c) return;
    if (r) goTo(def, ws, r.st);
    if (s.kind === 'click') { if (c.kind === 'send' && !str(ws.v[c.input]).trim()) ws.v[c.input] = c.fill; D.fire(def, ws, c); }
    else if (s.kind === 'set') D.fire(def, ws, c, s.want);
    else if (s.kind === 'type') { ws.v[c.t] = s.text || 'Hello'; ws.did[c.t] = true; }
    else if (s.kind === 'choose') { const p = partOf(def, s.t); ws.v[s.t] = (p && p.options.find((o) => low(o) === low(s.option))) || s.option; ws.did[s.t] = true; }
    else if (s.kind === 'run') D.run(def, ws, c, s.cmd);
  };
  /** Play the practice from start to end without a page. Returns the problems found (none = it can be completed). */
  D.play = function (def, notes) {
    const out = [], ws = D.fresh(def), lost = {};
    let prev = null;
    if (notes) (def.adv || []).forEach((m) => notes.push(m));
    if (notes) {
      unshown(def).forEach((P) => notes.push('the ' + (def.screens[P] ? 'screen' : 'dialog') + ' "' + P + '" is never shown: no button or menu item leads to it. Add "' + (def.screens[P] ? 'goto' : 'open') + '": "' + P + '" to the one that does, or to a rule of it'));
    }
    def.steps.forEach((s, i) => {
      if (s.kind === 'ask' || !s.t) return;
      const what = 'step ' + (i + 1) + (s.title ? ' ("' + s.title + '")' : ''), c = def.ctl[s.t], name = c.label || s.cmd || c.t;
      // Not an error, but worth saying: a dialog the step before left open has to be closed by hand before this step.
      const r0 = notes ? route(def, ws, s.ts) : null, at0 = place(def, ws), first = r0 && r0.path.length ? def.ctl[r0.path[0]] : null;
      if (first && at0.modal && prev && prev.where === at0.modal && (first.act.close || /^× /.test(first.t))) notes.push(what + ': the dialog "' + at0.modal + '" is still open, so the learner has to close it before "' + name + '". If the real dialog closes by itself, add "close": true to "' + (prev.label || prev.t) + '"');
      prev = c;
      if (D.done(def, ws, s)) out.push(what + ' is already done before the learner does anything' + (s.kind === 'choose' ? ': "' + name + '" already shows "' + s.option + '". Change "value" of that part, or the "option" of the step' : s.kind === 'set' ? ': "' + name + '" already starts ' + (s.want ? 'on' : 'off') + '. Change "on" of that part, or the "to" of the step' : s.kind === 'click' ? ': an earlier step already clicks "' + name + '"' : ''));
      const door = Object.values(def.ctl).find((o) => (o.act.goto === c.where || o.act.open === c.where) && ruleOf(ws, o)), why = door && ruleOf(ws, door);
      if (!route(def, ws, s.ts) && door) out.push(what + ': the learner cannot get to "' + name + '" (in "' + c.where + '"). "' + door.label + '" leads there, but at this point its rule ' + (why.error != null ? 'refuses the click ("' + why.error + '")' : 'does something else') + '. Add a step before it that makes the rule pass, for example one that fills or changes "' + (def.ctl[why.cond.t].label || why.cond.t) + '"');
      else if (!route(def, ws, s.ts) && !lost[c.where]) {
        // Said once for a place, with a part of the screen to copy: the same line for every step of that screen is noise.
        lost[c.where] = true;
        const key = def.screens[c.where] ? 'goto' : 'open', idle = seen(def, place(def, ws), ws).find((o) => !VALUE[o.kind] && o.kind !== 'close' && o.label && !o.act.goto && !o.act.open && !o.act.close && !o.act.tab && !o.rules.length);
        out.push(what + ': the learner cannot get to "' + name + '", because nothing opens "' + c.where + '". In "screens", give the button or menu item that opens it a "' + key + '"' + (idle ? ', for example { "button": "' + idle.label + '", "' + key + '": "' + c.where + '" }' : ': { "button": "…", "' + key + '": "' + c.where + '" }') + '. Or name the ' + (key === 'goto' ? 'screen' : 'dialog') + ' like the button that opens it. A "' + key + '" written on a step is not read');
      }
      D.auto(def, ws, s);
      if (notes && s.stop && ws.err && !def.steps.slice(i + 1).some((x) => x.kind === 'click' && x.ts.join('|') === s.ts.join('|'))) notes.push(what + ': "' + name + '" is refused here by its rule ("' + ws.err.text + '"), and no later step presses it again. Fine if the learner is meant to see that message; if not, add a step before it that makes the rule pass');
      if (!D.done(def, ws, s)) out.push(what + ' cannot be completed' + (ws.err ? ': "' + name + '" is refused by its rule ("' + ws.err.text + '"). Add a step before it that makes the rule pass, for example one that fills or changes "' + ((def.ctl[ws.err.t] || {}).label || ws.err.t) + '"' : ''));
    });
    return out;
  };

  // ---------------------------------------------------------------------------------------------------------------------------
  // Drawing (in the page).
  function draw(def, parts, api, ws) {
    const { h, md } = PF.util, K = S.kit, ui = S.ui;
    // A toast may name a field the same press clears ("Sent {Amount}"): it shows what the field held.
    const use = (c, arg) => { const was = Object.assign({}, ws.v), a = D.fire(def, ws, c, arg); if (a && a.toast) { const v = Object.assign({}, ws.v); (a.set || []).forEach(([t]) => { v[t] = was[t]; }); api.toast(fill(def, v, a.toast)); } api.render(); };
    const F = (text) => fill(def, ws.v, text);
    // What a rule refused is said at the field it is about, the way a form does it (above the field: the step bubble sits below it).
    const field = (c, el, hint) => { const bad = ws.err && ws.err.t === c.t, box = K.field(c.label, el, hint || null); if (bad) { el.classList.add('kx-bad'); el.setAttribute('aria-invalid', 'true'); box.insertBefore(h('b', { class: 'kx-err', role: 'alert' }, ws.err.text), el); } return box; };
    const it = (c) => ({ id: c.t, t: c.t, label: c.label, off: !!c.act.off, on: () => use(c) });
    const here = place(def, ws);
    const cur = (n) => { const want = n.current != null ? low(n.current) : null; const hit = n.items.find((x) => x.c && (want != null ? low(x.c.label) === want : x.c.act.goto === here.screen)); return hit ? hit.c.t : null; };
    const tree = (list) => list.map((x) => Object.assign(it(x.c), { icon: x.icon, open: x.open, kids: x.kids ? tree(x.kids) : null }));
    const one = (n) => {
      if (!shown(ws, n)) return null;
      const c = n.c;
      switch (n.k) {
        case 'text': return h('p', { class: 'kx-p', html: md(F(n.text)) });
        case 'heading': return h('h3', { class: 'kx-h' }, F(n.text));
        case 'empty': return K.empty(F(n.text));
        case 'banner': return K.banner(n.tone || 'info', F(n.text));
        case 'badge': return K.badge(F(n.text), n.tone);
        case 'note': return K.note(PF.i18n.get('sim.labs.' + def.id + '.notes.n' + n.n) || def.notes[n.n]);
        case 'image': return h('img', { class: 'kx-img', src: n.src, alt: n.alt });
        case 'space': return K.grow();
        case 'button': return ui.btn(c.label, { t: c.t, primary: n.primary, off: !!c.act.off, on: () => use(c) });
        case 'nav': return K.nav(n.items.map((x) => (x.head ? x : Object.assign(it(x.c), { icon: x.icon, badge: x.badge }))), cur(n));
        case 'menu': return K.menu(n.items.map((x) => (x.sep ? x : Object.assign(it(x.c), { icon: x.icon }))));
        case 'tabs': {
          const on = n.panels ? ws.tabs[n.tabsId] || n.first : null, bar = K.tabs(n.items.map((x) => Object.assign(it(x.c), { id: n.panels ? x.c.label : x.c.t })), n.panels ? on : cur(n));
          return n.panels ? h('div', { class: 'kx-tabs-box' }, bar, h('div', { class: 'kx-panel' }, many(n.panels[on] || []))) : bar;
        }
        case 'toggle': return K.toggle({ t: c.t, on: !!ws.v[c.t], label: c.label, desc: n.desc, change: (v) => use(c, v) });
        case 'check': return K.check({ t: c.t, on: !!ws.v[c.t], label: c.label, change: (v) => use(c, v) });
        case 'select': return field(c, K.select({ t: c.t, label: c.label, value: ws.v[c.t], options: n.blank ? [{ value: '', label: '—' }].concat(n.options) : n.options, change: (v) => { ws.v[c.t] = v; ws.did[c.t] = true; if (ws.err && ws.err.ts.includes(c.t)) ws.err = null; api.render(); } }));
        case 'input': return field(c, ui.input({ t: c.t, value: str(ws.v[c.t]), placeholder: n.placeholder, on: (v) => { ws.v[c.t] = v; if (ws.err && ws.err.ts.includes(c.t)) ws.err = null; } }), n.hint);
        case 'list': return K.list(n.rows.map((r) => Object.assign(it(r.c), { title: r.c.label, sub: r.sub, meta: r.meta, unread: r.unread, avatar: r.avatar, icon: r.icon, on: r.c.act.off ? null : () => use(r.c), off: false })));
        case 'table': return K.table({ cols: n.cols.map((label, i) => ({ id: 'c' + i, label })), rows: n.rows.map((r) => { const o = { _c: r.c }; r.cells.forEach((x, i) => { o['c' + i] = x; }); return o; }), t: (r) => r._c.t, on: (r) => { if (!r._c.act.off) use(r._c); } });
        case 'sheet': return K.sheet({ cols: n.cols, rows: n.rows });
        case 'tree': return K.tree(tree(n.nodes));
        case 'chat': return K.chat(n.msgs.concat(ws.sent[n.chatId] || []));
        case 'composer': return K.composer({ t: c.t, value: str(ws.v[c.t]), placeholder: n.placeholder, on: (v) => { ws.v[c.t] = v; }, send: () => use(n.send), tSend: n.send.t, sendLabel: n.sendLabel });
        case 'code': return K.code(n.text, { title: n.title, hi: n.hi });
        case 'terminal': {
          const said = (c && ws.term[c.t]) || [], lines = n.lines.concat(said.map((l) => (l.k === 'err' ? { k: 'err', text: S.T('ui.notInSim') } : l)));
          if (!c) return K.term(lines);
          const box = ui.input({ t: c.t, value: str(ws.v[c.t]), placeholder: '', on: (v) => { ws.v[c.t] = v; } });
          box.classList.add('kx-term-in');
          box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && box.value.trim()) { D.run(def, ws, c, box.value); ws.v[c.t] = ''; api.render(); const again = document.querySelector('.fx[data-lab="' + def.id + '"] [data-t="' + c.t + '"]'); if (again) again.focus(); } });
          return h('div', { class: 'kx-term-box' }, K.term(lines), h('label', { class: 'kx-term-row' }, h('i', null, n.prompt), box));
        }
        case 'row': return K.bar(many(n.parts));
        case 'card': return ui.card(n.title ? F(n.title) : null, ...many(n.parts));
      }
      return null;
    };
    const many = (list) => list.map(one).filter(Boolean);
    return many(parts);
  }
  /** The message of a refused click, when no field on show carries it. */
  function refused(def, ws) {
    const e = ws.err, c = e && def.ctl[e.t];
    if (!e || (c && (c.kind === 'input' || c.kind === 'select') && seen(def, place(def, ws), ws).some((x) => x.t === e.t))) return null;
    const el = S.kit.banner('bad', e.text); el.setAttribute('role', 'alert'); el.classList.add('kx-refused');
    return el;
  }
  function screenOf(def, name) {
    return (api, ws) => {
      const K = S.kit, { h } = PF.util, s = def.screens[name], w = def.window, no = ws.ui.modal ? null : refused(def, ws), R = (parts) => draw(def, parts, api, ws), main = () => (no ? [no] : []).concat(R(s.main));
      const shell = s.side.length || s.top.length || s.aside.length;
      const body = shell ? K.shell({ side: s.side.length ? R(s.side) : null, top: s.top.length ? R(s.top) : null, main: main(), aside: s.aside.length ? R(s.aside) : null }) : h('div', { class: 'kx-content' }, main());
      const el = K.frame(w.kind, { url: w.url, title: w.title, tabs: w.tabs, tab: w.tab, menu: w.menu, time: w.time, skin: w.skin }, body);
      el.classList.add('kx-decl');
      return el;
    };
  }
  function dialogOf(def, name) {
    return (api, ws) => {
      const { h } = PF.util, d = def.dialogs[name];
      return h('div', { class: 'kx-dlg' }, h('div', { class: 'kx-dlg-h' }, h('h3', null, d.title), h('button', { type: 'button', class: 'kx-dlg-x', 'data-t': d.close.t, 'aria-label': 'Close', onclick: () => { D.fire(def, ws, d.close); api.render(); } }, '×')), refused(def, ws), draw(def, d.parts, api, ws));
    };
  }

  /** Register a declared practice: its application, its screens and dialogs, and its lab. */
  S.declare = function (raw) {
    const { def, errors } = D.normalize(raw);
    def.errors = errors;
    D.defs[def.id] = def;
    if (errors.length && window.console) console.warn('practice "' + def.id + '":\n  ' + errors.join('\n  '));
    S.apps[def.id] = { fresh: () => D.fresh(def) };
    Object.keys(def.screens).forEach((name) => { S.screens[pre(def) + name] = screenOf(def, name); });
    Object.keys(def.dialogs).forEach((name) => { S.modals[pre(def) + name] = dialogOf(def, name); });
    const lab = {
      id: def.id, minutes: def.minutes, app: def.id, declared: true,
      steps: def.steps.map((s) => (s.kind === 'look'
        ? { id: s.id, ask: () => [{ label: PF.i18n.get('sim.ui.gotIt') || 'OK', ok: true }] }
        : s.kind === 'ask'
        ? { id: s.id, ask: () => s.answers.map((a, i) => ({ label: PF.i18n.get('sim.labs.' + def.id + '.steps.' + s.id + '.a' + (i + 1)) || a, ok: i === s.right })) }
        : { id: s.id, done: (ws) => D.done(def, ws, s), target: (ws) => D.target(def, ws, s), auto: (ws) => D.auto(def, ws, s) })),
    };
    const at = S.LABS.findIndex((l) => l.id === def.id);
    if (at > -1) S.LABS[at] = lab; else S.LABS.push(lab);
    return def;
  };
})();
