/* Platform shell: hash routing, home, lessons, hands-on labs, settings (language/theme) and the ?qa self-test.
 * Routes: #/{lang}/home · #/{lang}/learn/{lessonId} · #/{lang}/labs · #/{lang}/lab/{labId}
 * Plain script; works from file://. */
(function () {
  'use strict';
  const PF = window.PF;
  const { h, md } = PF.util;
  const params = new URLSearchParams(location.search);
  const QA = params.has('qa');
  const t = (k, v) => PF.t(k, v);
  let route = { page: 'home', arg: null };
  let cleanups = [];
  const runCleanups = () => { cleanups.forEach((f) => { try { f(); } catch (e) { /* already gone */ } }); cleanups = []; };

  const hashFor = (r) => '#/' + PF.i18n.lang + '/' + r.page + (r.arg ? '/' + r.arg : '');
  const go = (page, arg) => { location.hash = hashFor({ page, arg }); };
  function parseHash() {
    const m = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    if (!m.length) return null;
    const hasLang = PF.LANGS.some((l) => l.code === m[0]);
    return { lang: hasLang ? m[0] : null, page: (hasLang ? m[1] : m[0]) || 'home', arg: hasLang ? m[2] : m[1] };
  }

  const lessonDone = (id) => !!PF.store.data.lessons[id];
  const labDone = (id) => !!(PF.store.data.sim[id] && PF.store.data.sim[id].done);

  // ------------------------------------------------------------------ pages
  const pages = {
    home() {
      const total = PF.LESSONS.length;
      const done = PF.LESSONS.filter((l) => lessonDone(l.id)).length;
      return h('div', { class: 'page' },
        h('h1', null, t('common.siteTitle')),
        h('p', { class: 'lead', html: md(t('common.tagline')) }),
        h('div', { class: 'progress' }, h('i', { style: { width: Math.round((done / Math.max(1, total)) * 100) + '%' } })),
        h('small', null, t('common.progress', { done, total })),
        PF.COURSE.map((m) => h('section', { class: 'module' },
          h('h2', null, t('learn.modules.' + m.id + '.title')),
          h('ul', { class: 'lessons' }, m.lessons.map((l) => h('li', { class: lessonDone(l.id) ? 'done' : '' },
            h('a', { href: hashFor({ page: 'learn', arg: l.id }) }, t('learn.' + l.id + '.title')),
            l.lab ? h('span', { class: 'tag' }, t('common.handsOn')) : null))))));
    },
    learn() {
      const l = PF.lessonById(route.arg);
      if (!l) return pages.home();
      const body = PF.i18n.get('learn.' + l.id + '.body') || [];
      const labEl = l.lab && PF.sim.labById(l.lab) ? mountLab(PF.sim.labById(l.lab), () => { PF.store.data.lessons[l.id] = true; PF.store.set({ lessons: PF.store.data.lessons }); }) : null;
      return h('article', { class: 'page lesson' },
        h('a', { class: 'back', href: hashFor({ page: 'home' }) }, '← ' + t('common.home')),
        h('h1', null, t('learn.' + l.id + '.title')),
        body.map((p) => h('p', { html: md(p) })),
        labEl,
        h('button', { type: 'button', class: 'btn primary', onclick: () => { PF.store.data.lessons[l.id] = true; PF.store.set({ lessons: PF.store.data.lessons }); go('home'); } }, t('common.markDone')));
    },
    labs() {
      return h('div', { class: 'page' }, h('h1', null, t('common.labs')),
        h('ul', { class: 'lessons' }, PF.sim.LABS.map((l) => h('li', { class: labDone(l.id) ? 'done' : '' },
          h('a', { href: hashFor({ page: 'lab', arg: l.id }) }, t('sim.labs.' + l.id + '.title')), h('span', { class: 'tag' }, t('common.minutes', { n: l.minutes }))))));
    },
    lab() {
      const lab = PF.sim.labById(route.arg);
      if (!lab) return pages.labs();
      return h('div', { class: 'page wide' }, h('a', { class: 'back', href: hashFor({ page: 'labs' }) }, '← ' + t('common.labs')), mountLab(lab));
    },
  };

  function mountLab(lab, onFinish) {
    const m = PF.sim.mount(lab, { onFinish });
    cleanups.push(m.destroy);
    return m.el;
  }

  // ------------------------------------------------------------------ shell
  let main;
  function buildShell() {
    const app = document.getElementById('app');
    main = h('main', { id: 'main' });
    const langSel = h('select', { 'aria-label': 'Language', onchange: (e) => { location.hash = '#/' + e.target.value + '/' + route.page + (route.arg ? '/' + route.arg : ''); } },
      PF.LANGS.map((l) => h('option', { value: l.code, selected: l.code === PF.i18n.lang ? true : null }, l.label)));
    app.replaceChildren(
      h('header', { class: 'top' },
        h('a', { class: 'brand', href: hashFor({ page: 'home' }) }, t('common.siteTitle')),
        h('nav', null, h('a', { href: hashFor({ page: 'home' }) }, t('common.home')), h('a', { href: hashFor({ page: 'labs' }) }, t('common.labs'))),
        h('span', { class: 'grow' }), langSel,
        h('button', { type: 'button', class: 'btn sm', onclick: () => { const d = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'; document.documentElement.setAttribute('data-theme', d); PF.store.set({ theme: d }); } }, '◐')),
      main);
  }
  function renderPage() {
    runCleanups();
    main.replaceChildren((pages[route.page] || pages.home)());
    window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------------ ?qa self-test
  // Renders every page in every language. Reports: missing translations, ⟦key⟧ markers, overflow, missing images,
  // and plays every lab to the end with "Do it for me" (so a step whose highlight does not exist is caught).
  async function renderQa() {
    const root = document.getElementById('app');
    const status = h('p', null, 'Loading all languages…');
    root.replaceChildren(h('div', { class: 'qa' }, h('h1', null, 'QA report'), status));
    await PF.i18n.loadAll();
    const host = h('div', { style: 'position:fixed;left:0;top:0;width:1280px;visibility:hidden' });
    document.body.appendChild(host);
    main = host;
    const rows = [];
    const origLang = PF.i18n.lang;
    const only = params.get('qa');
    // A non-English string identical to English is an untranslated copy (scaffold starts every language as a copy).
    // Intentional identical words (product names, "OK") can be listed in PF.SITE.keepEnglish as dotted keys.
    const keep = PF.SITE.keepEnglish || [];
    const sameAsEnglish = (lang) => {
      const found = [];
      const walk = (a, b, p) => {
        if (!a || typeof a !== 'object') return;
        Object.keys(a).forEach((k) => {
          const v = a[k], e = b && b[k], path = p ? p + '.' + k : k;
          if (typeof v === 'string') { if (v === e && /[A-Za-z]{4,}/.test(v) && !keep.includes(path)) found.push(path); }
          else walk(v, e, path);
        });
      };
      Object.keys(PF.locales[lang] || {}).forEach((ns) => walk(PF.locales[lang][ns], (PF.locales.en || {})[ns], ns));
      return found;
    };
    const sameRows = PF.LANGS.map((l) => l.code).filter((c) => c !== 'en' && (!only || c === only)).map((lang) => {
      const same = sameAsEnglish(lang);
      return same.length ? { lang, id: 'locale', issues: ['identical to English (untranslated?): ' + same.length + ' string(s)'], miss: same } : null;
    }).filter(Boolean);
    const targets = [['home'], ['labs']].concat(PF.LESSONS.map((l) => ['learn', l.id]), PF.sim.LABS.map((l) => ['lab', l.id]));
    for (const lang of PF.LANGS.map((l) => l.code).filter((c) => !only || c === only)) {
      PF.i18n.lang = lang;
      document.documentElement.setAttribute('lang', lang);
      for (const [page, arg] of targets) {
        PF.i18n.missing.clear();
        runCleanups();
        route = { page, arg };
        host.replaceChildren();
        const issues = [];
        try { host.appendChild(pages[page]()); } catch (err) { issues.push('ERROR ' + err.message); }
        await new Promise((r) => setTimeout(r, 0));
        host.querySelectorAll('button, .tag, h1, h2, th, td, .fx-btn').forEach((e) => { if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === 'visible' && e.clientWidth > 0) issues.push('text overflows: ' + e.textContent.slice(0, 40)); });
        host.querySelectorAll('img').forEach((im) => { if (im.complete && im.naturalWidth === 0 && im.getAttribute('src')) issues.push('image missing: ' + im.getAttribute('src')); });
        if (host.textContent.includes('⟦')) issues.push('untranslated key marker in text');
        if (page === 'lab') PF.sim.autoplay(PF.sim.labById(arg)).forEach((p) => issues.push('autoplay: ' + p));
        runCleanups();
        const miss = [...PF.i18n.missing].filter((m) => m.startsWith(lang + ':')).map((m) => m.slice(lang.length + 1));
        if (issues.length || miss.length) rows.push({ lang, id: page + (arg ? '/' + arg : ''), issues, miss });
      }
    }
    rows.push(...sameRows);
    PF.i18n.lang = origLang;
    host.remove();
    status.textContent = rows.length ? rows.length + ' page/language combinations with findings.' : 'No findings. Every page renders in every language, and every lab plays to the end.';
    root.firstChild.appendChild(h('table', { class: 'qa-table' },
      h('thead', null, h('tr', null, ['Lang', 'Page', 'Missing keys', 'Issues'].map((x) => h('th', null, x)))),
      h('tbody', null, rows.map((r) => h('tr', null, h('td', null, r.lang), h('td', null, r.id),
        h('td', null, r.miss.slice(0, 12).join(', ') + (r.miss.length > 12 ? ' … +' + (r.miss.length - 12) : '')),
        h('td', null, r.issues.slice(0, 8).join(' | ')))))));
    window.__qaResult = rows;
    // Machine-readable result for scripts/verify.mjs (it reads the page's DOM after the run).
    document.body.appendChild(h('script', { type: 'application/json', id: 'qa-json' }, JSON.stringify({ findings: rows.length, rows: rows.slice(0, 60) })));
  }

  // ------------------------------------------------------------------ start
  async function init() {
    const d = PF.store.data;
    if (['dark', 'light'].includes(params.get('theme'))) d.theme = params.get('theme');
    document.documentElement.setAttribute('data-theme', d.theme || 'light');
    const from = parseHash();
    let lang = (from && from.lang) || params.get('lang') || d.lang || PF.i18n.detect();
    if (!PF.LANGS.some((l) => l.code === lang)) lang = 'en';
    await PF.i18n.load(lang);
    PF.i18n.lang = lang;
    PF.store.set({ lang });
    document.documentElement.setAttribute('lang', lang);
    if (QA) { renderQa(); return; }
    route = from ? { page: from.page, arg: from.arg } : { page: 'home', arg: null };
    if (!from || !from.lang) history.replaceState(null, '', hashFor(route));
    buildShell();
    renderPage();
    window.addEventListener('hashchange', async () => {
      const r = parseHash() || { page: 'home' };
      if (r.lang && r.lang !== PF.i18n.lang) { await PF.i18n.load(r.lang); PF.i18n.lang = r.lang; PF.store.set({ lang: r.lang }); document.documentElement.setAttribute('lang', r.lang); route = { page: r.page, arg: r.arg }; buildShell(); renderPage(); return; }
      route = { page: r.page, arg: r.arg };
      renderPage();
    });
  }
  document.addEventListener('DOMContentLoaded', init);
})();
