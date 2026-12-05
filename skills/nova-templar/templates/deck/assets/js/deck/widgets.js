/* Deck widgets: small hands-on pieces a slide can embed. PF.deckWidgets.<kind>(cfg, W) -> element.
 *   cfg  = language-neutral settings from slides.json ("widget": {kind, …})
 *   W    = { w: slide text (deck.<id>.w), id, lang, T(key) ui text, saved, done(value) }
 * Kinds: quiz · calc · timeline · loop · compose · spot · sort · table
 * Every widget works with mouse, touch and keyboard, and reports completion with W.done(). */
(function () {
  'use strict';
  const PF = window.PF;
  const { h, md } = PF.util;
  const W_ = (PF.deckWidgets = {});
  const fmt = (n, lang) => { try { return new Intl.NumberFormat(lang, { maximumFractionDigits: n < 1 ? 3 : 2 }).format(n); } catch (e) { return String(n); } };
  const feedback = () => h('p', { class: 'wg-fb', role: 'status', 'aria-live': 'polite' });
  const say = (el, ok, text) => { el.className = 'wg-fb ' + (ok ? 'ok' : 'bad'); el.innerHTML = md(text || ''); };

  /** One question, pick one answer. cfg {correct}; w {q, opts[], ok, wrong, why} */
  W_.quiz = (cfg, W) => {
    const fb = feedback(); let locked = false;
    const btns = (W.w.opts || []).map((o, i) => h('button', { type: 'button', class: 'wg-opt', 'data-o': String(i), onclick: () => {
      if (locked) return;
      const ok = i === cfg.correct;
      btns.forEach((b, j) => { b.classList.toggle('ok', j === cfg.correct && ok); b.classList.toggle('bad', j === i && !ok); });
      say(fb, ok, (ok ? W.w.ok : W.w.wrong) + (W.w.why && ok ? ' ' + W.w.why : ''));
      if (ok) { locked = true; W.done(true); }
    } }, h('b', null, String.fromCharCode(65 + i)), h('span', { html: md(o) })));
    return h('div', { class: 'wg wg-quiz' }, h('p', { class: 'wg-q', html: md(W.w.q || '') }), h('div', { class: 'wg-opts' }, btns), fb);
  };

  const FORMULAS = {
    // (input tokens × input price + output tokens × output price) / 1,000,000
    tokens: (v) => (v.inTok * v.pIn + v.outTok * v.pOut) / 1e6,
    // (model + tools + human review + rework) / accepted results
    unit: (v) => (v.model + v.tools + v.review + v.rework) / Math.max(1, v.passed),
  };
  /** Sliders that feed a formula. cfg {formula, fields:[{id,def,min,max,step,unit?}], prefix?} ; w {fields:{id:label}, result, note} */
  W_.calc = (cfg, W) => {
    const vals = {}; cfg.fields.forEach((f) => { vals[f.id] = f.def; });
    const out = h('div', { class: 'wg-result' }); const note = h('p', { class: 'wg-note', html: md(W.w.note || '') });
    const rows = cfg.fields.map((f) => {
      const val = h('output', null), inp = h('input', { type: 'range', min: f.min, max: f.max, step: f.step || 1, value: f.def, 'aria-label': (W.w.fields || {})[f.id] || f.id });
      const upd = () => { vals[f.id] = Number(inp.value); val.textContent = (f.prefix || '') + fmt(vals[f.id], W.lang) + (f.unit ? ' ' + f.unit : ''); recalc(); };
      inp.addEventListener('input', upd); setTimeout(upd, 0);
      return h('label', { class: 'wg-row' }, h('span', null, (W.w.fields || {})[f.id] || f.id), inp, val);
    });
    function recalc() {
      const r = FORMULAS[cfg.formula](vals);
      out.replaceChildren(h('span', null, W.w.result || ''), h('strong', null, (cfg.prefix || '') + fmt(r, W.lang)));
      out.classList.remove('pop'); void out.offsetWidth; out.classList.add('pop');
      if (!W.saved) { W.done(true); W.saved = true; }
    }
    return h('div', { class: 'wg wg-calc' }, rows, out, note);
  };

  /** Dated milestones. cfg {items:[{date, done?}]} ; w {items:[{h,t}], hint}. Click a date to read it. */
  W_.timeline = (cfg, W) => {
    const detail = h('div', { class: 'wg-detail' }); let seen = new Set();
    const nodes = cfg.items.map((it, i) => h('button', { type: 'button', class: ['tl-node', it.done ? 'past' : 'next', it.high ? 'high' : ''], onclick: () => pick(i) },
      h('i'), h('b', null, it.date), h('span', null, ((W.w.items || [])[i] || {}).h || '')));
    function pick(i) {
      nodes.forEach((n, j) => n.classList.toggle('sel', i === j));
      const it = (W.w.items || [])[i] || {};
      detail.replaceChildren(h('h4', null, cfg.items[i].date + ' · ' + (it.h || '')), h('p', { html: md(it.t || '') }), cfg.items[i].done ? h('span', { class: 'tag ok' }, W.w.past || '') : h('span', { class: 'tag warn' }, W.w.future || ''));
      seen.add(i); if (seen.size >= cfg.items.length) W.done(true);
    }
    setTimeout(() => pick(cfg.items.findIndex((x) => !x.done) > -1 ? cfg.items.findIndex((x) => !x.done) : 0), 0);
    return h('div', { class: 'wg wg-timeline' }, h('p', { class: 'wg-hint' }, W.w.hint || ''), h('div', { class: 'tl-track' }, nodes), detail);
  };

  /** A cycle of steps that can be stepped through or run. cfg {n, loop} ; w {steps:[{h,t}], center, hint, run, step} */
  W_.loop = (cfg, W) => {
    const steps = W.w.steps || []; let cur = 0, timer = 0; const visited = new Set();
    const detail = h('div', { class: 'wg-detail' });
    const nodes = steps.map((s, i) => h('button', { type: 'button', class: 'lp-node', style: { '--a': String((360 / steps.length) * i) }, onclick: () => { stop(); pick(i); } }, h('b', null, String(i + 1)), h('span', null, s.h)));
    function pick(i) {
      cur = i; visited.add(i);
      nodes.forEach((n, j) => n.classList.toggle('sel', j === i));
      detail.replaceChildren(h('h4', null, (i + 1) + '. ' + steps[i].h), h('p', { html: md(steps[i].t || '') }));
      if (visited.size >= steps.length) W.done(true);
    }
    const run = h('button', { type: 'button', class: 'btn sm primary', onclick: () => { if (timer) { stop(); return; } run.textContent = '■ ' + (W.T('stop')); timer = setInterval(() => { if (!run.isConnected) { stop(); return; } pick((cur + 1) % steps.length); }, 1700); } }, '▶ ' + (W.w.run || W.T('run')));
    const next = h('button', { type: 'button', class: 'btn sm', onclick: () => { stop(); pick((cur + 1) % steps.length); } }, W.w.step || W.T('nextStep'));
    function stop() { clearInterval(timer); timer = 0; run.textContent = '▶ ' + (W.w.run || W.T('run')); }
    const el = h('div', { class: 'wg wg-loop' }, h('p', { class: 'wg-hint' }, W.w.hint || ''),
      h('div', { class: 'lp-wrap' }, h('div', { class: 'lp-ring' }, h('div', { class: 'lp-center', html: md(W.w.center || '') }), nodes), h('div', { class: 'lp-side' }, detail, h('div', { class: 'wg-btns' }, run, next))));
    setTimeout(() => pick(0), 0);
    return el;
  };

  /** Build a request from parts and watch it get specific. cfg {} ; w {vague, parts:[{k,h,t}], vagueLabel, goodLabel, meter, ready} */
  W_.compose = (cfg, W) => {
    const parts = W.w.parts || []; const on = new Set();
    const prompt = h('div', { class: 'cp-prompt' }); const meter = h('div', { class: 'cp-meter' }, h('i')); const msg = h('p', { class: 'wg-note' });
    const chips = parts.map((p, i) => h('button', { type: 'button', class: 'cp-chip', 'aria-pressed': 'false', onclick: (e) => { on.has(i) ? on.delete(i) : on.add(i); e.currentTarget.setAttribute('aria-pressed', on.has(i) ? 'true' : 'false'); e.currentTarget.classList.toggle('on', on.has(i)); draw(); } }, h('b', null, p.k), h('span', null, p.h)));
    function draw() {
      prompt.replaceChildren(...(on.size ? parts.map((p, i) => (on.has(i) ? h('p', { class: 'cp-line', html: '<b>' + md(p.k) + '</b> ' + md(p.t) }) : null)).filter(Boolean) : [h('p', { class: 'cp-vague' }, W.w.vague || '')]));
      meter.firstChild.style.width = (on.size / Math.max(1, parts.length)) * 100 + '%';
      msg.textContent = on.size >= parts.length ? W.w.ready || '' : (W.w.meter || '').replace('{n}', on.size).replace('{total}', parts.length);
      if (on.size >= parts.length) W.done(true);
    }
    setTimeout(draw, 0);
    return h('div', { class: 'wg wg-compose' }, h('p', { class: 'wg-hint' }, W.w.hint || ''), h('div', { class: 'cp-chips' }, chips), prompt, meter, msg);
  };

  /** Find what is wrong. cfg {bad:[indexes]} ; w {intro, items:[{t, why}], check, ok, miss, extra} */
  W_.spot = (cfg, W) => {
    const sel = new Set(); const fb = feedback();
    const items = (W.w.items || []).map((it, i) => h('button', { type: 'button', class: 'sp-item', 'aria-pressed': 'false', onclick: (e) => { sel.has(i) ? sel.delete(i) : sel.add(i); e.currentTarget.classList.toggle('sel', sel.has(i)); e.currentTarget.setAttribute('aria-pressed', sel.has(i)); } }, h('span', { html: md(it.t) })));
    const check = h('button', { type: 'button', class: 'btn primary', onclick: () => {
      let hit = 0, extra = 0;
      items.forEach((b, i) => { const bad = cfg.bad.includes(i); b.classList.remove('hit', 'miss', 'fp'); if (sel.has(i) && bad) { b.classList.add('hit'); hit++; } else if (bad) b.classList.add('miss'); else if (sel.has(i)) { b.classList.add('fp'); extra++; }
        const why = (W.w.items[i] || {}).why; b.querySelector('em') && b.querySelector('em').remove(); if (bad && why) b.append(h('em', { html: md(why) })); });
      const ok = hit === cfg.bad.length && !extra;
      say(fb, ok, ok ? W.w.ok : (W.w.miss || '').replace('{hit}', hit).replace('{total}', cfg.bad.length) + (extra ? ' ' + (W.w.extra || '') : ''));
      if (ok) W.done(true);
    } }, W.w.check || W.T('check'));
    return h('div', { class: 'wg wg-spot' }, h('p', { class: 'wg-hint', html: md(W.w.intro || '') }), h('div', { class: 'sp-list' }, items), check, fb);
  };

  /** Put each item in its bucket (tap an item, then a bucket). cfg {answer:[bucketIndex…]} ; w {buckets:[{h,t}], items:[…], ok, wrong, hint} */
  W_.sort = (cfg, W) => {
    const buckets = W.w.buckets || [], items = W.w.items || []; let held = -1; const placed = {}; const fb = feedback();
    const itemEls = items.map((t, i) => h('button', { type: 'button', class: 'so-item', onclick: () => { if (placed[i] !== undefined) return; held = held === i ? -1 : i; itemEls.forEach((e, j) => e.classList.toggle('held', j === held)); } }, t));
    const pool = h('div', { class: 'so-pool' }, itemEls);
    const bEls = buckets.map((b, bi) => { const drop = h('div', { class: 'so-drop' }); return h('button', { type: 'button', class: 'so-bucket', 'data-b': String(bi), onclick: () => {
      if (held < 0) { say(fb, false, W.w.hint || ''); return; }
      const ok = cfg.answer[held] === bi; const i = held;
      if (ok) { placed[i] = bi; drop.append(itemEls[i]); itemEls[i].classList.remove('held'); itemEls[i].classList.add('ok'); itemEls[i].disabled = true; held = -1; say(fb, true, W.w.ok); if (Object.keys(placed).length === items.length) { W.done(true); say(fb, true, W.w.all || W.w.ok); } }
      else { itemEls[i].classList.add('shake'); setTimeout(() => itemEls[i].classList.remove('shake'), 500); say(fb, false, W.w.wrong); }
    } }, h('b', null, b.h), h('small', null, b.t), drop); });
    return h('div', { class: 'wg wg-sort' }, h('p', { class: 'wg-hint', html: md(W.w.hint || '') }), pool, h('div', { class: 'so-buckets' }, bEls), fb);
  };

  /** Take a name apart. cfg {rows:[{parts:[…]}]} ; w {hint, rows:[{label, parts:[meaning…]}]}. Click a piece to see what it means. */
  W_.decode = (cfg, W) => {
    const seen = new Set(); let total = 0; cfg.rows.forEach((r) => { total += r.parts.length; });
    const rows = cfg.rows.map((r, ri) => {
      const info = h('p', { class: 'dc-info' }, '');
      const parts = r.parts.map((p, pi) => h('button', { type: 'button', class: 'dc-part', onclick: (e) => {
        parts.forEach((b) => b.classList.remove('sel')); e.currentTarget.classList.add('sel');
        info.textContent = ((((W.w.rows || [])[ri] || {}).parts) || [])[pi] || '';
        seen.add(ri + ':' + pi); if (seen.size >= total) W.done(true);
      } }, p));
      return h('div', { class: 'dc-row' }, h('small', null, ((W.w.rows || [])[ri] || {}).label || ''), h('div', { class: 'dc-parts' }, parts), info);
    });
    return h('div', { class: 'wg wg-decode' }, h('p', { class: 'wg-hint' }, W.w.hint || ''), rows);
  };

  /** Comparison table with a filter on one column. cfg {cols:[id…], rows:[{level,…values}], filter:'level'} — a boolean value shows ✓/—; a column not present in a row is read from the translated w.rows[i][col]. w {cols:{id:label}, rows:[{col:text}], levels:{code:label}, all, search, count} */
  W_.table = (cfg, W) => {
    const cols = cfg.cols, lv = W.w.levels || {}; let q = '', lvl = '';
    const body = h('tbody'); const count = h('small', { class: 'wg-note' });
    const levels = [...new Set(cfg.rows.map((r) => r.level))];
    function draw() {
      const shown = cfg.rows.map((r, i) => ({ r, tx: (W.w.rows || [])[i] || {} })).filter(({ r, tx }) => (!lvl || r.level === lvl) && (!q || (Object.values(r).join(' ') + ' ' + Object.values(tx).join(' ')).toLowerCase().includes(q)));
      body.replaceChildren(...shown.map(({ r, tx }) => h('tr', { class: 'lv-' + r.level }, cols.map((c) => h('td', { 'data-c': c, class: c === 'level' ? 'lvl' : '' },
        c === 'level' ? h('span', { class: 'tag lv-' + r.level }, lv[r.level] || r.level) : typeof r[c] === 'boolean' ? (r[c] ? '✓' : '—') : !(c in r) ? (tx[c] || '') : (r[c] != null ? r[c] : ''))))));
      count.textContent = (W.w.count || '{n}').replace('{n}', shown.length).replace('{total}', cfg.rows.length);
      W.done(true);
    }
    const chips = [h('button', { type: 'button', class: 'tb-chip on', onclick: (e) => setL('', e.currentTarget) }, W.w.all || W.T('all'))].concat(levels.map((l) => h('button', { type: 'button', class: 'tb-chip', onclick: (e) => setL(l, e.currentTarget) }, lv[l] || l)));
    function setL(l, btn) { lvl = l; chips.forEach((c) => c.classList.toggle('on', c === btn)); draw(); }
    const search = h('input', { type: 'search', class: 'tb-search', placeholder: W.w.search || W.T('search'), 'aria-label': W.w.search || W.T('search'), oninput: (e) => { q = e.target.value.trim().toLowerCase(); draw(); } });
    setTimeout(draw, 0);
    return h('div', { class: 'wg wg-table' }, h('div', { class: 'tb-tools' }, chips, search, count),
      h('div', { class: 'tb-scroll' }, h('table', null, h('thead', null, h('tr', null, cols.map((c) => h('th', null, (W.w.cols || {})[c] || c)))), body)));
  };
})();
