/* Guidebook layouts: how the key points of a section are drawn. PF.deckLayouts.
 *
 * A section names one layout in deck/slides.json ("layout": "timeline"), or several for groups of its points
 * ("blocks": [{ "layout": "versus", "pts": [0, 1] }, { "layout": "bars", "pts": [2, 3, 4] }]). With no name (or a legacy
 * "widget" / "table" / "media") the layout is picked from the shape of the data: PF.deckLayouts.pick().
 *
 * Contract every layout keeps, so narration, the bubble, search and admin.html work with all of them:
 *   - the root is  <div class="pts <name>">  and each point is an HTML element  .pt[data-i="<index in slide.points>"]
 *   - a drawn mark of a point (a chart dot, a pin on a picture, a node of a diagram) is  .mk[data-i]
 *   - "data-bub" on the root says where the narration bubble goes: missing = right after the point, "after" = after the layout
 *
 * A layout is registered with reg(name, meta, fn):
 *   meta = { g: group, n: [min, max] points, need: [...], best: 'what it is best for', bub?, media? }
 *   need = v (a number per point) · v2 (a pair) · vs (a list) · tag · c (cells) · tone · at · media · axes · center · cols
 *   fn(items, env) -> element;  items = [{ p: structure, t: text, i: index }];  env = { slide, tx, T, lang, id, media(), saved, save() }
 * Figures (numbers and charts) are in charts.js. The catalogue with selection rules: references/layouts.md in the skill. */
