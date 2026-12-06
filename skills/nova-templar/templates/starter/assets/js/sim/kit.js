/* Simulator kit: ready-made parts for imitating a real application one to one. PF.sim.kit.
 *
 * A screen (S.screens.<name>) returns  kit.frame(kind, options, ...content). Build the content from the parts below so the copy has
 * the same regions, labels and controls as the real screen; only names, numbers and dates are made up.
 *
 *   frame(kind, o, ...kids)   the window around the screen: 'browser' { url, tabs: [label…], title } · 'app' { title, menu: [label…] }
 *                             · 'phone' { time } · 'terminal' { title } · 'plain'.  o.skin = { accent, bg, panel, text, line, radius, font }
 *                             restyles everything inside to the real product's look.
 *   shell({ side, top, main, aside })     the usual layout: navigation on the left, a bar on top, the content, an optional right pane
 *   nav(items, cur) · tabs(items, cur)    items: [{ id, label, icon?, t?, on?, off?, badge? }]
 *   bar(...kids) · grow()                 a toolbar row, and the spacer that pushes what follows to the right
 *   toggle({ t, on, label, desc, change }) · check({…}) · select({ t, value, options, change }) · field(label, control, hint)
 *   list(rows, o)                         rows: [{ id, title, sub?, meta?, avatar?, unread?, t?, on?, cur? }] (mail, chats, files, tickets)
 *   table({ cols: [{ id, label }], rows: [{…}], t?: (row) => key, on?: (row) => … })
 *   chat(messages) · composer({ t, value, placeholder, on, send, tSend, sendLabel })     messages: [{ who: 'me' | 'ai' | 'sys', name?, text, kids? }]
 *   sheet({ cols, rows, sel?, t?: (r, c) => key, on?: (r, c) => … })      a spreadsheet grid with A, B, C… and row numbers
 *   code(text, { title?, hi?: [line…] }) · term(lines) · tree(nodes)     lines: [{ k: 'cmd' | 'out' | 'ok' | 'err' | 'ask', text }]; nodes: [{ label, icon?, open?, kids?, t?, on?, cur? }]
 *   menu(items) · banner(kind, text, ...kids) · badge(text, kind) · avatar(name) · empty(text) · note(text)     note = a teaching note, NOT real UI
 *
 * Everything a step may point at takes  t: '<key>'  (it becomes data-t). A control the practice does not implement takes  off: true :
 * it is drawn like the real one, dimmed, and answers "not part of this practice". Labels of the real product are written in the
 * product's own language in the app file; explanations go through S.T(). */
