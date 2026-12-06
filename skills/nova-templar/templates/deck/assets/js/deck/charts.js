/* Guidebook figures: layouts for numbers. Registered in PF.deckLayouts next to the text layouts (see layouts.js for the contract).
 *
 * The data is the section's own points: "v" in deck/slides.json is the number (or a list of numbers), the point's "h" is its label.
 * "chart" on the slide (or on a block) sets what the numbers share:
 *   { unit: '%', prefix: '$', decimals: 1, max: 100, sort: false, log: true, hi: 2, whole: true, pct: true, min: 0, zero: false }
 * Words that belong to the chart live in the text file under "chart": { series: [...], x: 'axis title', y: 'axis title', ticks: [...] }.
 *
 * Rules these follow (do not undo them when adding one): one hue for one series and a fixed order of hues for several; text is never
 * drawn in a data colour; thin marks with a rounded data end; a 2px gap between touching marks; hairline, solid grid; one axis only;
 * every value can be read without hovering (printed, or in the table under the chart). */
(function () {
  'use strict';
  const PF = window.PF;
  const { h, md } = PF.util;
  const L = PF.deckLayouts, { reg, P, box, body, plain } = L;
  const C = (env) => env.slide.chart || {};
  const isNum = (x) => typeof x === 'number' && isFinite(x);
  const vOf = (it, j) => (Array.isArray(it.p.v) ? it.p.v[j || 0] : it.p.v);
  const fmt = (v, env, d) => { const c = C(env), dec = d != null ? d : c.decimals != null ? c.decimals : Math.abs(v) < 10 && v % 1 ? 2 : Math.abs(v) < 100 && v % 1 ? 1 : 0; try { return new Intl.NumberFormat(env.lang, { maximumFractionDigits: dec }).format(v); } catch (e) { return String(v); } };
  /** A value as the reader sees it: the point's own "stat" when it has one, otherwise prefix + number + unit. */
  const show = (v, env) => (v < 0 ? '−' : '') + (C(env).prefix || '') + fmt(Math.abs(v), env) + (C(env).unit || '');
  const label = (it, env, j) => (it.p.stat && !j ? it.p.stat : show(vOf(it, j), env));
  /** Round axis steps: 0, 20, 40 … up to at least max. */
  function ticks(min, max, n) {
    const span = max - min || 1, raw = span / (n || 4), mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map((x) => x * mag).find((x) => x >= raw) || raw;
    const a = Math.floor(min / step) * step, out = []; for (let x = a; x < max + step * 0.999; x += step) out.push(+x.toFixed(10)); return out;
  }
  const svgEl = (W, H, inner, cls) => h('div', { class: 'ch-svg ' + (cls || ''), html: '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img">' + inner + '</svg>' });
  const esc = PF.util.escapeHtml;
  /** One tooltip for a figure: anything with data-tip shows it on hover and on keyboard focus. */
  function tips(root) {
    const tip = h('div', { class: 'ch-tip', role: 'status' }); root.append(tip);
    const at = (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (!el || !root.contains(el)) { tip.classList.remove('on'); return; } tip.textContent = el.getAttribute('data-tip'); const r = root.getBoundingClientRect(), b = el.getBoundingClientRect(); tip.classList.add('on'); tip.style.left = Math.max(0, Math.min(r.width - tip.offsetWidth, b.left - r.left + b.width / 2 - tip.offsetWidth / 2)) + 'px'; tip.style.top = Math.max(0, b.top - r.top - tip.offsetHeight - 8) + 'px'; };
    root.addEventListener('pointerover', at); root.addEventListener('focusin', at); root.addEventListener('pointerleave', () => tip.classList.remove('on')); root.addEventListener('focusout', () => tip.classList.remove('on'));
    return root;
  }
  /** The table under a figure: every value without hovering. With asPts its rows are the section's points (they carry the notes). */
  function twin(its, env, heads, row, asPts) {
    const notes = its.some((it) => it.t.t), d = h('details', { class: 'ch-twin' }, h('summary', null, env.T('lyData')), h('div', { class: 'cm-scroll' }, h('table', null,
      h('thead', null, h('tr', null, heads.concat(notes ? [''] : []).map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', null, its.map((it) => h('tr', asPts ? { class: 'pt', 'data-i': String(it.i) } : null, h('th', { scope: 'row', html: md(it.t.h || it.t.tag || '') }), row(it).map((x) => h('td', { class: 'num' }, x)), notes ? h('td', { 'data-pen': '', html: md(it.t.t || '') }) : null))))));
    if (notes && asPts) d.open = true;
    return d;
  }
  const series = (env) => (env.tx.chart && env.tx.chart.series) || [];
  const legend = (names, cls) => (names.length ? h('div', { class: 'ch-legend ' + (cls || '') }, names.map((n, j) => h('span', null, h('i', { style: { background: 'var(--s' + (j + 1) + ')' } }), n))) : null);
  const rowLabel = (it) => h('div', { class: 'ch-l' }, it.p.icon ? h('span', { class: 'ch-ico', 'aria-hidden': 'true' }, it.p.icon) : null, h('div', null, h('h4', { html: md(it.t.h || '') }), it.t.t ? h('p', { html: md(it.t.t) }) : null));

  // ------------------------------------------------------------------ figures: the number is the chart
  reg('stats', { g: 'figure', n: [1, 5], need: ['stat'], best: 'A few headline numbers ("stat" per point), each with what it means' },
    (its, env) => box('stats', null, its.map((it) => P(it, null, h('div', { class: 'fig' }, it.p.stat || label(it, env)), body(it)))), 'stat3');

  const spark = (t) => { const mn = Math.min(...t), mx = Math.max(...t), pt = t.map((v, i) => [(i / (t.length - 1)) * 96 + 2, 22 - ((v - mn) / (mx - mn || 1)) * 20]); return svgEl(100, 24, '<polyline points="' + pt.map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' ') + '" class="sk-line"/><circle cx="' + pt[pt.length - 1][0].toFixed(1) + '" cy="' + pt[pt.length - 1][1].toFixed(1) + '" r="2.6" class="sk-end"/>', 'spark'); };
  reg('kpi', { g: 'figure', n: [2, 6], need: ['stat'], best: 'Indicators on tiles: a value, and optionally a change ("delta", "dir": up/down, "tone": ok/bad), a trend ("trend": [...]) or a share ("v" 0-100)' },
    (its, env) => box('kpi', null, its.map((it) => P(it, null, h('div', { class: 'kp-l', html: md(it.t.h || '') }), h('div', { class: 'kp-v' }, h('span', { class: 'fig' }, it.p.stat || label(it, env)), it.p.delta ? h('span', { class: ['kp-d', it.p.tone || ''] }, (it.p.dir === 'down' ? '▼ ' : it.p.dir === 'up' ? '▲ ' : '') + it.p.delta) : null),
      Array.isArray(it.p.trend) && it.p.trend.length > 1 ? spark(it.p.trend) : null, isNum(it.p.v) ? h('div', { class: 'mt-track' }, h('i', { style: { width: Math.max(0, Math.min(100, Math.abs(it.p.v))) + '%' } })) : null, it.t.t ? h('p', { html: md(it.t.t) }) : null))), 'kpi4');

  reg('meters', { g: 'figure', n: [2, 10], need: ['v'], best: 'Several shares, each against its own whole or limit: a name, a bar and a figure per row' },
    (its, env) => { const c = C(env), max = c.max || (its.every((it) => vOf(it) <= 100) ? 100 : Math.max(...its.map((it) => vOf(it)))); return box('meters rows', null, its.map((it) => P(it, it.p.tone || null, rowLabel(it), h('div', { class: 'mt-track' }, h('i', { style: { width: Math.max(0, Math.min(100, (vOf(it) / max) * 100)).toFixed(1) + '%' } })), h('div', { class: 'ch-v' }, label(it, env))))); }, 'pct4');

  reg('waffle', { g: 'figure', n: [1, 4], need: ['v'], best: 'One to four percentages a reader should feel: 100 squares each, "v" of them filled' },
    (its, env) => { const max = C(env).max || 100; return box('waffle', null, its.map((it) => { const n = Math.round((vOf(it) / max) * 100); let s = ''; for (let k = 0; k < 100; k++) s += '<rect x="' + ((k % 10) * 10 + 1) + '" y="' + (Math.floor(k / 10) * 10 + 1) + '" width="8" height="8" rx="2" class="' + (k < n ? 'on' : '') + '"/>'; return P(it, null, svgEl(100, 100, s, 'wf'), h('div', { class: 'wf-t' }, h('div', { class: 'fig' }, label(it, env)), body(it))); })); }, 'pct3');

  // ------------------------------------------------------------------ charts drawn as rows (each row is a point)
  reg('bars', { g: 'chart', n: [2, 12], need: ['v'], best: 'Compare amounts: ranked horizontal bars, one colour ("hi" picks out one; "log": true plots dots on a log scale for very unequal amounts)' },
    (its, env) => {
      const c = C(env), rows = c.sort === false ? its : its.slice().sort((a, b) => vOf(b) - vOf(a)), vs = its.map((it) => vOf(it)), max = c.max || Math.max(...vs);
      const lo = Math.log10(Math.min(...vs)) - 0.25, hi = Math.log10(Math.max(...vs)) + 0.1, pos = (v) => (c.log ? ((Math.log10(v) - lo) / (hi - lo)) * 100 : (v / max) * 100);
      return box('bars rows' + (c.log ? ' log' : ''), null, rows.map((it) => P(it, c.hi != null ? (c.hi === it.i ? 'hi' : 'dim') : null, rowLabel(it), h('div', { class: 'br-track' }, h('i', { style: { '--w': Math.max(0.5, pos(vOf(it))).toFixed(1) + '%' } }), c.log ? null : h('b', { class: 'ch-v' }, label(it, env))), c.log ? h('b', { class: 'ch-v' }, label(it, env)) : null)), c.log ? h('p', { class: 'ch-note' }, env.T('lyLog')) : null);
    }, 'num5');

  reg('diverging', { g: 'chart', n: [2, 12], need: ['v'], best: 'Changes above and below zero: bars to the left and right of a centre line' },
    (its, env) => { const max = C(env).max || Math.max(...its.map((it) => Math.abs(vOf(it)))); return box('diverging rows', null, its.map((it) => { const v = vOf(it), w = (Math.abs(v) / max) * 36; return P(it, v < 0 ? 'neg' : 'pos', rowLabel(it), h('div', { class: 'dv-track' }, h('i', { style: v < 0 ? { right: '50%', width: w.toFixed(1) + '%' } : { left: '50%', width: w.toFixed(1) + '%' } }), h('b', { class: 'ch-v', style: v < 0 ? { right: 'calc(50% + ' + w.toFixed(1) + '% + 8px)' } : { left: 'calc(50% + ' + w.toFixed(1) + '% + 8px)' } }, it.p.stat || (v > 0 ? '+' : '') + show(v, env)))); })); }, 'signed5');

  reg('dumbbell', { g: 'chart', n: [1, 10], need: ['v2'], best: 'Before and after per item ("v": [before, after]; chart.series names the two; "log": true for very unequal amounts)' },
    (its, env) => {
      const c = C(env), all = its.flatMap((it) => it.p.v), f = (v) => (c.log ? Math.log10(v) : v), lo0 = Math.min(...all.map(f)), hi0 = Math.max(...all.map(f)), pad = (hi0 - lo0 || 1) * 0.08, lo = c.log ? lo0 - pad : c.min != null ? c.min : Math.min(0, lo0), hi = hi0 + pad, pos = (v) => ((f(v) - lo) / (hi - lo)) * 100, sn = series(env);
      const pw = []; if (c.log) for (let k = Math.ceil(lo); k <= Math.floor(hi); k++) pw.push(Math.pow(10, k));
      return box('dumbbell rows' + (c.log ? ' log' : ''), null, sn.length ? h('div', { class: 'ch-legend db' }, sn.slice(0, 2).map((n, j) => h('span', null, h('i', { class: 'd' + j }), n))) : null,
        its.map((it) => { const a = pos(it.p.v[0]), b = pos(it.p.v[1]); return P(it, null, rowLabel(it), h('div', { class: 'db-track' }, pw.map((v) => h('i', { class: 'db-tick', style: { left: pos(v).toFixed(1) + '%' } })), it === its[its.length - 1] ? pw.map((v) => h('span', { class: 'db-tl', style: { left: pos(v).toFixed(1) + '%' } }, show(v, env))) : null, h('i', { class: 'db-line', style: { left: Math.min(a, b).toFixed(1) + '%', width: Math.abs(b - a).toFixed(1) + '%' } }), h('i', { class: 'db-dot d0', style: { left: a.toFixed(1) + '%' } }), h('i', { class: 'db-dot d1', style: { left: b.toFixed(1) + '%' } })), h('div', { class: 'ch-v' }, it.p.stat || show(it.p.v[0], env) + ' → ' + show(it.p.v[1], env))); }), c.log ? h('p', { class: 'ch-note' }, env.T('lyLog')) : null);
    }, 'pair4');

  reg('stacked', { g: 'chart', n: [2, 10], need: ['vs'], best: 'Several wholes and how each splits ("v": a list per point; chart.series names the parts; "pct": true compares shares)' },
    (its, env) => {
      const c = C(env), sn = series(env), tot = (it) => it.p.v.reduce((a, x) => a + x, 0), max = c.max || Math.max(...its.map(tot));
      return tips(box('stacked rows', null, legend(sn), its.map((it) => { const t = tot(it), base = c.pct ? t : max; return P(it, null, rowLabel(it), h('div', { class: 'sk-track' }, it.p.v.map((x, j) => (x > 0 ? h('i', { tabindex: '0', 'data-tip': (sn[j] || '') + ' ' + show(x, env), style: { width: ((x / base) * 100).toFixed(2) + '%', background: 'var(--s' + (j + 1) + ')' } }) : null))), h('div', { class: 'ch-v' }, it.p.stat || show(t, env))); }),
        twin(its, env, [''].concat(sn), (it) => it.p.v.map((x) => show(x, env)))));
    }, 'multi4');

  reg('gantt', { g: 'chart', n: [2, 12], need: ['v2'], best: 'When each thing starts and ends ("v": [start, end] on one scale; chart.ticks in the text file names the scale)' },
    (its, env) => {
      const c = C(env), tk = (env.tx.chart && env.tx.chart.ticks) || [], all = its.flatMap((it) => it.p.v), lo = c.min != null ? c.min : Math.min(...all), hi = c.max != null ? c.max : Math.max(...all), pos = (v) => ((v - lo) / (hi - lo || 1)) * 100;
      return box('gantt rows', { style: { '--ticks': String(Math.max(1, tk.length)) } }, tk.length ? h('div', { class: 'gn-axis', 'aria-hidden': 'true' }, h('span'), h('div', { class: 'gn-ticks' }, tk.map((x) => h('span', null, x))), h('span')) : null,
        its.map((it, k) => P(it, null, rowLabel(it), h('div', { class: 'gn-track' }, h('i', { style: { left: pos(it.p.v[0]).toFixed(1) + '%', width: Math.max(1, pos(it.p.v[1]) - pos(it.p.v[0])).toFixed(1) + '%', '--k': String(k % 3) } })), h('div', { class: 'ch-v' }, it.p.stat || it.t.tag || ''))));
    }, 'range4');

  reg('heatmap', { g: 'chart', n: [2, 12], need: ['vs', 'cols'], best: 'A grid of amounts: rows are the points, "cols" the columns; darker is more' },
    (its, env) => {
      const cols = env.tx.cols || [], all = its.flatMap((it) => it.p.v), lo = Math.min(...all), hi = Math.max(...all);
      return box('heatmap', null, h('div', { class: 'cm-scroll' }, h('table', null, h('thead', null, h('tr', null, cols.map((x) => h('th', { scope: 'col' }, x)))),
        h('tbody', null, its.map((it) => h('tr', { class: 'pt', 'data-i': String(it.i) }, h('th', { scope: 'row', 'data-pen': '' }, h('span', { html: md(it.t.h || '') }), it.t.t ? h('small', { html: md(it.t.t) }) : null), it.p.v.map((x) => h('td', { class: 'hm q' + (1 + Math.min(4, Math.floor(((x - lo) / (hi - lo || 1)) * 5))) }, show(x, env)))))))));
    }, 'heat4');

  // ------------------------------------------------------------------ charts drawn as one picture
  reg('areas', { g: 'chart', n: [2, 5], need: ['v'], best: 'Amounts so unequal that bars would hide the small one: squares whose area is the amount', bub: 'after' },
    (its, env) => { const max = Math.max(...its.map((it) => vOf(it))); return box('areas', { 'data-bub': 'after' }, its.map((it) => P(it, null, h('div', { class: 'ar-wrap', 'aria-hidden': 'true' }, h('div', { class: 'ar-box', style: { '--r': Math.sqrt(vOf(it) / max).toFixed(3) } })), h('div', { class: 'fig' }, label(it, env)), body(it)))); }, 'num3');

  reg('segments', { g: 'chart', n: [2, 6], need: ['v'], best: 'One whole split into at most six parts, read at a glance' },
    (its, env) => {
      const tot = its.reduce((a, it) => a + vOf(it), 0), sh = (it) => (vOf(it) / tot) * 100;
      return tips(box('segments', null, h('div', { class: 'sg-bar' }, its.map((it, k) => h('i', { class: 'mk', 'data-i': String(it.i), tabindex: '0', 'data-tip': plain(it.t.h) + ' ' + label(it, env) + ' (' + fmt(sh(it), env, 0) + '%)', style: { width: sh(it).toFixed(2) + '%', background: 'var(--s' + (k + 1) + ')' } }, sh(it) >= 9 ? h('b', { class: k === 3 || k === 2 || k === 4 || k === 1 ? 'dk' : '' }, fmt(sh(it), env, 0) + '%') : null))),
        h('div', { class: 'sg-list' }, its.map((it, k) => P(it, null, h('i', { class: 'sg-key', style: { background: 'var(--s' + (k + 1) + ')' } }), h('div', { class: 'pt-body' }, h('h4', { html: md(it.t.h || '') }), it.t.t ? h('p', { html: md(it.t.t) }) : null), h('div', { class: 'ch-v' }, label(it, env))))))); }, 'num4');

  reg('columns', { g: 'chart', n: [2, 10], need: ['v'], best: 'Amounts in a fixed order (months, age bands, stages): vertical columns', bub: 'after' },
    (its, env) => {
      const c = C(env), tk = ticks(0, c.max || Math.max(...its.map((it) => vOf(it))), 4), top = tk[tk.length - 1];
      return box('columns', { 'data-bub': 'after' }, h('div', { class: 'cl-plot', style: { '--n': String(its.length) } }, h('div', { class: 'cl-grid', 'aria-hidden': 'true' }, tk.map((t) => h('span', { style: { bottom: ((t / top) * 100).toFixed(1) + '%' } }, show(t, env)))),
        its.map((it, k) => { const el = P(it, c.hi != null ? (c.hi === it.i ? 'hi' : 'dim') : null, h('div', { class: 'cl-col' }, h('b', { class: 'ch-v' }, label(it, env)), h('i', { style: { height: ((vOf(it) / top) * 100).toFixed(1) + '%' } })), h('div', { class: 'cl-l', html: md(it.t.tag || it.t.h || '') })); el.style.gridColumn = String(k + 2); return el; })),
        its.some((it) => it.t.t) ? h('ol', { class: 'ch-notes' }, its.filter((it) => it.t.t).map((it) => h('li', null, h('b', { html: md(it.t.h || '') }), ' ', h('span', { html: md(it.t.t) })))) : null);
    }, 'num5');

  reg('line', { g: 'chart', n: [3, 24], need: ['v'], best: 'A trend over time: points in time order ("tag" or "h" is the time; a list in "v" draws several lines, named by chart.series)' },
    (its, env) => {
      const c = C(env), m = Array.isArray(its[0].p.v) ? its[0].p.v.length : 1, sn = series(env), W = 640, H = 270, ml = 46, mr = m > 1 ? 16 : 64, mt = 14, mb = 30;
      const all = its.flatMap((it) => (m > 1 ? it.p.v : [it.p.v])), tk = ticks(c.zero === false ? Math.min(...all) : Math.min(0, ...all), c.max || Math.max(...all), 4), lo = tk[0], hi = tk[tk.length - 1];
      const X = (k) => ml + (its.length < 2 ? 0 : (k / (its.length - 1)) * (W - ml - mr)), Y = (v) => mt + (1 - (v - lo) / (hi - lo || 1)) * (H - mt - mb), every = Math.ceil(its.length / 8);
      let s = tk.map((t) => '<line class="gr" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + Y(t).toFixed(1) + '" y2="' + Y(t).toFixed(1) + '"/><text class="ax" x="' + (ml - 8) + '" y="' + (Y(t) + 4).toFixed(1) + '" text-anchor="end">' + esc(show(t, env)) + '</text>').join('');
      s += its.map((it, k) => (k % every && k !== its.length - 1 ? '' : '<text class="ax" x="' + X(k).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + (k === 0 ? 'start' : k === its.length - 1 ? 'end' : 'middle') + '">' + esc(plain(it.t.tag || it.t.h || '')) + '</text>')).join('');
      for (let j = 0; j < m; j++) {
        const pts = its.map((it, k) => [X(k), Y(vOf(it, j))]), d = pts.map((p, k) => (k ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' '), end = pts[pts.length - 1];
        if (m === 1) s += '<path class="ar" d="' + d + ' L' + end[0].toFixed(1) + ' ' + Y(lo).toFixed(1) + ' L' + pts[0][0].toFixed(1) + ' ' + Y(lo).toFixed(1) + 'Z"/>';
        s += '<path class="ln" style="stroke:var(--s' + (j + 1) + ')" d="' + d + '"/><circle class="dot" style="fill:var(--s' + (j + 1) + ')" cx="' + end[0].toFixed(1) + '" cy="' + end[1].toFixed(1) + '" r="4.5"/>';
        if (m === 1) s += '<text class="end" x="' + (end[0] + 9).toFixed(1) + '" y="' + (end[1] + 4).toFixed(1) + '">' + esc(label(its[its.length - 1], env)) + '</text>';
      }
      s += its.map((it, k) => '<circle class="mk pt-dot" data-i="' + it.i + '" cx="' + X(k).toFixed(1) + '" cy="' + Y(vOf(it, 0)).toFixed(1) + '" r="4.5"/>').join('') + '<line class="cross" y1="' + mt + '" y2="' + (H - mb) + '" x1="0" x2="0"/>';
      const fig = svgEl(W, H, s, 'line'), tip = h('div', { class: 'ch-tip multi', role: 'status' }), wrap = h('div', { class: 'ch-plot' }, fig, tip), cross = fig.querySelector('.cross');
      const at = (k) => { const x = X(k); cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.classList.add('on'); tip.replaceChildren(h('b', null, plain(its[k].t.tag || its[k].t.h || '')), ...Array.from({ length: m }, (_, j) => h('span', null, m > 1 ? h('i', { style: { background: 'var(--s' + (j + 1) + ')' } }) : null, h('strong', null, show(vOf(its[k], j), env)), m > 1 ? ' ' + (sn[j] || '') : ''))); tip.classList.add('on'); const r = wrap.getBoundingClientRect(), px = (x / W) * r.width; tip.style.left = Math.max(0, Math.min(r.width - tip.offsetWidth, px + 12 > r.width - tip.offsetWidth ? px - tip.offsetWidth - 12 : px + 12)) + 'px'; tip.style.top = '8px'; };
      wrap.addEventListener('pointermove', (e) => { const r = wrap.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W; at(Math.max(0, Math.min(its.length - 1, Math.round(((x - ml) / (W - ml - mr)) * (its.length - 1))))); });
      wrap.addEventListener('pointerleave', () => { tip.classList.remove('on'); cross.classList.remove('on'); });
      return box('line', { 'data-bub': 'after' }, m > 1 ? legend(sn, 'ln') : null, wrap, twin(its, env, [''].concat(m > 1 ? sn : [(env.tx.chart && env.tx.chart.y) || '']), (it) => Array.from({ length: m }, (_, j) => show(vOf(it, j), env)), true));
    }, 'trend8');

  reg('scatter', { g: 'chart', n: [3, 12], need: ['v2'], best: 'Two measures per item and how they relate ("v": [x, y]; set "chart": { "xy": true }; chart.x and chart.y in the text file name the axes)' },
    (its, env) => {
      const W = 560, H = 330, ml = 52, mr = 18, mt = 14, mb = 44, xs = its.map((it) => it.p.v[0]), ys = its.map((it) => it.p.v[1]), tx = ticks(Math.min(0, ...xs), Math.max(...xs), 4), ty = ticks(Math.min(0, ...ys), Math.max(...ys), 4), ct = env.tx.chart || {};
      const X = (v) => ml + ((v - tx[0]) / (tx[tx.length - 1] - tx[0] || 1)) * (W - ml - mr), Y = (v) => mt + (1 - (v - ty[0]) / (ty[ty.length - 1] - ty[0] || 1)) * (H - mt - mb);
      let s = ty.map((t) => '<line class="gr" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + Y(t).toFixed(1) + '" y2="' + Y(t).toFixed(1) + '"/><text class="ax" x="' + (ml - 8) + '" y="' + (Y(t) + 4).toFixed(1) + '" text-anchor="end">' + esc(fmt(t, env)) + '</text>').join('') + tx.map((t) => '<text class="ax" x="' + X(t).toFixed(1) + '" y="' + (H - mb + 16) + '" text-anchor="middle">' + esc(fmt(t, env)) + '</text>').join('');
      s += '<text class="ax ttl" x="' + ((ml + W - mr) / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(ct.x || '') + '</text><text class="ax ttl" transform="translate(13 ' + ((mt + H - mb) / 2) + ') rotate(-90)" text-anchor="middle">' + esc(ct.y || '') + '</text>';
      s += its.map((it, k) => '<g class="mk" data-i="' + it.i + '" tabindex="0" data-tip="' + esc(plain(it.t.h) + ': ' + fmt(it.p.v[0], env) + ', ' + fmt(it.p.v[1], env)) + '"><circle class="hit" cx="' + X(it.p.v[0]).toFixed(1) + '" cy="' + Y(it.p.v[1]).toFixed(1) + '" r="14"/><circle class="dot" cx="' + X(it.p.v[0]).toFixed(1) + '" cy="' + Y(it.p.v[1]).toFixed(1) + '" r="6"/><text class="num" x="' + (X(it.p.v[0]) + 10).toFixed(1) + '" y="' + (Y(it.p.v[1]) - 8).toFixed(1) + '">' + (k + 1) + '</text></g>').join('');
      return tips(box('scatter', null, svgEl(W, H, s, 'sc'), h('div', { class: 'sc-list' }, its.map((it, k) => P(it, null, h('div', { class: 'pt-no' }, String(k + 1)), body(it), h('div', { class: 'ch-v' }, fmt(it.p.v[0], env) + ' · ' + fmt(it.p.v[1], env)))))));
    }, 'xy5');

  // ------------------------------------------------------------------ samples
  const S = L.SHAPES, mk = (rows, extra) => Object.assign({ points: rows.map((r) => r[0]), text: Object.assign({ points: rows.map((r) => ({ h: r[1], t: r[2] || undefined, tag: r[3] || undefined })) }, (extra && extra.text) || {}) }, (extra && extra.slide) || {});
  S.stat3 = () => mk([[{ stat: '4,120' }, 'Books on the shelves', 'A third are for children.'], [{ stat: '640' }, 'Members', 'One in five visits every week.'], [{ stat: '18 min' }, 'A typical visit', 'Long enough to choose two books.']]);
  S.kpi4 = () => mk([[{ stat: '1,284', delta: '+6%', dir: 'up', tone: 'ok', trend: [9, 10, 9, 11, 12, 12, 13] }, 'Loans this month'], [{ stat: '3.1 days', delta: '−0.4', dir: 'down', tone: 'ok', trend: [4, 4, 3.8, 3.6, 3.5, 3.2, 3.1] }, 'Average wait for a reserved book'], [{ stat: '27', delta: '+9', dir: 'up', tone: 'bad', trend: [15, 14, 18, 17, 21, 24, 27] }, 'Overdue books'], [{ stat: '82%', v: 82 }, 'Seats used at peak time']]);
  S.pct4 = () => mk([[{ v: 82 }, 'Children\'s books on loan'], [{ v: 61 }, 'Novels on loan'], [{ v: 44 }, 'Travel guides on loan'], [{ v: 23 }, 'Reference works on loan']], { slide: { chart: { unit: '%' } } });
  S.pct3 = () => mk([[{ v: 64 }, 'Hold a card', 'Out of every 100 visitors.'], [{ v: 31 }, 'Borrow each month', 'Out of every 100 members.'], [{ v: 9 }, 'Return late', 'Out of every 100 loans.']], { slide: { chart: { unit: '%' } } });
  S.num5 = () => mk([[{ v: 412 }, 'Novels'], [{ v: 388 }, 'Children'], [{ v: 205 }, 'History'], [{ v: 164 }, 'Travel'], [{ v: 115 }, 'Science']]);
  S.num4 = () => mk([[{ v: 46 }, 'New titles', 'Chosen from reader requests.'], [{ v: 24 }, 'Repairs', 'Binding and covers.'], [{ v: 18 }, 'Events', 'Story time and readings.'], [{ v: 12 }, 'Furniture']], { slide: { chart: { unit: '%', whole: true } } });
  S.num3 = () => mk([[{ v: 4120 }, 'Printed books'], [{ v: 780 }, 'Audio books'], [{ v: 95 }, 'Board games']]);
  S.signed5 = () => mk([[{ v: 14 }, 'Children'], [{ v: 6 }, 'Novels'], [{ v: -3 }, 'History'], [{ v: -8 }, 'Travel'], [{ v: 2 }, 'Science']], { slide: { chart: { unit: '%' } } });
  S.pair4 = () => mk([[{ v: [5.2, 3.1] }, 'Wait for a reserved book'], [{ v: [12, 9] }, 'Minutes at the desk'], [{ v: [7.5, 7.1] }, 'Days a book stays out'], [{ v: [3.4, 1.2] }, 'Overdue per 100 loans']], { text: { chart: { series: ['Last year', 'This year'] } } });
  S.multi4 = () => mk([[{ v: [120, 80, 40] }, 'Main branch'], [{ v: [60, 70, 20] }, 'Station branch'], [{ v: [30, 20, 45] }, 'Book bus'], [{ v: [15, 35, 10] }, 'School corner']], { text: { chart: { series: ['Adults', 'Children', 'Seniors'] } } });
  S.range4 = () => mk([[{ v: [0, 2] }, 'Count the shelves', '', 'Jan–Feb'], [{ v: [1, 4] }, 'Repair damaged books', '', 'Feb–Apr'], [{ v: [3, 5] }, 'Label the new section', '', 'Apr–May'], [{ v: [5, 6] }, 'Open evening hours', '', 'Jun']], { text: { chart: { ticks: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'] } }, slide: { chart: { min: 0, max: 6 } } });
  S.heat4 = () => mk([[{ v: [12, 30, 44, 18] }, 'Monday'], [{ v: [10, 26, 51, 35] }, 'Wednesday'], [{ v: [15, 41, 60, 22] }, 'Friday'], [{ v: [38, 72, 55, 0] }, 'Saturday']], { text: { cols: ['Visitors', 'Morning', 'Noon', 'Afternoon', 'Evening'] } });
  S.trend8 = () => mk([410, 432, 425, 470, 512, 498, 540, 586].map((v, k) => [{ v }, ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'][k], k === 4 ? 'Evening hours start.' : '']), { text: { chart: { y: 'Loans' } } });
  S.xy5 = () => mk([[{ v: [2, 40] }, 'Reference'], [{ v: [5, 120] }, 'Travel'], [{ v: [9, 260] }, 'History'], [{ v: [14, 410] }, 'Novels'], [{ v: [16, 380] }, 'Children']], { slide: { chart: { xy: true } }, text: { chart: { x: 'New titles a year', y: 'Loans a year' } } });
})();