(function () {
  'use strict';
  const PF = window.PF;
  const { h, md } = PF.util;
  const L = (PF.deckLayouts = { META: {}, fn: {}, SAMPLES: {} });
  const reg = (L.reg = (name, meta, fn, sample) => { L.META[name] = meta; L.fn[name] = fn; if (sample) L.SAMPLES[name] = sample; });
  const plain = (L.plain = (s) => String(s == null ? '' : s).replace(/\*\*|`/g, ''));

  // ------------------------------------------------------------------ building blocks
  /** What leads a point: its figure, its icon, or its number in the list. */
  const lead = (L.lead = (it, k) => (it.p.stat ? h('div', { class: 'pt-stat' }, it.p.stat) : it.p.icon ? h('div', { class: 'pt-ico', 'aria-hidden': 'true' }, it.p.icon) : h('div', { class: 'pt-no' }, String(k + 1))));
  const body = (L.body = (it, ...extra) => h('div', { class: 'pt-body' }, it.t.h ? h('h4', { html: md(it.t.h) }) : null, it.t.t ? h('p', { html: md(it.t.t) }) : null, extra));
  const P = (L.P = (it, cls, ...kids) => h('div', { class: ['pt'].concat(cls || []), 'data-i': String(it.i) }, kids));
  const box = (L.box = (name, attrs, ...kids) => h('div', Object.assign({ class: 'pts ' + name }, attrs || {}), kids));
  const mark = (it, k) => it.p.icon || String(k + 1);
  const AFTER = { 'data-bub': 'after' };

  // ------------------------------------------------------------------ cards and lists
  reg('grid', { g: 'cards', n: [2, 9], best: 'Independent points of similar weight' },
    (its) => box('grid', null, its.map((it, k) => P(it, null, lead(it, k), body(it)))), 'text4');

  reg('list', { g: 'cards', n: [2, 10], best: 'Longer explanations read from top to bottom, without boxes' },
    (its) => box('list', null, its.map((it, k) => P(it, null, lead(it, k), body(it)))), 'text4');

  reg('numbered', { g: 'cards', n: [2, 6], best: 'A short set of rules or principles to remember' },
    (its) => box('numbered', null, its.map((it, k) => P(it, null, h('div', { class: 'no-big', 'aria-hidden': 'true' }, String(k + 1).padStart(2, '0')), body(it)))), 'text3');

  reg('spotlight', { g: 'cards', n: [3, 6], best: 'One main idea and the points that support it (the first point is the main one)' },
    (its) => box('spotlight', null, P(its[0], 'hero', lead(its[0], 0), body(its[0])), h('div', { class: 'spot-rest' }, its.slice(1).map((it, k) => P(it, null, lead(it, k + 1), body(it))))), 'text4');

  const BENTO = { 2: [3, 3], 3: [6, 3, 3], 4: [4, 2, 2, 4], 5: [3, 3, 2, 2, 2], 6: [4, 2, 2, 4, 3, 3], 7: [4, 2, 2, 2, 2, 3, 3], 8: [4, 2, 2, 4, 3, 3, 3, 3], 9: [4, 2, 2, 4, 2, 2, 2, 3, 3] };
  reg('bento', { g: 'cards', n: [3, 9], best: 'Points of unequal weight shown as a mosaic (wider tiles first)', bub: 'after' },
    (its) => { const sp = BENTO[its.length] || []; return box('bento', AFTER, its.map((it, k) => h('div', { class: ['pt', (sp[k] || 2) >= 4 ? 'wide' : '', 'tint' + (k % 4)], 'data-i': String(it.i), style: { '--span': String(sp[k] || 2) } }, lead(it, k), body(it)))); }, 'text5');

  reg('zigzag', { g: 'cards', n: [3, 6], best: 'A walk through a few stops, alternating left and right of one line' },
    (its) => box('zigzag', null, its.map((it, k) => P(it, k % 2 ? 'r' : 'l', h('div', { class: 'zz-dot', 'aria-hidden': 'true' }, mark(it, k)), body(it)))), 'text4');

  reg('icons', { g: 'cards', n: [3, 6], best: 'Short labels with an icon: a light strip, no boxes' },
    (its) => box('icons', null, its.map((it, k) => P(it, null, h('div', { class: 'ic-badge', 'aria-hidden': 'true' }, mark(it, k)), body(it)))), 'short4');

  // ------------------------------------------------------------------ sequence and process
  reg('flow', { g: 'sequence', n: [3, 6], best: 'Steps in order, left to right, with short text', bub: 'after' },
    (its) => box('flow', Object.assign({ style: { '--n': String(its.length) } }, AFTER), its.map((it, k) => P(it, null, h('div', { class: 'st-dot', 'aria-hidden': 'true' }, mark(it, k)), body(it)))), 'seq4');

  reg('steps', { g: 'sequence', n: [3, 9], best: 'Steps in order with longer text: a vertical stepper' },
    (its) => box('steps', null, its.map((it, k) => P(it, null, h('div', { class: 'st-dot', 'aria-hidden': 'true' }, String(k + 1)), body(it)))), 'seq4');

  reg('timeline', { g: 'sequence', n: [3, 12], need: ['tag'], best: 'Dated events: each point has a date or period in "tag"' },
    (its) => box('timeline', null, its.map((it) => P(it, it.p.tone || null, h('div', { class: 'tl-tag' }, it.t.tag || ''), h('div', { class: 'st-dot', 'aria-hidden': 'true' }, it.p.icon || ''), body(it)))), 'dated5');

  reg('roadmap', { g: 'sequence', n: [3, 5], best: 'Phases of a plan: one band of arrows, text under each phase', bub: 'after' },
    (its) => box('roadmap', Object.assign({ style: { '--n': String(its.length) } }, AFTER), its.map((it, k) => P(it, null, h('div', { class: 'rm-seg' }, h('b', null, it.t.tag || String(k + 1)), it.p.icon ? h('span', { 'aria-hidden': 'true' }, it.p.icon) : null), body(it)))), 'seq4');

  /** A drawing beside the list of points: nodes on a ring (cycle), spokes from a centre (hub) or overlapping circles (venn). */
  function radial(kind, its, env) {
    const n = its.length, R = 39, pos = its.map((it, k) => { const a = ((-90 + (360 * k) / n) * Math.PI) / 180; return [50 + R * Math.cos(a), 50 + R * Math.sin(a)]; });
    let svg = '';
    if (kind === 'hub') svg = pos.map(([x, y]) => '<line x1="50" y1="50" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '"/>').join('');
    else svg = '<circle cx="50" cy="50" r="' + R + '"/>' + its.map((it, k) => { const a = -90 + (360 * (k + 0.5)) / n, r = (a * Math.PI) / 180; return '<path d="M-2.2 -2.6L2.4 0L-2.2 2.6z" transform="translate(' + (50 + R * Math.cos(r)).toFixed(1) + ' ' + (50 + R * Math.sin(r)).toFixed(1) + ') rotate(' + (a + 90).toFixed(1) + ')"/>'; }).join('');
    const fig = h('div', { class: 'rad-fig', 'aria-hidden': 'true' }, h('div', { class: 'rad-svg', html: '<svg viewBox="0 0 100 100">' + svg + '</svg>' }),
      env.tx.center ? h('div', { class: 'rad-mid', html: md(env.tx.center) }) : null,
      its.map((it, k) => h('div', { class: 'mk rad-node', 'data-i': String(it.i), style: { left: pos[k][0].toFixed(1) + '%', top: pos[k][1].toFixed(1) + '%' } }, h('b', null, mark(it, k)), h('span', null, plain(it.t.h)))));
    return box(kind + ' radial', null, fig, h('div', { class: 'rad-list' }, its.map((it, k) => P(it, null, lead(it, k), body(it)))));
  }
  reg('cycle', { g: 'sequence', n: [3, 8], best: 'A loop that repeats (plan, do, check): nodes on a ring; "center" names the loop' }, (its, env) => radial('cycle', its, env), 'loop4');

  reg('funnel', { g: 'sequence', n: [3, 6], best: 'Stages that narrow: each stage keeps less than the one before' },
    (its) => box('funnel', null, its.map((it, k) => P(it, null, h('div', { class: 'fn-bar', style: { '--w': (100 - (k * 56) / Math.max(1, its.length - 1)).toFixed(0) + '%', '--k': String(k) } }, it.p.stat ? h('b', null, it.p.stat) : null, h('span', { html: md(it.t.h || '') })), it.t.t ? h('p', { html: md(it.t.t) }) : null))), 'funnel4');

  reg('stairs', { g: 'sequence', n: [3, 5], best: 'Levels that build on each other (maturity, autonomy): each step is higher', bub: 'after' },
    (its) => box('stairs', Object.assign({ style: { '--n': String(its.length) } }, AFTER), its.map((it, k) => P(it, null, h('div', { class: 'sr-top', style: { '--k': String(k) } }, h('b', null, String(k + 1)), it.p.icon ? h('span', { 'aria-hidden': 'true' }, it.p.icon) : null), body(it)))), 'levels3');

  // ------------------------------------------------------------------ comparison
  reg('versus', { g: 'compare', n: [2, 2], best: 'Two options side by side', bub: 'after' },
    (its, env) => box('versus', AFTER, P(its[0], 'a', lead(its[0], 0), body(its[0])), h('div', { class: 'vs-badge', 'aria-hidden': 'true' }, env.T('lyVs')), P(its[1], 'b', lead(its[1], 1), body(its[1]))), 'two');

  reg('beforeafter', { g: 'compare', n: [2, 2], best: 'One thing before and after a change', bub: 'after' },
    (its, env) => box('beforeafter', AFTER, P(its[0], 'before', h('span', { class: 'ba-tag' }, env.T('lyBefore')), body(its[0])), h('div', { class: 'ba-arrow', 'aria-hidden': 'true' }, '→'), P(its[1], 'after', h('span', { class: 'ba-tag' }, env.T('lyAfter')), body(its[1]))), 'two');

  const TONES = { ok: ['✓', 'lyDo'], bad: ['✕', 'lyDont'], warn: ['!', 'lyCare'], wait: ['…', 'lyLater'] };
  reg('dodont', { g: 'compare', n: [2, 12], need: ['tone'], best: 'Two or three groups by judgement: do / do not, ready / waiting ("tone" per point: ok, bad, warn, wait; "cols" renames the groups)' },
    (its, env) => {
      const tones = []; its.forEach((it) => { const t = it.p.tone || 'ok'; if (!tones.includes(t)) tones.push(t); });
      return box('dodont', { style: { '--n': String(tones.length) } }, tones.map((tone, j) => h('div', { class: 'dd-col ' + tone },
        h('div', { class: 'dd-h' }, h('i', { 'aria-hidden': 'true' }, (TONES[tone] || TONES.ok)[0]), (env.tx.cols || [])[j] || env.T((TONES[tone] || TONES.ok)[1])),
        its.filter((it) => (it.p.tone || 'ok') === tone).map((it) => P(it, null, h('span', { class: 'dd-mark', 'aria-hidden': 'true' }, it.p.icon || (TONES[tone] || TONES.ok)[0]), body(it))))));
    }, 'tone6');

  reg('matrix', { g: 'compare', n: [4, 4], need: ['axes'], best: 'Four cases on two axes (points in reading order: top left, top right, bottom left, bottom right)', bub: 'after' },
    (its, env) => { const ax = env.tx.axes || {}, x = ax.x || ['', ''], y = ax.y || ['', '']; return box('matrix', AFTER, h('div', { class: 'mx-y', 'aria-hidden': 'true' }, h('span', null, y[1]), h('span', null, y[0])), h('div', { class: 'mx-grid' }, its.map((it, k) => P(it, 'q' + k, lead(it, k), body(it)))), h('div', { class: 'mx-x' }, h('span', null, x[0]), h('span', null, x[1]))); }, 'quad');

  reg('spectrum', { g: 'compare', n: [2, 6], need: ['v', 'axes'], best: 'Positions between two poles: "v" 0-100 places each point on the scale; axes.x names the two ends' },
    (its, env) => { const x = (env.tx.axes || {}).x || ['', '']; return box('spectrum', null, h('div', { class: 'sx-scale' }, h('div', { class: 'sx-ends' }, h('span', null, x[0]), h('span', null, x[1])), h('div', { class: 'sx-bar' }, its.map((it, k) => h('div', { class: 'mk sx-pin', 'data-i': String(it.i), style: { left: Math.max(0, Math.min(100, +it.p.v || 0)) + '%' } }, String(k + 1))))), h('div', { class: 'sx-list' }, its.map((it, k) => P(it, null, h('div', { class: 'pt-no' }, String(k + 1)), body(it))))); }, 'spec4');

  const cell = (c) => (/^(✓|✔|yes)$/i.test(String(c).trim()) ? h('span', { class: 'cm-yes' }, '✓') : /^(✕|✗|✘|no)$/i.test(String(c).trim()) ? h('span', { class: 'cm-no' }, '✕') : /^(—|-|–)$/.test(String(c).trim()) ? h('span', { class: 'cm-na' }, '—') : h('span', { html: md(c) }));
  reg('compare', { g: 'compare', n: [2, 14], need: ['c', 'cols'], best: 'The same questions answered for every item: a table (each point has "c" cells; "cols" are the headings; "hi" highlights a column)' },
    (its, env) => {
      const cols = env.tx.cols || [], hi = env.slide.hi;
      return box('compare', null, h('div', { class: 'cm-scroll' }, h('table', null,
        h('thead', null, h('tr', null, cols.map((c, j) => h('th', { scope: 'col', class: hi === j ? 'hi' : '' }, c)))),
        h('tbody', null, its.map((it) => { const cs = it.t.c || []; return h('tr', { class: 'pt', 'data-i': String(it.i) }, h('th', { scope: 'row' }, it.p.icon ? h('span', { class: 'cm-ico', 'aria-hidden': 'true' }, it.p.icon) : null, h('span', { html: md(it.t.h || '') }), it.t.t ? h('small', { html: md(it.t.t) }) : null), cs.map((c, j) => h('td', { class: hi === j + 1 ? 'hi' : '', 'data-pen': j === cs.length - 1 ? '' : null }, cell(c)))); })))));
    }, 'cells3');

  reg('pairs', { g: 'compare', n: [2, 10], need: ['c'], best: 'Each item has two sides: give and get, input and output, who does and who checks ("c": [left, right]; "cols" names the sides)' },
    (its, env) => { const cols = env.tx.cols || []; return box('pairs', null, cols.length ? h('div', { class: 'pr-head', 'aria-hidden': 'true' }, h('span'), h('span', null, cols[0] || ''), h('span'), h('span', null, cols[1] || '')) : null,
      its.map((it) => { const c = it.t.c || []; return P(it, null, h('div', { class: 'pr-l' }, it.p.icon ? h('span', { class: 'pr-ico', 'aria-hidden': 'true' }, it.p.icon) : null, h('h4', { html: md(it.t.h || '') })), h('div', { class: 'pr-a', 'data-k': cols[0] || '', html: md(c[0] || '') }), h('div', { class: 'pr-arrow', 'aria-hidden': 'true' }, '→'), h('div', { class: 'pr-b', 'data-k': cols[1] || '', html: md(c[1] || '') }), it.t.t ? h('p', { class: 'pr-t', html: md(it.t.t) }) : null); })); }, 'cells2');

  reg('defs', { g: 'compare', n: [2, 12], best: 'Terms and what they mean: a definition list' },
    (its) => box('defs', null, its.map((it) => P(it, null, h('div', { class: 'df-term' }, it.p.icon ? h('span', { 'aria-hidden': 'true' }, it.p.icon) : null, h('h4', { html: md(it.t.h || '') })), h('div', { class: 'df-def' }, it.t.t ? h('p', { html: md(it.t.t) }) : null)))), 'text4');

  // ------------------------------------------------------------------ structure
  reg('layers', { g: 'structure', n: [3, 7], best: 'A stack: each layer rests on the one below; a point with "span": "side" runs beside all layers' },
    (its) => { const main = its.filter((it) => it.p.span !== 'side'), side = its.filter((it) => it.p.span === 'side'); return box('layers' + (side.length ? ' has-side' : ''), null, h('div', { class: 'la-stack' }, main.map((it, k) => P(it, null, h('div', { class: 'la-tab', style: { '--k': String(k), '--n': String(main.length) }, 'aria-hidden': 'true' }, mark(it, k)), body(it)))), side.length ? h('div', { class: 'la-side' }, side.map((it, k) => P(it, 'side', lead(it, k), body(it)))) : null); }, 'layers5');

  reg('pyramid', { g: 'structure', n: [3, 5], best: 'A hierarchy with few at the top and many at the base' },
    (its) => box('pyramid', null, its.map((it, k) => P(it, null, h('div', { class: 'py-shape', 'aria-hidden': 'true', style: { '--a': ((k / its.length) * 100).toFixed(1) + '%', '--b': (((k + 1) / its.length) * 100).toFixed(1) + '%', '--k': String(k) } }, h('b', null, mark(it, k))), body(it)))), 'levels3');

  reg('hub', { g: 'structure', n: [3, 8], need: ['center'], best: 'One thing in the middle and what surrounds it ("center" names the middle)' }, (its, env) => radial('hub', its, env), 'hub5');

  reg('tree', { g: 'structure', n: [2, 5], need: ['center'], best: 'One root and its branches ("center" names the root)', bub: 'after' },
    (its, env) => box('tree', AFTER, h('div', { class: 'tr-root', html: md(env.tx.center || '') }), h('div', { class: 'tr-kids', style: { '--n': String(its.length) } }, its.map((it, k) => P(it, null, lead(it, k), body(it))))), 'hub3');

  reg('venn', { g: 'structure', n: [2, 3], best: 'Two or three things that overlap ("center" names the overlap)' },
    (its, env) => box('venn radial', null, h('div', { class: 'rad-fig vn n' + its.length, 'aria-hidden': 'true' }, its.map((it, k) => h('div', { class: 'mk vn-c c' + k, 'data-i': String(it.i) }, h('span', null, plain(it.t.h)))), env.tx.center ? h('div', { class: 'vn-mid', html: md(env.tx.center) }) : null), h('div', { class: 'rad-list' }, its.map((it, k) => P(it, 'c' + k, h('div', { class: 'vn-key', 'aria-hidden': 'true' }), body(it))))), 'hub3');

  reg('nested', { g: 'structure', n: [2, 5], best: 'One thing inside another (scope, containment): the first point is the outermost', bub: 'after' },
    (its) => { let inner = null; for (let k = its.length - 1; k >= 0; k--) { const it = its[k]; inner = P(it, 'lv' + k, h('div', { class: 'ns-h' }, it.p.icon ? h('span', { 'aria-hidden': 'true' }, it.p.icon) : null, h('h4', { html: md(it.t.h || '') }), it.t.t ? h('p', { html: md(it.t.t) }) : null), inner); } return box('nested', AFTER, inner); }, 'levels3');

  // ------------------------------------------------------------------ emphasis
  reg('quote', { g: 'emphasis', n: [1, 4], best: 'A sentence worth quoting (the first point: "h" is the quote, "t" who said it); other points follow as notes' },
    (its) => box('quote', null, P(its[0], 'q', h('blockquote', { html: md(its[0].t.h || '') }), its[0].t.t ? h('cite', { html: md(its[0].t.t) }) : null), its.length > 1 ? h('div', { class: 'q-rest' }, its.slice(1).map((it, k) => P(it, null, lead(it, k), body(it)))) : null), 'quote3');

  reg('callout', { g: 'emphasis', n: [1, 4], best: 'One statement that must not be missed, with up to three short points under it' },
    (its) => box('callout', null, P(its[0], 'main', its[0].p.icon || its[0].p.stat ? h('div', { class: 'co-ico', 'aria-hidden': 'true' }, its[0].p.stat || its[0].p.icon) : null, body(its[0])), its.length > 1 ? h('div', { class: 'co-rest' }, its.slice(1).map((it, k) => P(it, null, lead(it, k), body(it)))) : null), 'text3');

  reg('checklist', { g: 'emphasis', n: [2, 12], best: 'Things to do: the reader ticks them off (kept in this browser)' },
    (its, env) => {
      const done = new Set((env.saved && env.saved.ck) || []), count = h('span', { class: 'ck-count' }), bar = h('i');
      const upd = () => { count.textContent = done.size + ' / ' + its.length; bar.style.width = (done.size / its.length) * 100 + '%'; };
      const root = box('checklist', null, h('div', { class: 'ck-head' }, h('div', { class: 'ck-bar' }, bar), count), its.map((it) => {
        const row = P(it, done.has(it.i) ? 'done' : null, h('label', { class: 'ck-box' }, h('input', { type: 'checkbox', checked: done.has(it.i) ? true : null, 'aria-label': plain(it.t.h), onchange: (e) => { if (e.target.checked) done.add(it.i); else done.delete(it.i); row.classList.toggle('done', e.target.checked); upd(); env.save({ ck: [...done] }); } }), h('i', { 'aria-hidden': 'true' })), body(it));
        return row;
      }));
      upd(); return root;
    }, 'text4');

  // ------------------------------------------------------------------ pictures
  reg('annotated', { g: 'media', n: [1, 9], need: ['media', 'at'], media: true, best: 'A screenshot or diagram with numbered pins ("at": [x%, y%] or a region [x%, y%, w%, h%] per point)' },
    (its, env) => {
      const m = (env.slide.media || [])[0], f = typeof m === 'string' ? { file: m } : m || {};
      return box('annotated', null, h('div', { class: 'an-fig' }, h('img', { src: f.file || '', alt: f.alt || '', loading: 'lazy' }), its.map((it, k) => { const at = it.p.at; if (!at) return null; return at.length >= 4 ? h('div', { class: 'mk an-box', 'data-i': String(it.i), style: { left: at[0] + '%', top: at[1] + '%', width: at[2] + '%', height: at[3] + '%' } }, h('b', null, String(k + 1))) : h('div', { class: 'mk an-pin', 'data-i': String(it.i), style: { left: at[0] + '%', top: at[1] + '%' } }, String(k + 1)); })),
        h('div', { class: 'an-list' }, its.map((it, k) => P(it, null, h('div', { class: 'pt-no' }, String(k + 1)), body(it)))));
    }, 'annot3');

  reg('split', { g: 'media', n: [1, 6], need: ['media'], media: true, best: 'A picture or video that stays in view while the points beside it are read' },
    (its, env) => box('split', null, h('div', { class: 'sp-media' }, (env.slide.media || []).map((m) => env.media(m))), h('div', { class: 'sp-list' }, its.map((it, k) => P(it, null, lead(it, k), body(it))))), 'media3');

  // ------------------------------------------------------------------ choosing and drawing
  const PSEUDO = ['cover', 'chapter', 'media', 'widget', 'table', 'auto'];
  const isNum = (x) => typeof x === 'number' && isFinite(x);
  const hash = (s) => { let x = 0; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };

  /** The layout that fits the shape of the data when the section names none. Uses the structure and the English text only, so every language gets the same layout. */
  L.pick = function (slide, en, prev) {
    const ps = slide.points || [], n = ps.length, tp = (en && en.points) || [], media = (slide.media || []).length;
    if (!n) return null;
    const all = (f) => ps.every(f), cells = tp.length && tp.every((t) => Array.isArray(t.c)) ? Math.max(...tp.map((t) => t.c.length)) : 0;
    if (media && ps.some((p) => p.at)) return 'annotated';
    if (all((p) => Array.isArray(p.v) && p.v.length === 2 && p.v.every(isNum))) return slide.chart && slide.chart.xy ? 'scatter' : 'dumbbell';
    if (all((p) => Array.isArray(p.v) && p.v.length > 2)) return en && en.cols ? 'heatmap' : 'stacked';
    if (all((p) => isNum(p.v))) {
      const vs = ps.map((p) => p.v), pct = vs.every((v) => v >= 0 && v <= 100) && slide.chart && slide.chart.unit === '%';
      if (vs.some((v) => v < 0)) return 'diverging';
      if (slide.chart && slide.chart.whole && n <= 6) return 'segments';
      if (tp.length && tp.every((t) => t.tag)) return 'line';
      if (pct) return n <= 4 ? 'waffle' : 'meters';
      return 'bars';
    }
    if (all((p) => p.stat)) return ps.some((p) => p.delta || p.trend) ? 'kpi' : 'stats';
    if (cells >= 2) return cells === 2 ? 'pairs' : 'compare';
    if (ps.some((p) => p.tone)) return 'dodont';
    if (tp.length && tp.every((t) => t.tag)) return n <= 5 ? 'roadmap' : 'timeline';
    if (ps.some((p) => p.span === 'side')) return 'layers';
    if (en && en.axes && n === 4) return 'matrix';
    if (en && en.center) return 'hub';
    const len = tp.length ? tp.reduce((a, t) => a + String(t.t || '').length, 0) / tp.length : 80;
    let c;
    if (n === 1) c = ['callout'];
    else if (n === 2) c = ['versus', 'list'];
    else if (media && n <= 4) c = ['split', 'list'];
    else if (len < 45) c = ['icons', 'numbered', 'grid'];
    else if (n === 3) c = len > 150 ? ['list', 'zigzag', 'numbered'] : ['numbered', 'zigzag', 'grid', 'list'];
    else if (n === 4) c = ['grid', 'bento', 'zigzag', 'list'];
    else if (n <= 6) c = ['spotlight', 'bento', 'grid', 'list'];
    else c = ['grid', 'bento', 'list'];
    const k = hash(slide.id || '') % c.length;
    return c[k] === prev ? c[(k + 1) % c.length] : c[k];
  };

  /** The layout of every section of the deck (named or picked), so neighbours can be told apart. */
  L.resolve = function (deck, enText) {
    const out = {}; let prev = null;
    (deck || []).forEach((s) => {
      if (s.layout === 'chapter' || s.layout === 'cover') { out[s.id] = s.layout; return; }
      const named = s.layout && !PSEUDO.includes(s.layout) && L.fn[s.layout] ? s.layout : null;
      const name = (s.blocks && s.blocks.length ? s.blocks.map((b) => b.layout).join('+') : null) || named || L.pick(s, (enText || {})[s.id], prev);
      out[s.id] = name; if (name) prev = name;
    });
    return out;
  };
  /** Does the section's layout draw the section's pictures itself (so the gallery is not drawn twice)? */
  L.usesMedia = (name) => String(name || '').split('+').some((x) => (L.META[x] || {}).media);

  L.make = function (name, items, env) {
    const fn = L.fn[name] || L.fn.grid, el = fn(items, env), meta = L.META[name] || {};
    el.dataset.ly = name; if (meta.bub && !el.dataset.bub) el.dataset.bub = meta.bub;
    return el;
  };
  /** All point blocks of one section. `name` is the resolved layout ("versus+bars" for blocks). */
  L.render = function (slide, name, env) {
    const pts = env.tx.points || [], all = (slide.points || []).map((p, i) => ({ p, t: pts[i] || {}, i }));
    if (slide.blocks && slide.blocks.length) return slide.blocks.map((b) => L.make(b.layout, (b.pts || []).map((i) => all[i]).filter(Boolean), Object.assign({}, env, { block: b, slide: Object.assign({}, slide, b.chart ? { chart: b.chart } : {}) })));
    return [L.make(name, all, env)];
  };

  // ------------------------------------------------------------------ samples (the layout gallery and the ?qa smoke test)
  const POOL = [['📚', 'Catalogue', 'Every book gets one record, so a search finds it in seconds.'], ['🪪', 'Membership', 'A card links each loan to a reader and keeps reminders polite.'], ['🕒', 'Opening hours', 'Evening hours twice a week reach readers who work during the day.'], ['🧒', 'Story time', 'A weekly reading hour brings families in and builds the habit.'], ['💻', 'Public computers', 'Six desks with a time limit, booked at the front desk.'], ['🚚', 'Home delivery', 'Volunteers bring books to readers who cannot visit.']];
  const pool = (n, f) => ({ points: POOL.slice(0, n).map((x, k) => Object.assign({ icon: x[0] }, f ? f(k) : {})), text: { points: POOL.slice(0, n).map((x) => ({ h: x[1], t: x[2] })) } });
  const SHOT = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#f4f6fb"/><rect width="640" height="44" fill="#1d4ed8"/><rect x="20" y="64" width="150" height="276" rx="8" fill="#fff" stroke="#d5dbe8"/><rect x="190" y="64" width="430" height="120" rx="8" fill="#fff" stroke="#d5dbe8"/><rect x="190" y="204" width="430" height="136" rx="8" fill="#fff" stroke="#d5dbe8"/><rect x="210" y="84" width="180" height="14" rx="4" fill="#b7c1d6"/><rect x="210" y="110" width="320" height="10" rx="4" fill="#d5dbe8"/><rect x="500" y="140" width="100" height="28" rx="6" fill="#2563eb"/></svg>');
  L.SHAPES = {
    text3: () => pool(3), text4: () => pool(4), text5: () => pool(5),
    short4: () => { const s = pool(4); s.text.points.forEach((p) => { p.t = p.t.split(',')[0].split(' ').slice(0, 5).join(' ') + '.'; }); return s; },
    seq4: () => ({ points: [{}, {}, {}, {}], text: { points: [{ h: 'Ask', t: 'The reader says what they are looking for.', tag: 'Week 1' }, { h: 'Search', t: 'The catalogue lists every copy and where it stands.', tag: 'Week 2' }, { h: 'Borrow', t: 'The card is scanned and the due date is printed.', tag: 'Week 3' }, { h: 'Return', t: 'The book goes back on the shelf the same day.', tag: 'Week 4' }] } }),
    loop4: () => { const s = L.SHAPES.seq4(); s.text.center = 'One loan'; return s; },
    dated5: () => ({ points: [{}, {}, {}, { tone: 'next' }, { tone: 'next' }], text: { points: [{ tag: '2021', h: 'Reading room opens', t: 'Forty seats and one long table.' }, { tag: '2022', h: 'Online catalogue', t: 'Readers reserve from home.' }, { tag: '2023', h: 'Evening hours', t: 'Open until nine on two days.' }, { tag: '2025', h: 'Second branch', t: 'A small branch near the station.' }, { tag: '2026', h: 'Shared card', t: 'One card for both branches.' }] } }),
    funnel4: () => ({ points: [{ stat: '1,200' }, { stat: '640' }, { stat: '310' }, { stat: '95' }], text: { points: [{ h: 'Visitors', t: 'People who walk in during a month.' }, { h: 'Members', t: 'Visitors who hold a card.' }, { h: 'Borrowers', t: 'Members who took a book home.' }, { h: 'Regulars', t: 'Borrowers who come back every week.' }] } }),
    levels3: () => ({ points: [{ icon: '🌱' }, { icon: '🌿' }, { icon: '🌳' }], text: { points: [{ h: 'Reader', t: 'Borrows and returns.' }, { h: 'Volunteer', t: 'Also shelves books and helps at events.' }, { h: 'Librarian', t: 'Also buys titles and plans the year.' }] } }),
    two: () => ({ points: [{ icon: '📖' }, { icon: '🎧' }], text: { points: [{ h: 'Printed book', t: 'No device needed; one reader at a time.' }, { h: 'Audio book', t: 'Listen while walking; needs a phone and headphones.' }] } }),
    tone6: () => ({ points: [{ tone: 'ok' }, { tone: 'ok' }, { tone: 'ok' }, { tone: 'bad' }, { tone: 'bad' }, { tone: 'bad' }], text: { points: [{ h: 'Return on time', t: 'Someone is waiting for the same book.' }, { h: 'Use a bookmark', t: 'Folded corners tear.' }, { h: 'Report damage', t: 'A small repair now saves the book.' }, { h: 'Write in the margins', t: 'The next reader sees it too.' }, { h: 'Lend your card', t: 'Loans stay in your name.' }, { h: 'Shelve it yourself', t: 'A misplaced book is a lost book.' }] } }),
    quad: () => ({ points: [{ icon: '⭐' }, { icon: '📈' }, { icon: '🗃️' }, { icon: '❓' }], text: { axes: { x: ['Few loans', 'Many loans'], y: ['Old', 'New'] }, points: [{ h: 'New, rarely borrowed', t: 'Show it at the entrance.' }, { h: 'New, in demand', t: 'Buy a second copy.' }, { h: 'Old, rarely borrowed', t: 'Move to storage.' }, { h: 'Old, in demand', t: 'Repair and keep.' }] } }),
    spec4: () => ({ points: [{ v: 8 }, { v: 35 }, { v: 68 }, { v: 94 }], text: { axes: { x: ['Quiet', 'Lively'] }, points: [{ h: 'Reading room', t: 'Silence.' }, { h: 'Study desks', t: 'Whispers.' }, { h: 'Lobby', t: 'Normal talk.' }, { h: 'Story corner', t: 'Songs and laughter.' }] } }),
    cells3: () => ({ hi: 2, points: [{ icon: '🪪' }, { icon: '🎓' }, { icon: '👪' }], text: { cols: ['Card', 'Books at once', 'Loan period', 'Reservations'], points: [{ h: 'Standard', c: ['5', '3 weeks', '✓'] }, { h: 'Student', c: ['8', '4 weeks', '✓'] }, { h: 'Family', c: ['12', '3 weeks', '—'] }] } }),
    cells2: () => ({ points: [{ icon: '🔎' }, { icon: '📥' }, { icon: '🧾' }], text: { cols: ['You bring', 'You get'], points: [{ h: 'Search', c: ['A title or an author', 'The shelf and how many copies are in'] }, { h: 'Reserve', c: ['Your card number', 'A message when the book is ready'] }, { h: 'Renew', c: ['The loan slip', 'Three more weeks, if nobody waits'] }] } }),
    layers5: () => ({ points: [{ icon: '🧑' }, { icon: '🖥️' }, { icon: '🗄️' }, { icon: '🏛️' }, { icon: '🔐', span: 'side' }], text: { points: [{ h: 'Readers', t: 'Search, reserve and renew.' }, { h: 'Front desk', t: 'Scans cards and books.' }, { h: 'Catalogue', t: 'Records of every copy.' }, { h: 'Building', t: 'Shelves, rooms and storage.' }, { h: 'Privacy', t: 'Applies to every layer: a loan is nobody else\'s business.' }] } }),
    hub5: () => { const s = pool(5); s.text.center = 'The library'; return s; },
    hub3: () => { const s = pool(3); s.text.center = 'The library'; return s; },
    quote3: () => ({ points: [{}, { icon: '📚' }, { icon: '🕒' }], text: { points: [{ h: 'A book that is lent is a book that lives.', t: 'Sign above the front desk' }, { h: 'Lend freely', t: 'Rules exist to get books back, not to keep them in.' }, { h: 'Stay open', t: 'Hours matter more than shelves.' }] } }),
    annot3: () => ({ media: [{ file: SHOT, alt: 'A catalogue screen' }], points: [{ at: [50, 6] }, { at: [3, 18, 24, 77] }, { at: [86, 43] }], text: { points: [{ h: 'Title bar', t: 'Shows which branch you are in.' }, { h: 'Filters', t: 'Narrow the list by language or age.' }, { h: 'Reserve', t: 'Keeps the book for you for three days.' }] } }),
    media3: () => { const s = pool(3); s.media = [{ file: SHOT, alt: 'A catalogue screen' }]; return s; },
  };
  /** A drawn sample of one layout (the gallery in admin.html and the ?qa smoke test). */
  L.sample = function (name) {
    const key = L.SAMPLES[name], s = key && L.SHAPES[key] ? L.SHAPES[key]() : null; if (!s) return null;
    const slide = Object.assign({ id: 'sample-' + name, layout: name }, s, { text: undefined }), T = (k) => PF.t('deck.ui.' + k);
    const env = { slide, tx: s.text, T, lang: PF.i18n.lang, id: slide.id, saved: null, save() {}, media: (m) => h('figure', { class: 'dk-media' }, h('img', { src: (m.file || m), alt: m.alt || '' })) };
    return L.make(name, (slide.points || []).map((p, i) => ({ p, t: s.text.points[i] || {}, i })), env);
  };
  const GROUPS = { cards: 'Cards and lists', sequence: 'Sequence and process', compare: 'Comparison', structure: 'Structure', emphasis: 'Emphasis', media: 'Pictures', figure: 'Numbers', chart: 'Charts' };
  /** The page that shows every layout with a sample (for the author and the AI; English only, never linked from index.html). */
  L.gallery = function () {
    const names = Object.keys(L.META), page = h('article', { class: 'page rd ly-gallery' }, h('header', { class: 'ch-head' }, h('p', { class: 'ch-no' }, 'For the author'), h('h1', null, 'Layout gallery'), h('p', { class: 'lead' }, names.length + ' layouts. A section names one in deck/slides.json ("layout"); the choice follows the shape of the content, not taste.')));
    Object.keys(GROUPS).forEach((g) => {
      const list = names.filter((n) => L.META[n].g === g); if (!list.length) return;
      page.append(h('h2', { class: 'lg-group' }, GROUPS[g]));
      list.forEach((n) => { const m = L.META[n]; let el; try { el = L.sample(n); } catch (e) { el = h('p', { class: 'wg-fb bad' }, 'ERROR ' + e.message); } page.append(h('section', { class: 'lg-item', id: 'ly-' + n }, h('div', { class: 'lg-h' }, h('code', null, n), h('span', null, m.n[0] === m.n[1] ? m.n[0] + ' points' : m.n[0] + '–' + m.n[1] + ' points'), (m.need || []).map((x) => h('span', { class: 'lg-need' }, x))), h('p', { class: 'lg-best' }, m.best), el || h('p', { class: 'muted' }, 'No sample.'))); });
    });
    return page;
  };
  /** ?qa: draw every layout once; a layout that throws or draws nothing is a finding. */
  L.selfTest = function () {
    const out = [];
    Object.keys(L.fn).forEach((n) => { try { const el = L.sample(n); if (!el) out.push('layout ' + n + ': no sample'); else if (!el.querySelector('.pt')) out.push('layout ' + n + ': draws no point'); } catch (e) { out.push('layout ' + n + ': ' + e.message); } });
    return out;
  };
  PF.ext = PF.ext || {}; (PF.ext.checks = PF.ext.checks || []).push(() => L.selfTest());
})();
