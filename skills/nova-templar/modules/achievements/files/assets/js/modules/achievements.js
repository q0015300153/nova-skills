/* Achievements module (optional add-on). Game-style: one achievement per chapter / lesson module (made automatically from the
 * course), plus general ones declared in content/achievements.js. Evaluated from the learner's own progress and stored only in
 * this browser (PF.store.data.ach). XP is computed from the unlocked set, so merging is idempotent.
 * "x% of learners have this" is shown only when a parent system (or content/achievement-stats.js) supplies those numbers:
 * an offline page cannot know about other learners.
 * Adds: a "badges" page + rail link, unlock toasts, PF.ach, the host event "achievement.unlocked", and ?qa checks. */
(function () {
  'use strict';
  const PF = window.PF;
  const { h, icon } = PF.util;
  const T = (k, v) => PF.t('ach.' + k, v);
  PF.ext = PF.ext || {};
  PF.ext.pages = PF.ext.pages || {};
  ['nav', 'qa', 'checks'].forEach((k) => { PF.ext[k] = PF.ext[k] || []; });

  const d = () => PF.store.data;
  const state = () => { const a = (d().ach = d().ach || {}); a.unlocked = a.unlocked || {}; a.langs = a.langs || {}; return a; };
  const lessons = () => PF.LESSONS || [];
  const labs = () => (PF.sim && PF.sim.LABS) || [];
  const secs = () => (PF.DECK || []).filter((s) => s.layout !== 'chapter');
  const isDone = {
    lesson: (id) => !!d().lessons[id],
    lab: (id) => !!(d().sim[id] && d().sim[id].done),
    section: (id) => !!(((d().deck || {}).seen || {})[id]),
  };
  const tally = (list, fn) => ({ have: list.filter((x) => fn(x.id)).length, total: list.length });
  function chapterList() {
    if (!PF.deck || !PF.DECK || !PF.DECK.length) return [];
    return PF.deck.chapters().map((g) => ({ id: g.id || (PF.DECK[g.slides[0]] || {}).id, g, secs: g.slides.map((i) => PF.DECK[i]).filter((s) => s.layout !== 'chapter') })).filter((c) => c.id && c.secs.length);
  }
  const chapterDone = (c) => c.secs.every((s) => isDone.section(s.id));
  const moduleList = () => (PF.COURSE || []).filter((m) => m.lessons && m.lessons.length);
  const moduleDone = (m) => m.lessons.every((l) => isDone.lesson(l.id));
  function counts() {
    const L = tally(lessons(), isDone.lesson), B = tally(labs(), isDone.lab), S = tally(secs(), isDone.section);
    const C = chapterList(), M = moduleList();
    return { lessons: L, labs: B, sections: S, units: { have: L.have + B.have + S.have, total: L.total + B.total + S.total },
      chapters: { have: C.filter(chapterDone).length + M.filter(moduleDone).length, total: C.length + M.length } };
  }

  /** {have, need, known}: how far a rule is. known=false when its reference does not exist (reported by ?qa). */
  function measure(r, self) {
    const c = counts(), a = state(), n = r.n || 1;
    switch (r.kind) {
      case 'lesson': return { have: isDone.lesson(r.ref) ? 1 : 0, need: 1, known: lessons().some((l) => l.id === r.ref) };
      case 'lab': return { have: isDone.lab(r.ref) ? 1 : 0, need: 1, known: labs().some((l) => l.id === r.ref) };
      case 'section': return { have: isDone.section(r.ref) ? 1 : 0, need: 1, known: secs().some((s) => s.id === r.ref) };
      case 'module': { const m = lessons().filter((l) => l.module === r.ref); return { have: m.filter((l) => isDone.lesson(l.id)).length, need: Math.max(m.length, 1), known: m.length > 0 }; }
      case 'chapter': { const m = (chapterList().find((x) => x.id === r.ref) || { secs: [] }).secs; return { have: m.filter((s) => isDone.section(s.id)).length, need: Math.max(m.length, 1), known: m.length > 0 }; }
      case 'count': { const k = c[r.of]; return k ? { have: Math.min(k.have, n), need: n, known: k.total >= n } : { have: 0, need: n, known: false }; }
      case 'every': { const k = c[r.of]; return k ? { have: k.have, need: Math.max(k.total, 1), known: k.total > 0 } : { have: 0, need: 1, known: false }; }
      case 'percent': return { have: c.units.total ? Math.round((c.units.have / c.units.total) * 100) : 0, need: n, known: n > 0 && n <= 100 && c.units.total > 0 };
      case 'all': return { have: c.units.have, need: Math.max(c.units.total, 1), known: c.units.total > 0 };
      case 'langs': return { have: Math.min(Object.keys(a.langs).length, n), need: n, known: PF.LANGS.length >= n };
      case 'badges': { const o = allDefs().filter((x) => x.id !== self && !(x.rule && x.rule.kind === 'badges')); return { have: o.filter((x) => a.unlocked[x.id]).length, need: Math.max(o.length, 1), known: o.length > 0 }; }
      default: return { have: 0, need: 1, known: false };
    }
  }
  const KINDS = ['lesson', 'lab', 'section', 'module', 'chapter', 'count', 'every', 'percent', 'all', 'langs', 'badges'];

  // ---------------------------------------------------------------- the list: chapters and modules first, then the general ones
  function autoDefs() {
    const out = [];
    chapterList().forEach((c) => out.push({ id: 'ch-' + c.id, auto: 'chapter', ref: c.id, rule: { kind: 'chapter', ref: c.id }, xp: 15, icon: 'book', title: () => (PF.deck.groupTitle ? PF.deck.groupTitle(c.g) : c.id) }));
    moduleList().forEach((m) => out.push({ id: 'mod-' + m.id, auto: 'module', ref: m.id, rule: { kind: 'module', ref: m.id }, xp: 15, icon: 'book', title: () => PF.t('learn.modules.' + m.id + '.title') }));
    return out;
  }
  const manualDefs = () => (PF.ACHIEVEMENTS || []).filter((x) => !(x.optional && x.rule && x.rule.kind !== 'badges' && !measure(x.rule, x.id).known));
  const allDefs = () => autoDefs().concat(manualDefs());
  const defs = allDefs;
  const nameOf = (x) => (x.auto ? T('chapterName', { title: x.title() }) : T(x.id + '.name'));
  const descOf = (x) => (x.auto ? T('chapterDesc', { title: x.title() }) : T(x.id + '.desc'));

  // ---------------------------------------------------------------- unlocking
  const xp = () => defs().reduce((s, x) => s + (state().unlocked[x.id] ? x.xp || 0 : 0), 0);
  const unlockedList = () => Object.keys(state().unlocked).map((id) => ({ id, unlockedAt: state().unlocked[id] }));
  let toastBox = null, busy = false;
  function toast(text) {
    if (!toastBox) { toastBox = h('div', { class: 'ach-toast', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(toastBox); }
    const el = h('div', { class: 'ach-toast-item' }, icon('trophy'), h('span', null, text));
    toastBox.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 4200);
  }
  function check() {
    if (busy) return [];
    busy = true;
    try {
      const a = state(); if (PF.i18n && PF.i18n.lang) a.langs[PF.i18n.lang] = true;
      const at = new Date().toISOString(), fresh = [];
      for (let pass = 0; pass < 3; pass++) {            // a "collect them all" badge depends on the others unlocked in this same pass
        const now = defs().filter((x) => !a.unlocked[x.id] && x.rule && (() => { const m = measure(x.rule, x.id); return m.known && m.have >= m.need; })());
        if (!now.length) break;
        now.forEach((x) => { a.unlocked[x.id] = at; fresh.push(x); });
      }
      PF.store.set({ ach: a });
      if (fresh.length) {
        if (fresh.length <= 2) fresh.forEach((x) => toast(T('toast', { name: nameOf(x) }))); else toast(T('toastMany', { n: fresh.length }));
        fresh.forEach((x) => { if (PF.host) PF.host.emit('achievement.unlocked', { id: x.id, unlockedAt: at, xp: x.xp || 0, total: xp() }); });
        if (PF.host) PF.host.emit('progress', PF.host.progress());
        refreshPage();
      }
      return fresh.map((x) => x.id);
    } finally { busy = false; }
  }
  /** Merge unlocked ids from elsewhere (another device, the parent system). The earlier time wins; nothing is ever removed. */
  function merge(map) {
    const a = state(), ids = new Set(defs().map((x) => x.id));
    Object.keys(map || {}).forEach((id) => { if (ids.has(id) && typeof map[id] === 'string' && (!a.unlocked[id] || map[id] < a.unlocked[id])) a.unlocked[id] = map[id]; });
    PF.store.set({ ach: a });
  }

  // ---------------------------------------------------------------- how common each achievement is (supplied from outside)
  let stats = null;     // { learners?: number, percent: { <id>: 0..100 } }
  function setStats(map, learners, rareBelow) {
    if (!map || typeof map !== 'object') return false;
    const percent = {}; Object.keys(map).forEach((id) => { const v = Number(map[id]); if (isFinite(v)) percent[id] = Math.max(0, Math.min(100, Math.round(v * 10) / 10)); });
    stats = { learners: Number(learners) > 0 ? Math.round(Number(learners)) : null, percent, rareBelow: Number(rareBelow) > 0 ? Number(rareBelow) : 10 };   // rareBelow: badges held by fewer % of learners are highlighted
    refreshPage(); return true;
  }
  if (PF.ACH_STATS) setStats(PF.ACH_STATS.percent, PF.ACH_STATS.learners, PF.ACH_STATS.rareBelow);
  /** What a parent system needs to compute those numbers: every achievement with its kind, rule and current-language title. */
  const catalog = () => defs().map((x) => ({ id: x.id, kind: x.auto || 'general', xp: x.xp || 0, hidden: !!x.hidden, title: (x.hidden && !state().unlocked[x.id]) ? null : nameOf(x), unlockedAt: state().unlocked[x.id] || null, percentOfLearners: stats && x.id in stats.percent ? stats.percent[x.id] : null }));

  PF.ach = { defs, measure, check, merge, xp, unlockedList, catalog, setStats, unlocked: (id) => state().unlocked[id] || null, complete: () => { const c = counts().units; return c.total > 0 && c.have === c.total; }, percent: () => measure({ kind: 'percent', n: 100 }).have };

  // ---------------------------------------------------------------- page
  let pageEl = null;
  function refreshPage() { const old = pageEl; if (old && old.isConnected) old.replaceWith(build()); }
  const fmtDate = (iso) => { try { return new Date(iso).toLocaleDateString(PF.i18n.lang); } catch (e) { return iso.slice(0, 10); } };

  function certificate() {
    const a = state(), done = PF.ach.complete();
    const sec = h('section', { class: 'set-card ach-cert-card' }, h('h2', null, T('certTitle')));
    if (!done) { sec.append(h('p', { class: 'set-note' }, T('certLocked', { n: PF.ach.percent() }))); return sec; }
    const input = h('input', { type: 'text', value: a.name || '', placeholder: T('certNamePh'), maxlength: 60, 'aria-label': T('certName') });
    input.addEventListener('input', () => { const x = state(); x.name = input.value.trim(); PF.store.set({ ach: x }); });
    sec.append(h('p', { class: 'sub' }, T('certHelp')), h('div', { class: 'set-row' }, h('div', { class: 'lbl' }, h('b', null, T('certName'))), h('div', { class: 'ctl' }, input,
      h('button', { type: 'button', class: 'btn primary', onclick: () => {
        const nm = (state().name || '').trim() || T('certNamePh');
        const sheet = h('div', { class: 'ach-print' }, h('div', { class: 'ach-sheet' }, h('small', null, PF.t('common.siteTitle') + ' · v' + PF.SITE.version), h('h1', null, T('certHeading')), h('p', null, T('certLine')),
          h('div', { class: 'ach-name' }, nm), h('p', null, T('certSentence', { title: PF.t('common.siteTitle') })), h('p', { class: 'ach-date' }, T('certDate') + ': ' + fmtDate(new Date().toISOString()))));
        document.body.appendChild(sheet); document.body.classList.add('ach-printing');
        const end = () => { sheet.remove(); document.body.classList.remove('ach-printing'); window.removeEventListener('afterprint', end); };
        window.addEventListener('afterprint', end); setTimeout(() => window.print(), 50); setTimeout(end, 60000);
      } }, icon('award'), T('certPrint')))));
    return sec;
  }

  function card(x, a) {
    const on = !!a.unlocked[x.id], hide = x.hidden && !on, m = on ? null : measure(x.rule || {}, x.id), p = stats && x.id in stats.percent ? stats.percent[x.id] : null;
    return h('li', { class: ['ach-card', on ? 'on' : 'off', p != null && p < stats.rareBelow ? 'rare' : ''], 'data-id': x.id },
      h('span', { class: 'ach-ico', 'aria-hidden': 'true' }, icon(x.icon || 'trophy')),
      h('div', { class: 'ach-body' }, h('b', null, hide ? T('hiddenName') : nameOf(x)), h('p', null, hide ? T('hiddenDesc') : descOf(x)),
        on ? h('small', { class: 'ach-when' }, T('unlockedOn', { date: fmtDate(a.unlocked[x.id]) }))
          : (!hide && m && m.need > 1 ? h('div', { class: 'ach-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': m.need, 'aria-valuenow': m.have }, h('i', { style: { width: Math.round((m.have / m.need) * 100) + '%' } }), h('span', null, m.have + ' / ' + m.need)) : h('small', { class: 'ach-when' }, T('locked'))),
        p != null && !hide ? h('small', { class: 'ach-rarity' }, T('rarity', { n: p })) : null),
      x.xp ? h('span', { class: 'tag' }, T('xp', { n: x.xp })) : null);
  }

  function build() {
    const a = state(), list = defs(), got = list.filter((x) => a.unlocked[x.id]).length;
    const chapters = list.filter((x) => x.auto), general = list.filter((x) => !x.auto);
    const rarest = stats ? list.filter((x) => a.unlocked[x.id] && x.id in stats.percent).sort((p, q) => stats.percent[p.id] - stats.percent[q.id])[0] : null;
    pageEl = h('div', { class: 'page' },
      h('nav', { class: 'crumbs' }, h('a', { href: '#/' + PF.i18n.lang + '/home' }, PF.t('common.home')), h('i', null, '›'), h('span', null, T('title'))),
      h('h1', null, T('title')), h('p', { class: 'sub' }, T('sub')),
      h('div', { class: 'ach-sum' }, h('span', { class: 'chip active' }, T('xp', { n: xp() })), h('span', { class: 'chip' }, T('unlockedN', { n: got, total: list.length })),
        rarest ? h('span', { class: 'chip' }, T('rarest', { name: nameOf(rarest), n: stats.percent[rarest.id] })) : null,
        stats && stats.learners ? h('span', { class: 'chip' }, T('basedOn', { n: stats.learners })) : null),
      chapters.length ? h('h2', { class: 'ach-h' }, T('groupChapters')) : null, chapters.length ? h('ul', { class: 'ach-grid' }, chapters.map((x) => card(x, a))) : null,
      general.length ? h('h2', { class: 'ach-h' }, T('groupGeneral')) : null, h('ul', { class: 'ach-grid' }, general.map((x) => card(x, a))), certificate());
    return pageEl;
  }

  PF.ext.pages.badges = build;
  PF.ext.nav.push({ page: 'badges', label: () => T('nav'), icon: 'trophy' });
  PF.ext.qa.push('badges');

  // ---------------------------------------------------------------- ?qa checks (rules must be reachable and fully translated)
  PF.ext.checks.push(function () {
    const out = [], seen = new Set();
    defs().forEach((x) => {
      if (!x.id || seen.has(x.id)) out.push('achievement id missing or duplicated: ' + x.id); seen.add(x.id);
      const r = x.rule || {};
      if (!KINDS.includes(r.kind)) { out.push(x.id + ': unknown rule kind "' + r.kind + '"'); return; }
      const m = measure(r, x.id);
      if (!m.known) out.push(x.id + ': rule can never be met here (' + r.kind + (r.ref ? ' ' + r.ref : '') + (r.n ? ' n=' + r.n : '') + (r.of ? ' of ' + r.of : '') + ')');
      if (!x.auto) PF.LANGS.forEach((l) => ['name', 'desc'].forEach((f) => { if (!PF.i18n.has('ach.' + x.id + '.' + f, l.code)) out.push(x.id + ': no ' + f + ' in ' + l.code); }));
    });
    if (!defs().length) out.push('no achievements defined (content/achievements.js)');
    return out;
  });

  // ---------------------------------------------------------------- wiring
  const set0 = PF.store.set;
  PF.store.set = function (patch) {
    set0.call(PF.store, patch);
    if (patch && !busy && ('lessons' in patch || 'sim' in patch || 'deck' in patch || 'lang' in patch)) setTimeout(check, 0);
  };
  window.addEventListener('hashchange', () => setTimeout(check, 0));
  window.addEventListener('load', () => setTimeout(check, 600));
})();