(function () {
  'use strict';
  const PF = window.PF;
  const { h, md } = PF.util;
  const S = PF.sim, ui = S.ui;
  const K = (S.kit = {});
  const act = (o) => (o.off ? ui.notInSim : (e) => { if (o.on) o.on(e); });
  const cls = (...c) => c.filter(Boolean).join(' ');
  const SKIN = { accent: '--fx-accent', bg: '--fx-bg', panel: '--fx-panel', text: '--fx-text', line: '--fx-line', radius: '--fx-radius', font: '--fx-font', ink: '--fx-ink', side: '--fx-side' };

  K.frame = function (kind, o, ...kids) {
    o = o || {};
    const style = {}; Object.keys(o.skin || {}).forEach((k) => { if (SKIN[k]) style[SKIN[k]] = o.skin[k]; });
    let chrome = null;
    if (kind === 'browser') chrome = h('div', { class: 'kx-chrome browser', 'aria-hidden': 'true' },
      h('div', { class: 'kx-tabs' }, h('span', { class: 'kx-dots' }, h('i'), h('i'), h('i')), (o.tabs || [o.title || '']).map((t, i) => h('span', { class: cls('kx-tab', i === (o.tab || 0) ? 'cur' : '') }, t))),
      h('div', { class: 'kx-addr' }, h('span', { class: 'kx-navb' }, '←'), h('span', { class: 'kx-navb' }, '→'), h('span', { class: 'kx-navb' }, '⟳'), h('span', { class: 'kx-url' }, h('i', null, '🔒'), o.url || '')));
    else if (kind === 'app') chrome = h('div', { class: 'kx-chrome app', 'aria-hidden': 'true' }, h('div', { class: 'kx-title' }, h('b', null, o.title || ''), h('span', { class: 'kx-win' }, h('i', null, '–'), h('i', null, '□'), h('i', null, '×'))), o.menu ? h('div', { class: 'kx-menubar' }, o.menu.map((m) => h('span', null, m))) : null);
    else if (kind === 'phone') chrome = h('div', { class: 'kx-chrome phone', 'aria-hidden': 'true' }, h('span', null, o.time || '9:41'), h('i', { class: 'kx-notch' }), h('span', null, '▮▮▮ ᯤ ▰'));
    else if (kind === 'terminal') chrome = h('div', { class: 'kx-chrome term', 'aria-hidden': 'true' }, h('span', { class: 'kx-dots' }, h('i'), h('i'), h('i')), h('b', null, o.title || ''));
    return h('div', { class: cls('kx', 'kx-' + kind), style }, chrome, h('div', { class: 'kx-body' }, kids));
  };
  K.shell = (o) => h('div', { class: cls('kx-shell', o.aside ? 'has-aside' : '', o.side ? '' : 'no-side') }, o.side ? h('div', { class: 'kx-side' }, o.side) : null, h('div', { class: 'kx-main' }, o.top ? h('div', { class: 'kx-top' }, o.top) : null, h('div', { class: 'kx-content' }, o.main)), o.aside ? h('div', { class: 'kx-aside' }, o.aside) : null);
  const item = (it, cur, c) => h('button', { type: 'button', class: cls(c, it.id === cur ? 'cur' : '', it.off ? 'off' : ''), 'data-t': it.t || null, title: it.off ? S.T('ui.notInSim') : null, onclick: act(it) }, it.icon ? h('i', { 'aria-hidden': 'true' }, it.icon) : null, h('span', null, it.label), it.badge != null ? h('b', null, String(it.badge)) : null);
  K.nav = (items, cur) => h('nav', { class: 'kx-nav' }, items.map((it) => (it.head ? h('div', { class: 'kx-nav-h' }, it.head) : item(it, cur, 'kx-nav-i'))));
  K.tabs = (items, cur) => h('div', { class: 'kx-tabbar', role: 'tablist' }, items.map((it) => item(it, cur, 'kx-tabbtn')));
  K.bar = (...kids) => h('div', { class: 'kx-bar' }, kids);
  K.grow = () => h('span', { class: 'fx-grow' });
  K.toggle = (o) => h('div', { class: 'kx-set' }, h('div', { class: 'kx-set-l' }, h('b', null, o.label), o.desc ? h('small', null, o.desc) : null), h('button', { type: 'button', role: 'switch', 'aria-checked': o.on ? 'true' : 'false', 'aria-label': o.label, class: cls('kx-switch', o.on ? 'on' : '', o.off ? 'off' : ''), 'data-t': o.t || null, onclick: o.off ? ui.notInSim : () => o.change && o.change(!o.on) }, h('i')));
  K.check = (o) => h('label', { class: cls('kx-check', o.off ? 'off' : '') }, h('input', { type: 'checkbox', checked: o.on ? true : null, 'data-t': o.t || null, onchange: o.off ? ui.notInSim : (e) => o.change && o.change(e.target.checked) }), h('span', null, o.label));
  K.select = (o) => h('select', { class: 'fx-input kx-select', 'data-t': o.t || null, 'aria-label': o.label || null, onchange: (e) => o.change && o.change(e.target.value) }, o.options.map((x) => { const v = typeof x === 'string' ? { value: x, label: x } : x; return h('option', { value: v.value, selected: v.value === o.value ? true : null }, v.label); }));
  K.field = (label, control, hint) => h('label', { class: 'fx-field' }, h('span', null, label), control, hint ? h('small', { class: 'kx-hint' }, hint) : null);
  K.avatar = (name) => h('span', { class: 'kx-avatar', 'aria-hidden': 'true' }, String(name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase());
  K.badge = (text, kind) => h('span', { class: cls('kx-badge', kind) }, text);
  K.list = (rows, o) => h('ul', { class: cls('kx-list', o && o.dense ? 'dense' : '') }, rows.map((r) => h('li', { class: cls(r.cur ? 'cur' : '', r.unread ? 'unread' : '', r.off ? 'off' : ''), 'data-t': r.t || null, tabindex: r.on || r.off ? '0' : null, onclick: r.on || r.off ? act(r) : null, onkeydown: r.on ? (e) => { if (e.key === 'Enter') r.on(e); } : null }, r.avatar ? K.avatar(r.avatar) : r.icon ? h('i', { class: 'kx-li-ico', 'aria-hidden': 'true' }, r.icon) : null, h('div', { class: 'kx-li-b' }, h('b', null, r.title), r.sub ? h('span', null, r.sub) : null), r.meta ? h('small', null, r.meta) : null)));
  K.table = (o) => h('div', { class: 'kx-tablewrap' }, h('table', { class: 'kx-table' }, h('thead', null, h('tr', null, o.cols.map((c) => h('th', null, c.label)))), h('tbody', null, o.rows.map((r) => h('tr', { class: r.cur ? 'cur' : '', 'data-t': o.t ? o.t(r) : null, onclick: o.on ? () => o.on(r) : null }, o.cols.map((c) => h('td', null, r[c.id] instanceof Node ? r[c.id] : r[c.id] == null ? '' : String(r[c.id]))))))));
  K.chat = (msgs) => h('div', { class: 'kx-chat' }, msgs.map((m) => h('div', { class: 'kx-msg ' + (m.who || 'ai') }, m.who === 'sys' ? null : h('span', { class: 'kx-who' }, m.name || (m.who === 'me' ? 'You' : 'AI')), h('div', { class: 'kx-bubble' }, m.text ? h('div', { html: md(m.text) }) : null, m.kids || null))));
  K.composer = (o) => { const inp = ui.input({ t: o.t, value: o.value, placeholder: o.placeholder, on: o.on }); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && o.send) o.send(); }); return h('div', { class: 'kx-composer' }, o.before || null, inp, ui.btn(o.sendLabel || '↑', { primary: true, t: o.tSend, off: o.sendOff, on: o.send })); };
  K.sheet = (o) => h('div', { class: 'kx-tablewrap' }, h('table', { class: 'kx-sheet' }, h('thead', null, h('tr', null, h('th'), o.cols.map((c, i) => h('th', null, String.fromCharCode(65 + i))))), h('tbody', null, [o.cols].concat(o.rows).map((row, r) => h('tr', null, h('th', null, String(r + 1)), row.map((v, c) => h('td', { class: cls(r === 0 ? 'head' : '', o.sel && o.sel[0] === r && o.sel[1] === c ? 'sel' : '', typeof v === 'number' ? 'num' : ''), 'data-t': o.t ? o.t(r, c) : null, onclick: o.on ? () => o.on(r, c) : null }, v == null ? '' : String(v))))))));
  K.code = (text, o) => h('div', { class: 'kx-code' }, o && o.title ? h('div', { class: 'kx-code-h' }, o.title) : null, h('pre', null, String(text).split('\n').map((ln, i) => h('div', { class: cls('kx-ln', o && o.hi && o.hi.includes(i + 1) ? 'hi' : ''), 'data-t': o && o.t ? o.t(i + 1) : null }, h('i', null, String(i + 1)), h('span', null, ln || ' ')))));
  K.term = (lines) => h('div', { class: 'kx-term' }, lines.map((l) => h('div', { class: 'kx-tl ' + (l.k || 'out') }, l.k === 'cmd' ? h('i', null, l.prompt || '$') : null, h('span', null, l.text), l.kids || null)));
  K.tree = (nodes) => h('ul', { class: 'kx-tree' }, nodes.map((n) => h('li', null, h('button', { type: 'button', class: cls('kx-node', n.cur ? 'cur' : '', n.off ? 'off' : ''), 'data-t': n.t || null, onclick: act(n) }, h('i', { 'aria-hidden': 'true' }, n.icon || (n.kids ? (n.open ? '📂' : '📁') : '📄')), n.label), n.kids && n.open ? K.tree(n.kids) : null)));
  K.menu = (items) => h('div', { class: 'kx-menu', role: 'menu' }, items.map((it) => (it.sep ? h('hr') : item(it, null, 'kx-menu-i'))));
  K.banner = (kind, text, ...kids) => h('div', { class: 'kx-banner ' + (kind || 'info') }, h('span', { html: md(text) }), kids);
  K.empty = (text) => h('div', { class: 'fx-empty' }, text);
  K.note = (text) => h('div', { class: 'fx-note', html: md(text) });
})();
