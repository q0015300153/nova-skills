/* Host integration contract. The site works on its own; a parent system (portal, LMS, app shell) that embeds it in an
 * <iframe> -- or opens it in a window -- can read progress and drive it through PF.host (same page) or postMessage.
 * This file only DEFINES the interface. It stores nothing outside the browser and talks to nobody unless a parent asks or
 * the site is embedded (then it announces itself to its parent). Protocol and schemas: references/host-integration.md */
(function () {
  'use strict';
  const PF = window.PF;
  const PROTO = 'nova-templar', V = 1;
  const listeners = {};
  const t = (k, fb) => { const v = PF.t(k); return v && v.indexOf('⟦') !== 0 ? v : fb; };

  // ---------------------------------------------------------------- units (the things that can be "done")
  function units() {
    const out = [], d = PF.store.data, seen = (d.deck && d.deck.seen) || {};
    (PF.DECK || []).filter((s) => s.layout !== 'chapter').forEach((s) => out.push({ id: s.id, kind: 'section', done: !!seen[s.id] }));
    (PF.LESSONS || []).forEach((l) => out.push({ id: l.id, kind: 'lesson', done: !!d.lessons[l.id] }));
    ((PF.sim && PF.sim.LABS) || []).forEach((l) => out.push({ id: l.id, kind: 'lab', done: !!(d.sim[l.id] && d.sim[l.id].done) }));
    return out;
  }

  /** Progress snapshot, schema "nova-templar.progress" v1. Language-neutral ids; safe to persist in a parent system. */
  function progress() {
    const u = units(), done = u.filter((x) => x.done).length, d = PF.store.data;
    return {
      schema: 'nova-templar.progress', v: V, siteId: PF.SITE.id, siteVersion: PF.SITE.version,
      lang: PF.i18n.lang, updatedAt: d.hostAt || null, last: (d.deck && d.deck.last) || null,
      total: u.length, done, percent: u.length ? Math.round((done / u.length) * 100) : 0,
      complete: u.length > 0 && done === u.length, units: u,
      ...(PF.ach ? { xp: PF.ach.xp(), achievements: PF.ach.unlockedList() } : {}),   // only when the achievements module is installed
    };
  }

  /** Content structure, schema "nova-templar.manifest" v1: what the parent can show in its own navigation or reports. */
  function manifest() {
    const lang = PF.i18n.lang, chapters = [];
    if (PF.deck && PF.DECK && PF.DECK.length) PF.deck.chapters().forEach((g) => {
      const secs = g.slides.map((i) => PF.DECK[i]).filter((s) => s.layout !== 'chapter');
      const head = PF.DECK[g.slides[0]];
      chapters.push({ id: g.id || head.id, title: t('deck.' + head.id + '.title', head.id), sections: secs.map((s) => ({
        id: s.id, title: t('deck.' + s.id + '.title', s.id), exercise: s.layout === 'widget' || s.layout === 'table',
        cues: PF.deck.sectionCues ? (PF.deck.sectionCues(s) || []).map((c) => c.id) : [], route: '#/' + lang + '/deck/' + s.id })) });
    });
    return {
      schema: 'nova-templar.manifest', v: V, siteId: PF.SITE.id, siteVersion: PF.SITE.version, title: t('common.siteTitle', PF.SITE.id),
      lang, langs: PF.LANGS.map((l) => l.code), chapters,
      lessons: (PF.LESSONS || []).map((l) => ({ id: l.id, module: l.module, lab: l.lab || null, route: '#/' + lang + '/learn/' + l.id })),
      labs: ((PF.sim && PF.sim.LABS) || []).map((l) => ({ id: l.id, route: '#/' + lang + '/lab/' + l.id })),
      voice: { available: !!(PF.audio && PF.audio.any(lang)), enabled: !!(PF.narr && PF.narr.voice) },
    };
  }

  /** Learner state a parent may save and hand back later (e.g. across devices). Excludes imported audio and reader notes. */
  function getState() {
    const d = PF.store.data;
    return { schema: 'nova-templar.state', v: V, siteId: PF.SITE.id, lang: d.lang || null, theme: d.theme || null, lessons: d.lessons, sim: d.sim, ...(PF.ach ? { achievements: Object.assign({}, (d.ach || {}).unlocked) } : {}), deck: d.deck ? { seen: d.deck.seen || {}, last: d.deck.last || null, widgets: d.deck.widgets || {} } : null };
  }
  function setState(s) {
    if (!s || s.schema !== 'nova-templar.state' || s.siteId !== PF.SITE.id) return false;
    const merge = (a, b) => Object.assign({}, a || {}, b || {});
    const d = PF.store.data, deck = d.deck || {};
    PF.store.set({ lessons: merge(d.lessons, s.lessons), sim: merge(d.sim, s.sim),
      deck: s.deck ? Object.assign(deck, { seen: merge(deck.seen, s.deck.seen), widgets: merge(deck.widgets, s.deck.widgets), last: s.deck.last || deck.last || null }) : deck });
    if (PF.ach && s.achievements) PF.ach.merge(s.achievements);
    return true;
  }

  // ---------------------------------------------------------------- events
  const HOST = {
    protocol: PROTO, version: V, progress, manifest, getState, setState,
    on(name, fn) { (listeners[name] = listeners[name] || []).push(fn); return () => { listeners[name] = (listeners[name] || []).filter((f) => f !== fn); }; },
    emit(name, data) {
      (listeners[name] || []).concat(listeners['*'] || []).forEach((f) => { try { f(data, name); } catch (e) { /* a listener must not break the site */ } });
      post({ nova: PROTO, v: V, type: 'event', name, data });
    },
    goto(route) { if (typeof route === 'string' && /^#\/[\w-]+\//.test(route)) { location.hash = route; return true; } return false; },
    setLang(code) { if (!PF.LANGS.some((l) => l.code === code)) return false; const m = /^#\/[\w-]+\/(.*)$/.exec(location.hash); location.hash = '#/' + code + '/' + (m ? m[1] : 'home'); return true; },
    setVoice(on) { if (!PF.narr) return false; PF.narr.setVoice(!!on); return true; },
    reset() { const lang = PF.i18n.lang; PF.store.reset(); PF.store.set({ lang }); HOST.emit('progress', progress()); return true; },
  };
  PF.host = HOST;

  // ---------------------------------------------------------------- postMessage (only when embedded / opened by a parent)
  const parentWin = () => (window.parent !== window ? window.parent : window.opener || null);
  const allowed = (origin) => { const o = PF.SITE.hostOrigins; return !Array.isArray(o) || !o.length || o.includes(origin); };
  let lastOrigin = null;
  function post(msg, to) {
    const w = to || parentWin();
    if (!w) return;
    const o = PF.SITE.hostOrigins;
    const target = Array.isArray(o) && o.length ? (lastOrigin && o.includes(lastOrigin) ? lastOrigin : o[0]) : (lastOrigin && lastOrigin !== 'null' ? lastOrigin : '*');
    try { w.postMessage(msg, target); } catch (e) { /* closed or blocked parent */ }
  }

  const COMMANDS = {
    ping: () => ({ protocol: PROTO, version: V, siteId: PF.SITE.id, siteVersion: PF.SITE.version }),
    getProgress: progress, getManifest: manifest, getState,
    setState: (m) => ({ applied: setState(m.state) }),
    goto: (m) => ({ applied: HOST.goto(m.route) }),
    setLang: (m) => ({ applied: HOST.setLang(m.lang) }),
    setVoice: (m) => ({ applied: HOST.setVoice(m.on) }),
    getAchievements: () => (PF.ach ? PF.ach.catalog() : []),                       // achievements module: every badge with kind, xp, title, unlock time
    setAchievementStats: (m) => ({ applied: !!(PF.ach && PF.ach.setStats(m.percent, m.learners, m.rareBelow)) }),   // achievements module: {percent:{id:0..100}, learners?, rareBelow?}
    reset: () => ({ applied: HOST.reset() }),
  };

  window.addEventListener('message', (e) => {
    const m = e.data;
    if (!m || m.nova !== PROTO || m.type !== 'command') return;
    if (e.source !== parentWin() || !allowed(e.origin)) return;     // only the embedding parent, and only listed origins when configured
    lastOrigin = e.origin;
    const fn = COMMANDS[m.cmd];
    if (!fn) { post({ nova: PROTO, v: V, type: 'reply', id: m.id, ok: false, error: 'unknown-command' }, e.source); return; }
    let data; try { data = fn(m); } catch (err) { post({ nova: PROTO, v: V, type: 'reply', id: m.id, ok: false, error: String(err && err.message || err) }, e.source); return; }
    post({ nova: PROTO, v: V, type: 'reply', id: m.id, ok: true, data }, e.source);
  });

  // ---------------------------------------------------------------- change notifications
  let timer = null, lastKey = '';
  const set0 = PF.store.set;
  PF.store.set = function (patch) {
    set0.call(PF.store, patch);
    if (patch && ('lessons' in patch || 'sim' in patch || 'deck' in patch)) {
      PF.store.data.hostAt = new Date().toISOString();
      clearTimeout(timer);
      timer = setTimeout(() => { const p = progress(), key = p.done + '/' + p.total + '|' + p.last; if (key === lastKey) return; lastKey = key; HOST.emit('progress', p); if (p.complete) HOST.emit('complete', p); }, 250);
    }
  };
  window.addEventListener('hashchange', () => HOST.emit('route', { hash: location.hash, lang: PF.i18n.lang }));
  window.addEventListener('load', () => { lastKey = ''; setTimeout(() => HOST.emit('ready', { protocol: PROTO, version: V, siteId: PF.SITE.id, siteVersion: PF.SITE.version, progress: progress() }), 0); });
})();
