/* Platform shell: top bar, left rail, hash routing, home, lessons, hands-on labs, settings and the ?qa self-test.
 * Routes: #/{lang}/home · #/{lang}/deck/{sectionId} · #/{lang}/learn/{lessonId} · #/{lang}/labs · #/{lang}/lab/{labId} · #/{lang}/settings
 * Plain script; works from file://. */
(function () {
  'use strict';
  const PF = window.PF;
  const { h, md, icon } = PF.util;
  const params = new URLSearchParams(location.search);
  const QA = params.has('qa');
  const t = (k, v) => PF.t(k, v);
  const dt = (k, v) => PF.t('deck.ui.' + k, v);
  const HAS_DECK = () => !!(PF.DECK && PF.deck);
  let route = { page: 'home', arg: null };
  let cleanups = [];
  const runCleanups = () => { cleanups.forEach((f) => { try { f(); } catch (e) { /* already gone */ } }); cleanups = []; };

  const hashFor = (r, lang) => '#/' + (lang || PF.i18n.lang) + '/' + r.page + (r.arg ? '/' + r.arg : '');
  const go = (page, arg) => { location.hash = hashFor({ page, arg }); };
  function parseHash() {
    const m = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    if (!m.length) return null;
    const hasLang = PF.LANGS.some((l) => l.code === m[0]);
    return { lang: hasLang ? m[0] : null, page: (hasLang ? m[1] : m[0]) || 'home', arg: hasLang ? m[2] : m[1] };
  }
  const lessonDone = (id) => !!PF.store.data.lessons[id];
  const labDone = (id) => !!(PF.store.data.sim[id] && PF.store.data.sim[id].done);
  const seen = () => (PF.store.data.deck && PF.store.data.deck.seen) || {};
  const sections = () => (PF.DECK || []).filter((s) => s.layout !== 'chapter');
  const exercises = () => (PF.DECK || []).filter((s) => s.widget || s.rows || s.lab).length;
  const langLabel = (c) => (PF.LANGS.find((l) => l.code === c) || {}).label || c;

  // ------------------------------------------------------------------ home
  function heroMedia() {
    for (const s of PF.DECK || []) for (const m of s.media || []) {
      const f = typeof m === 'string' ? { file: m } : m;
      if (/\.(png|jpe?g|webp|gif|svg)$/i.test(f.file)) return h('img', { src: f.file, alt: '' });
      if (f.loop) { const v = h('video', { src: f.file, loop: true, playsinline: true }); v.muted = true; v.autoplay = true; v.addEventListener('loadeddata', () => { v.play().catch(() => {}); }); return v; }
    }
    return null;
  }
  function chapterCard(g) {
    const secs = g.slides.map((i) => PF.DECK[i]).filter((s) => s.layout !== 'chapter');
    const done = secs.filter((s) => seen()[s.id]).length, first = secs[0] || PF.DECK[g.slides[0]];
    const head = g.id ? PF.DECK[g.slides[0]] : null;
    return h('a', { class: 'card', href: hashFor({ page: 'deck', arg: first.id }), style: { '--c': 'var(--m' + ((g.n % 6) + 1) + ')' } },
      h('span', { class: 'c-no' }, head ? (PF.i18n.get('deck.' + head.id + '.kicker') || '') : ''),
      h('h3', null, PF.deck.groupTitle(g)),
      h('p', null, (head ? PF.i18n.get('deck.' + head.id + '.lead') : (secs.map((x) => PF.i18n.get('deck.' + x.id + '.lead')).find(Boolean))) || ''),
      h('span', { class: 'c-foot' }, h('span', null, t('common.sectionsN', { n: secs.length })), h('span', { class: 'bar' }, h('i', { style: { width: Math.round((done / Math.max(1, secs.length)) * 100) + '%' } })), h('span', null, done + '/' + secs.length)));
  }
  // Optional add-ons (modules/*) register pages, rail links and QA checks here: PF.ext = { pages:{name:fn}, nav:[{page,label:()=>text,icon}], qa:[pageName], checks:[()=>[message]] }
  const ext = () => PF.ext || {};
  const pageFn = (p) => pages[p] || (ext().pages || {})[p] || null;
  const pages = {
    deck() {
      if (!HAS_DECK()) return pages.home();
      const view = PF.deck.mount(route.arg, { setArg: (id) => { route.arg = id; history.replaceState(null, '', hashFor(route)); refreshRail(); }, changed: () => refreshRail(), current: (id) => { curSection = id; refreshRail(); } });
      curSection = route.arg;
      cleanups.push(() => view.destroy());
      return view.el;
    },
    home() {
      const total = PF.LESSONS.length, done = PF.LESSONS.filter((l) => lessonDone(l.id)).length;
      const media = HAS_DECK() ? heroMedia() : null, last = PF.store.data.deck && PF.store.data.deck.last;
      const groups = HAS_DECK() ? PF.deck.chapters() : [];
      const stat = (n, label) => h('div', null, h('b', null, String(n)), h('span', null, label));
      return h('div', { class: 'page' },
        h('section', { class: ['hero', media ? '' : 'solo'] },
          h('div', null,
            h('span', { class: 'kicker-pill' }, t('common.heroKicker')),
            h('h1', null, t('common.siteTitle')),
            h('p', { class: 'lead', html: md(t('common.tagline')) }),
            HAS_DECK() ? h('div', { class: 'btn-row' }, h('a', { class: 'btn primary lg', href: hashFor({ page: 'deck', arg: last || null }) }, icon(last ? 'play' : 'book'), dt(last ? 'resume' : 'start'))) : null,
            HAS_DECK() ? h('div', { class: 'stats' }, stat(groups.filter((g) => g.id).length || groups.length, dt('statChapters')), stat(sections().length, dt('statSections')), exercises() ? stat(exercises(), dt('statExercises')) : null, stat(PF.LANGS.length, dt('statLanguages'))) : null),
          media ? h('figure', { class: 'hero-shot' }, media) : null),
        total ? h('div', null, h('div', { class: 'progress' }, h('i', { style: { width: Math.round((done / Math.max(1, total)) * 100) + '%' } })), h('small', null, t('common.progress', { done, total }))) : null,
        HAS_DECK() ? h('div', null, h('div', { class: 'section-h', id: 'chapters' }, h('h2', null, dt('chaptersTitle')), h('p', null, dt('chaptersSub'))),
          h('div', { class: 'cards' }, groups.filter((g) => g.id || g.slides.length > 1).map(chapterCard))) : null,
        (PF.COURSE || []).filter((m) => m.lessons.length).map((m) => h('section', { class: 'module' },
          h('h2', null, t('learn.modules.' + m.id + '.title')),
          h('ul', { class: 'lessons' }, m.lessons.map((l) => h('li', { class: lessonDone(l.id) ? 'done' : '' }, h('a', { href: hashFor({ page: 'learn', arg: l.id }) }, t('learn.' + l.id + '.title')), l.lab ? h('span', { class: 'tag' }, t('common.handsOn')) : null))))),
        PF.SITE.author ? h('p', { class: 'muted', style: 'margin-top:48px' }, PF.SITE.author) : null);
    },
    learn() {
      const l = PF.lessonById(route.arg);
      if (!l) return pages.home();
      const body = PF.i18n.get('learn.' + l.id + '.body') || [];
      const labEl = l.lab && PF.sim.labById(l.lab) ? mountLab(PF.sim.labById(l.lab), () => { PF.store.data.lessons[l.id] = true; PF.store.set({ lessons: PF.store.data.lessons }); refreshRail(); }) : null;
      return h('article', { class: 'page lesson' },
        h('nav', { class: 'crumbs' }, h('a', { href: hashFor({ page: 'home' }) }, t('common.home')), h('i', null, '›'), h('span', null, t('learn.' + l.id + '.title'))),
        h('h1', null, t('learn.' + l.id + '.title')),
        body.map((p) => h('p', { html: md(p) })),
        labEl,
        h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn primary', onclick: () => { PF.store.data.lessons[l.id] = true; PF.store.set({ lessons: PF.store.data.lessons }); go('home'); } }, t('common.markDone'))));
    },
    labs() {
      return h('div', { class: 'page' }, h('h1', null, t('common.labs')),
        h('ul', { class: 'lessons' }, PF.sim.LABS.map((l) => h('li', { class: labDone(l.id) ? 'done' : '' },
          h('a', { href: hashFor({ page: 'lab', arg: l.id }) }, t('sim.labs.' + l.id + '.title')), h('span', { class: 'tag' }, t('common.minutes', { n: l.minutes }))))));
    },
    lab() {
      const lab = PF.sim.labById(route.arg);
      if (!lab) return pages.labs();
      return h('div', { class: 'page wide' }, h('nav', { class: 'crumbs' }, h('a', { href: hashFor({ page: 'labs' }) }, t('common.labs'))), mountLab(lab));
    },
    settings() {
      return h('div', { class: 'page' },
        h('nav', { class: 'crumbs' }, h('a', { href: hashFor({ page: 'home' }) }, t('common.home')), h('i', null, '›'), h('span', null, t('common.settings'))),
        h('h1', null, t('common.settings')),
        PF.settingsDisplay(),
        PF.settingsExtra ? PF.settingsExtra({ rerender: () => renderPage(true) }) : null,
        h('section', { class: 'set-card' }, h('h2', null, t('common.yourData')),
          ...(PF.settingsData ? PF.settingsData({ rerender: () => renderPage(true) }) : []),
          h('div', { class: 'set-row' }, h('div', { class: 'lbl' }, h('b', null, t('common.resetProgress')), h('small', null, t('common.resetHelp'))),
            h('div', { class: 'ctl' }, h('button', { type: 'button', class: 'btn', onclick: () => { if (confirm(t('common.resetConfirm'))) { const keepLang = PF.i18n.lang; PF.store.reset(); PF.store.set({ lang: keepLang }); location.reload(); } } }, t('common.resetProgress'))))));
    },
  };
  function mountLab(lab, onFinish) { const m = PF.sim.mount(lab, { onFinish }); cleanups.push(m.destroy); return m.el; }

  // ------------------------------------------------------------------ settings: only what every reader may set (display here; voice switches and "your data" rows in deck/settings.js)
  PF.settingsDisplay = function () {
    const theme = () => document.documentElement.getAttribute('data-theme') || 'light';
    const langSeg = h('div', { class: 'seg-toggle', role: 'group' }, PF.LANGS.map((l) => h('button', { type: 'button', class: l.code === PF.i18n.lang ? 'active' : '', onclick: () => { location.hash = hashFor(route, l.code); } }, l.label)));
    const themeSeg = h('div', { class: 'seg-toggle', role: 'group' }, ['light', 'dark'].map((m) => h('button', { type: 'button', class: theme() === m ? 'active' : '', onclick: () => { setTheme(m); themeSeg.querySelectorAll('button').forEach((b, i) => b.classList.toggle('active', ['light', 'dark'][i] === m)); } }, t(m === 'light' ? 'common.themeLight' : 'common.themeDark'))));
    return h('section', { class: 'set-card' }, h('h2', null, t('common.display')),
      PF.LANGS.length > 1 ? h('div', { class: 'set-row' }, h('div', { class: 'lbl' }, h('b', null, t('common.language'))), h('div', { class: 'ctl' }, langSeg)) : null,
      h('div', { class: 'set-row' }, h('div', { class: 'lbl' }, h('b', null, t('common.theme'))), h('div', { class: 'ctl' }, themeSeg)));
  };

  // ------------------------------------------------------------------ shell
  let main, rail, top, layout, curSection = null;
  const setTheme = (d) => { document.documentElement.setAttribute('data-theme', d); PF.store.set({ theme: d }); buildTop(); };

  function buildTop() {
    const lang = PF.i18n.lang, clips = PF.audio && PF.audio.any(lang);
    const sw = (key, on, off, ion, ioff) => { const b = h('button', { type: 'button', class: 'icon-btn', 'aria-pressed': String(PF.narr[key]), title: t(PF.narr[key] ? on : off) }, icon(PF.narr[key] ? ion : ioff)); b.addEventListener('click', () => PF.narr[key === 'voice' ? 'setVoice' : 'setSubs'](!PF.narr[key])); return b; };
    const langSel = h('select', { 'aria-label': 'Language', onchange: (e) => { location.hash = hashFor(route.page === 'deck' ? { page: 'deck', arg: curSection || route.arg } : route, e.target.value); } }, PF.LANGS.map((l) => h('option', { value: l.code, selected: l.code === lang ? true : null }, l.label)));
    const input = h('input', { type: 'search', placeholder: t('common.search'), 'aria-label': t('common.search'), autocomplete: 'off' });
    const pop = h('div', { class: 'search-pop', role: 'listbox' });
    const doSearch = () => {
      const q = input.value.trim().toLowerCase(); pop.replaceChildren();
      if (!q) { pop.classList.remove('on'); return; }
      const items = [].concat(HAS_DECK() ? PF.deck.searchIndex() : [], PF.LESSONS.map((l) => ({ id: l.id, lesson: true, title: t('learn.' + l.id + '.title'), text: '' })));
      const hits = items.map((it) => { const ti = it.title.toLowerCase().indexOf(q), xi = (it.text || '').toLowerCase().indexOf(q); return { it, score: ti > -1 ? 2 : xi > -1 ? 1 : 0, xi }; }).filter((x) => x.score).sort((a, b) => b.score - a.score).slice(0, 8);
      const mark = (s) => { const i = s.toLowerCase().indexOf(q); return i < 0 ? s : [s.slice(0, i), h('mark', null, s.slice(i, i + q.length)), s.slice(i + q.length)]; };
      if (!hits.length) pop.append(h('div', { class: 'none' }, t('common.noResults')));
      hits.forEach(({ it, xi }, n) => pop.append(h('a', { href: it.lesson ? hashFor({ page: 'learn', arg: it.id }) : hashFor({ page: 'deck', arg: it.id }), class: n === 0 ? 'sel' : '', onclick: () => { pop.classList.remove('on'); input.value = ''; } }, h('b', null, mark(it.title)), it.where ? h('small', null, it.where) : null, xi > -1 && it.score === 1 ? h('small', null, mark('…' + it.text.slice(Math.max(0, xi - 30), xi + 80) + '…')) : null)));
      pop.classList.add('on');
    };
    input.addEventListener('input', doSearch);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const a = pop.querySelector('a'); if (a) { location.hash = a.getAttribute('href'); pop.classList.remove('on'); input.value = ''; input.blur(); } } else if (e.key === 'Escape') { pop.classList.remove('on'); input.blur(); } });
    document.addEventListener('click', (e) => { if (!pop.contains(e.target) && e.target !== input) pop.classList.remove('on'); });
    top.replaceChildren(...[
      h('button', { type: 'button', class: 'icon-btn menu-btn', 'aria-label': t('common.menu'), onclick: () => layout.classList.toggle('open') }, icon('menu')),
      h('a', { class: 'brand', href: hashFor({ page: 'home' }) },
        PF.SITE.logo ? h('img', { class: 'brand-logo', src: PF.SITE.logo, alt: '' }) : h('span', { class: 'brand-mark' }, icon('book')),
        h('span', { class: 'brand-text' }, h('span', { class: 'brand-title' }, t('common.siteTitle')), h('span', { class: 'brand-sub' }, h('span', { class: 'ver' }, 'v' + PF.SITE.version), PF.SITE.author ? h('span', null, PF.SITE.author) : null))),
      h('div', { class: 'search' }, h('span', { class: 's-ico' }, icon('search')), input, h('kbd', null, '/'), pop),
      h('span', { class: 'grow' }),
      ...(ext().top ? ext().top() : []),
      clips ? sw('voice', 'common.voiceOn', 'common.voiceOff', 'volume', 'mute') : null,
      clips ? sw('subs', 'common.subsOn', 'common.subsOff', 'cc', 'cc') : null,
      PF.LANGS.length > 1 ? h('label', { class: 'lang-wrap' }, icon('globe'), langSel) : null,
      h('button', { type: 'button', class: 'icon-btn', title: t('common.theme'), 'aria-label': t('common.theme'), onclick: () => setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark') }, icon(document.documentElement.getAttribute('data-theme') === 'dark' ? 'sun' : 'moon')),
      h('a', { class: 'icon-btn', href: hashFor({ page: 'settings' }), title: t('common.settings'), 'aria-label': t('common.settings') }, icon('gear'))].filter(Boolean));
    window.__search = input;
  }

  const chapterNo = (g) => { const no = PF.DECK[g.slides[0]].no; return no != null && /^\d+$/.test(String(no)) ? String(parseInt(no, 10)) : String(g.n); };

  function refreshRail() {
    if (!rail) return;
    const nav = (href, label, opts) => h('a', { class: ['nav', opts.cur ? 'cur' : ''], href, onclick: () => layout.classList.remove('open') }, h('span', { class: ['n-ico', opts.plain ? 'plain' : ''], style: opts.c ? { '--c': opts.c } : null }, opts.ico), h('span', { class: 'n-t' }, label), opts.count ? h('span', { class: 'n-c' }, opts.count) : null);
    const kids = [];
    const secs = sections(), done = secs.filter((s) => seen()[s.id]).length;
    if (HAS_DECK() && secs.length) kids.push(h('div', { class: 'rail-progress' }, h('div', { class: 'row' }, h('span', null, t('common.percentDone', { n: Math.round((done / secs.length) * 100) })), h('span', null, done + '/' + secs.length)), h('div', { class: 'bar' }, h('i', { style: { width: Math.round((done / secs.length) * 100) + '%' } }))));
    kids.push(nav(hashFor({ page: 'home' }), t('common.home'), { cur: route.page === 'home', plain: true, ico: icon('home') }));
    if (HAS_DECK()) {
      kids.push(h('div', { class: 'rail-h' }, dt('chaptersTitle')));
      const cur = curSection ? PF.deck.chapterOf(curSection) : null;
      PF.deck.chapters().forEach((g) => {
        const ss = g.slides.map((i) => PF.DECK[i]).filter((s) => s.layout !== 'chapter'), isCur = route.page === 'deck' && (cur ? cur.slides[0] === g.slides[0] : g.slides[0] === 0);
        const head = g.id ? PF.DECK[g.slides[0]] : null, first = ss[0] || PF.DECK[g.slides[0]];
        kids.push(nav(hashFor({ page: 'deck', arg: first.id }), PF.deck.groupTitle(g), { cur: isCur, c: 'var(--m' + ((g.n % 6) + 1) + ')', ico: head ? chapterNo(g) : icon('sparkle'), count: ss.filter((s) => seen()[s.id]).length + '/' + ss.length }));
        if (isCur) kids.push(h('div', { class: 'subs' }, ss.map((s) => h('a', { href: hashFor({ page: 'deck', arg: s.id }), class: s.id === curSection ? 'cur' : '', onclick: (e) => { if (route.page === 'deck') { e.preventDefault(); history.replaceState(null, '', hashFor({ page: 'deck', arg: s.id })); curSection = s.id; const el = document.getElementById('sec-' + s.id); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); refreshRail(); } layout.classList.remove('open'); } }, h('span', { class: ['state', seen()[s.id] ? 'seen' : ''] }), PF.i18n.get('deck.' + s.id + '.title') || s.id))));
      });
    }
    const mods = (PF.COURSE || []).filter((m) => m.lessons.length);
    if (mods.length) { kids.push(h('div', { class: 'rail-h' }, t('common.lessons'))); mods.forEach((m) => m.lessons.forEach((l) => kids.push(nav(hashFor({ page: 'learn', arg: l.id }), t('learn.' + l.id + '.title'), { cur: route.page === 'learn' && route.arg === l.id, plain: true, ico: icon(lessonDone(l.id) ? 'check' : 'book') })))); }
    if (PF.sim.LABS.length) kids.push(nav(hashFor({ page: 'labs' }), t('common.labs'), { cur: route.page === 'labs' || route.page === 'lab', plain: true, ico: icon('hand') }));
    (ext().nav || []).forEach((n) => kids.push(nav(hashFor({ page: n.page }), n.label(), { cur: route.page === n.page, plain: true, ico: icon(n.icon) })));
    kids.push(nav(hashFor({ page: 'settings' }), t('common.settings'), { cur: route.page === 'settings', plain: true, ico: icon('gear') }));
    const keep = rail.scrollTop; rail.replaceChildren(...kids); rail.scrollTop = keep;
    const sub = rail.querySelector('.subs a.cur'); if (sub && route.page === 'deck') { const r = sub.getBoundingClientRect(), rr = rail.getBoundingClientRect(); if (r.top < rr.top || r.bottom > rr.bottom) sub.scrollIntoView({ block: 'nearest' }); }
  }

  function buildShell() {
    const app = document.getElementById('app');
    top = h('header', { class: 'top' });
    rail = h('aside', { class: 'rail', 'aria-label': 'Contents' });
    main = h('main', { id: 'main', class: 'main' });
    layout = h('div', { class: 'layout' }, rail, main);
    app.replaceChildren(top, layout);
    buildTop(); refreshRail();
  }
  function renderPage(keepScroll) {
    runCleanups();
    const keep = main.scrollTop;
    const pg = (pageFn(route.page) || pages.home)();
    if (!keepScroll && pg.classList) pg.classList.add('pg-in');   // entry transition; a re-render in place does not replay it
    main.replaceChildren(pg);
    main.scrollTop = keepScroll ? keep : 0;
    refreshRail();
  }
  document.addEventListener('keydown', (e) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') && window.__search) { e.preventDefault(); window.__search.focus(); } });

  // ------------------------------------------------------------------ ?qa self-test
  // Renders every page in every language. Reports: missing translations, ⟦key⟧ markers, overflow, missing images,
  // process language that does not belong in learner text, and plays every lab to the end with "Do it for me".
  const NOT_FOR_LEARNERS = [/\b(this|the|next|previous) slides?\b/i, /\b(this|the) (deck|presentation|talk|session)\b/i, /\b(presenter|speaker notes?)\b/i, /\b(machine[- ]translat|placeholder|lorem ipsum|TODO|TBD)\b/i, /\bdraft (text|translation)\b/i];
  async function renderQa() {
    const root = document.getElementById('app');
    const status = h('p', null, 'Loading all languages…');
    root.replaceChildren(h('div', { class: 'qa' }, h('h1', null, 'QA report'), status));
    await PF.i18n.loadAll();
    const host = h('div', { style: 'position:fixed;left:0;top:0;width:1280px;visibility:hidden' });
    document.body.appendChild(host);
    main = host; layout = h('div'); top = h('div'); rail = null;
    const rows = [], origLang = PF.i18n.lang, only = params.get('qa');
    const keep = PF.SITE.keepEnglish || [];
    const sameAsEnglish = (lang) => {
      const found = [];
      const walk = (a, b, p) => {
        if (!a || typeof a !== 'object') return;
        Object.keys(a).forEach((k) => {
          const v = a[k], e = b && b[k], path = p ? p + '.' + k : k;
          if (typeof v === 'string') { if (v === e && /[A-Za-z]{4,}/.test(v) && !keep.includes(path) && !keep.includes(lang + ':' + path)) found.push(path); } else walk(v, e, path);
        });
      };
      Object.keys(PF.locales[lang] || {}).forEach((ns) => walk(PF.locales[lang][ns], (PF.locales.en || {})[ns], ns));
      return found;
    };
    // A site without English keeps its source text in the fallback, so the source language is the same as the fallback by design.
    const noEn = !PF.LANGS.some((l) => l.code === 'en');
    const sameRows = PF.LANGS.map((l) => l.code).filter((c) => c !== 'en' && !(noEn && c === PF.SITE.source) && (!only || c === only)).map((lang) => {
      const same = sameAsEnglish(lang);
      return same.length ? { lang, id: 'locale', issues: ['identical to ' + (noEn ? 'the ' + PF.SITE.source + ' text' : 'English') + ' (untranslated?): ' + same.length + ' string(s)'], miss: same } : null;
    }).filter(Boolean);
    const chapters = HAS_DECK() ? PF.deck.chapters().map((g) => (PF.DECK[g.slides.find((i) => PF.DECK[i].layout !== 'chapter') != null ? g.slides.find((i) => PF.DECK[i].layout !== 'chapter') : g.slides[0]] || {}).id).filter(Boolean) : [];
    const targets = [['home'], ['settings']].concat(PF.sim.LABS.length ? [['labs']] : [], PF.LESSONS.map((l) => ['learn', l.id]), PF.sim.LABS.map((l) => ['lab', l.id]), (ext().qa || []).map((p) => [p]), chapters.map((id) => ['deck', id]), (PF.DECK || []).map((s) => ['slide', s.id]));
    for (const lang of PF.LANGS.map((l) => l.code).filter((c) => !only || c === only)) {
      PF.i18n.lang = lang; document.documentElement.setAttribute('lang', lang);
      for (const [page, arg] of targets) {
        PF.i18n.missing.clear(); runCleanups();
        route = { page, arg }; host.replaceChildren();
        const issues = [];
        try { host.appendChild(page === 'slide' ? PF.deck.render(arg) : pageFn(page)()); } catch (err) { issues.push('ERROR ' + err.message); }
        if (page === 'slide') {
          const cues = PF.i18n.get('deck.' + arg + '.cues') || [], enCues = (PF.locales.en.deck[arg] || {}).cues || [];
          if (cues.length !== enCues.length) issues.push('cue count ' + cues.length + ' differs from English ' + enCues.length);
          cues.forEach((c, i) => { if (!String(c).trim()) issues.push('empty cue ' + (i + 1)); else if (String(c).length > 260) issues.push('cue ' + (i + 1) + ' is ' + String(c).length + ' characters (keep a subtitle under ~260)'); });
          const extra = PF.i18n.get('deck.' + arg + '.extra') || [], enExtra = (PF.locales.en.deck[arg] || {}).extra || [];
          if (extra.length !== enExtra.length) issues.push('added narration: ' + extra.length + ' in this language, ' + enExtra.length + ' in English (rebuild after translating deck/translate-todo)');
          host.querySelectorAll('.pt').forEach((e) => e.classList.add('on'));
          if (lang === 'en') { const txt = host.textContent; NOT_FOR_LEARNERS.forEach((re) => { const m = re.exec(txt); if (m) issues.push('wording that talks about how the page was made: "' + m[0] + '"'); }); }
        }
        await new Promise((r) => setTimeout(r, 0));
        host.querySelectorAll('button, .tag, h1, h2, th, td, .fx-btn').forEach((e) => { if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === 'visible' && e.clientWidth > 0) issues.push('text overflows: ' + e.textContent.slice(0, 40)); });
        host.querySelectorAll('.tb-scroll').forEach((e) => { if (e.scrollWidth > e.clientWidth + 2) issues.push('table is ' + (e.scrollWidth - e.clientWidth) + 'px wider than the page: columns are hidden until the reader scrolls sideways'); });
        host.querySelectorAll('img').forEach((im) => { if (im.complete && im.naturalWidth === 0 && im.getAttribute('src')) issues.push('image missing: ' + im.getAttribute('src')); });
        if (host.textContent.includes('⟦')) issues.push('untranslated key marker in text');
        if (page === 'lab') PF.sim.autoplay(PF.sim.labById(arg)).forEach((p) => issues.push('autoplay: ' + p));
        if (page === 'slide' && !host.querySelector('h1, h2')) issues.push('section has no title');
        runCleanups();
        const miss = [...PF.i18n.missing].filter((m) => m.startsWith(lang + ':')).map((m) => m.slice(lang.length + 1));
        if (issues.length || miss.length) rows.push({ lang, id: page + (arg ? '/' + arg : ''), issues, miss });
      }
    }
    rows.push(...sameRows);
    const probe = h('div', { class: 'pg-in' }); document.body.appendChild(probe);
    const motion = PF.motion ? PF.motion.problems(PF.SITE.motion, PF.DECK) : ['assets/js/core/motion.js is not loaded'];
    if (!/^mx-/.test(getComputedStyle(probe).animationName) && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) motion.push('assets/css/motion.css is not loaded: pages and steps have no entry transition');
    probe.remove();
    if (motion.length) rows.push({ lang: '-', id: 'motion', issues: motion, miss: [] });
    (ext().checks || []).forEach((fn) => { let m = []; try { m = fn() || []; } catch (err) { m = ['check failed: ' + err.message]; } if (m.length) rows.push({ lang: '-', id: 'module', issues: m, miss: [] }); });
    PF.i18n.lang = origLang; host.remove();
    status.textContent = rows.length ? rows.length + ' page/language combinations with findings.' : 'No findings. Every page renders in every language, and every lab plays to the end.';
    root.firstChild.appendChild(h('table', { class: 'qa-table' },
      h('thead', null, h('tr', null, ['Lang', 'Page', 'Missing keys', 'Issues'].map((x) => h('th', null, x)))),
      h('tbody', null, rows.map((r) => h('tr', null, h('td', null, r.lang), h('td', null, r.id), h('td', null, r.miss.slice(0, 12).join(', ') + (r.miss.length > 12 ? ' … +' + (r.miss.length - 12) : '')), h('td', null, r.issues.slice(0, 8).join(' | ')))))));
    window.__qaResult = rows;
    document.body.appendChild(h('script', { type: 'application/json', id: 'qa-json' }, JSON.stringify({ findings: rows.length, rows: rows.slice(0, 60) })));
    document.body.style.overflow = 'auto';
  }

  // ------------------------------------------------------------------ start
  async function init() {
    const d = PF.store.data;
    if (['dark', 'light'].includes(params.get('theme'))) d.theme = params.get('theme');
    document.documentElement.setAttribute('data-theme', d.theme || 'light');
    const from = parseHash();
    let lang = (from && from.lang) || params.get('lang') || d.lang || (PF.SITE.autoDetect ? PF.i18n.detect() : PF.i18n.first());
    if (!PF.LANGS.some((l) => l.code === lang)) lang = PF.i18n.first();
    await PF.i18n.load(lang);
    PF.i18n.lang = lang; PF.store.set({ lang });
    document.documentElement.setAttribute('lang', lang);
    document.title = PF.t('common.siteTitle') + ' · v' + PF.SITE.version;
    if (QA) { renderQa(); return; }
    route = from ? { page: from.page, arg: from.arg } : { page: 'home', arg: null };
    if (!from || !from.lang) history.replaceState(null, '', hashFor(route));
    buildShell(); renderPage();
    PF.shell = { refresh() { buildTop(); refreshRail(); } };   // add-ons (admin.html) call this after they change titles
    PF.narr.onchange(() => { buildTop(); });
    window.addEventListener('hashchange', async () => {
      const r = parseHash() || { page: 'home' };
      if (r.lang && r.lang !== PF.i18n.lang) { await PF.i18n.load(r.lang); PF.i18n.lang = r.lang; PF.store.set({ lang: r.lang }); document.documentElement.setAttribute('lang', r.lang); document.title = PF.t('common.siteTitle') + ' · v' + PF.SITE.version; route = { page: r.page, arg: r.arg }; buildTop(); renderPage(); return; }
      route = { page: r.page, arg: r.arg };
      if (route.page === 'deck' && r.arg && r.arg === curSection && main.querySelector('#sec-' + r.arg)) { refreshRail(); return; }
      renderPage();
    });
  }
  document.addEventListener('DOMContentLoaded', init);
})();
