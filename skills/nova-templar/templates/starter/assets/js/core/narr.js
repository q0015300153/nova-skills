/* Narration: voice clips + subtitles, one "cue" at a time.
 *
 * A cue is one short passage of text with a stable id, e.g. "s04-c1" (written section), "s04-u1" (added by a reader) or
 * "lab-firstItem-open" (lab step). Its words live in the locale files. Its voice is OPTIONAL and comes from two places:
 *   - the site folder:  assets/audio/<lang>/<cueId>.mp3|m4a|ogg|wav, listed in assets/js/content/audio.js (PF.AUDIO,
 *     written by deck-build / export-narration, because a page opened from disk cannot list a folder);
 *   - clips kept in this browser (IndexedDB) through PF.audio.put: a host page or an earlier version of the site may have added some.
 * Everything that plays sound (listen buttons, "listen to this chapter", the voice and subtitle switches) appears only
 * when the current language has at least one clip. With no clips the site is simply a well-written guide.
 *
 * Subtitles are shown while a clip plays and are rendered from the locale text (a .vtt cannot be fetched from file://).
 * The .vtt/.srt/.csv files written by export-narration.mjs, or downloaded in admin.html, are for whoever records the voice.
 *
 * PF.audio.has(id[, lang])  PF.audio.any([lang])  PF.audio.put/del/list/ready   (clip registry)
 * PF.narr.speak(id, text, {sub}) -> Promise<'audio'|'none'|'blocked'|'stopped'>   resolves when the cue is over
 * PF.narr.stop()   PF.narr.voice / PF.narr.subs (booleans, persisted)   PF.narr.onchange(fn) */
(function () {
  'use strict';
  const PF = window.PF;
  const { h } = PF.util;
  const plain = (s) => String(s).replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
  const data = PF.store.data;
  if (data.voice === undefined) data.voice = true;
  if (data.subs === undefined) data.subs = true;
  const listeners = [];
  const emit = () => listeners.forEach((f) => { try { f(); } catch (e) { /* ignore */ } });

  // ------------------------------------------------------------ clip registry
  const built = PF.AUDIO || {};                 // { lang: { cueId: 'mp3' } } from assets/js/content/audio.js
  const mine = {};                              // { 'lang/cueId': { blob, name, url } } imported in this browser
  let db = null;
  const dbOpen = () => new Promise((res) => {
    try {
      const rq = indexedDB.open('pf-audio:' + PF.SITE.id, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('clips');
      rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); rq.onblocked = () => res(null);
    } catch (e) { res(null); }
  });
  const tx = (mode, fn) => new Promise((res) => {
    if (!db) { res(null); return; }
    try { const t = db.transaction('clips', mode); const out = fn(t.objectStore('clips')); t.oncomplete = () => res(out && out.result !== undefined ? out.result : true); t.onerror = t.onabort = () => res(null); } catch (e) { res(null); }
  });
  const A = PF.audio = {
    persistent: false,
    ready: null,
    key: (id, lang) => (lang || PF.i18n.lang) + '/' + id,
    has(id, lang) { lang = lang || PF.i18n.lang; return !!(mine[lang + '/' + id] || (built[lang] && built[lang][id])); },
    source(id, lang) { lang = lang || PF.i18n.lang; return mine[lang + '/' + id] ? 'imported' : (built[lang] && built[lang][id]) ? 'site' : null; },
    any(lang) { lang = lang || PF.i18n.lang; return Object.keys(mine).some((k) => k.startsWith(lang + '/')) || !!(built[lang] && Object.keys(built[lang]).length); },
    url(id, lang) { lang = lang || PF.i18n.lang; const m = mine[lang + '/' + id]; if (m) return m.url; const e = built[lang] && built[lang][id]; return e ? 'assets/audio/' + lang + '/' + id + '.' + e : null; },
    /** All clip ids for a language, imported ones included. */
    list(lang) { lang = lang || PF.i18n.lang; return [...new Set([...Object.keys(built[lang] || {}), ...Object.keys(mine).filter((k) => k.startsWith(lang + '/')).map((k) => k.slice(lang.length + 1))])]; },
    /** Keep an imported clip (a Blob) for lang/cueId. */
    async put(id, lang, blob, name) {
      lang = lang || PF.i18n.lang;
      const old = mine[lang + '/' + id]; if (old) URL.revokeObjectURL(old.url);
      mine[lang + '/' + id] = { blob, name: name || id, url: URL.createObjectURL(blob) };
      if (db) await tx('readwrite', (s) => s.put({ blob, name: name || id }, lang + '/' + id));
      emit();
    },
    async del(id, lang) {
      lang = lang || PF.i18n.lang; const old = mine[lang + '/' + id]; if (!old) return;
      URL.revokeObjectURL(old.url); delete mine[lang + '/' + id];
      if (db) await tx('readwrite', (s) => s.delete(lang + '/' + id));
      emit();
    },
    /** The blob of any clip (imported, or fetched from the site folder when the browser allows it). */
    async blob(id, lang) {
      lang = lang || PF.i18n.lang; const m = mine[lang + '/' + id]; if (m) return { blob: m.blob, ext: (m.name.split('.').pop() || 'mp3').toLowerCase() };
      const e = built[lang] && built[lang][id]; if (!e) return null;
      try { const r = await fetch('assets/audio/' + lang + '/' + id + '.' + e); if (r.ok) return { blob: await r.blob(), ext: e }; } catch (err) { /* file:// refuses fetch */ }
      return null;
    },
  };
  A.ready = (async () => {
    db = await dbOpen(); A.persistent = !!db;
    if (!db) return;
    await new Promise((res) => {
      try {
        const t = db.transaction('clips', 'readonly'), s = t.objectStore('clips'), rq = s.openCursor();
        rq.onsuccess = () => { const c = rq.result; if (!c) return; const v = c.value; if (v && v.blob) mine[c.key] = { blob: v.blob, name: v.name, url: URL.createObjectURL(v.blob) }; c.continue(); };
        t.oncomplete = res; t.onerror = t.onabort = res;
      } catch (e) { res(); }
    });
    emit();
  })();

  // ------------------------------------------------------------ voice / subtitle switches
  const N = PF.narr = {
    unlocked: false,       // true after the first click / key press: browsers refuse audio before that
    blocked: false,        // a clip was refused for lack of a gesture; the UI offers a "tap to hear" button
    current: null,
    get voice() { return !!data.voice; },
    get subs() { return data.subs !== false; },
    setVoice(v) { PF.store.set({ voice: !!v }); if (!v) N.stop(); emit(); },
    setSubs(v) { PF.store.set({ subs: !!v }); if (!v) hideSub(); emit(); },
    onchange(fn) { listeners.push(fn); },
    /** Can this cue be heard right now? (a clip exists, voice is on) */
    canPlay(id) { return N.voice && A.has(id); },
  };

  // ------------------------------------------------------------ subtitle bar (one element in <body>)
  let bar = null, barText = null, hideTimer = 0;
  function showSub(text) {
    clearTimeout(hideTimer);
    if (!N.subs) { hideSub(); return; }
    if (!bar) { barText = h('span', { class: 'narr-text' }); bar = h('div', { class: 'narr-sub', role: 'status', 'aria-live': 'polite' }, barText); document.body.appendChild(bar); }
    barText.textContent = plain(text); bar.classList.add('on');
  }
  function hideSub() { clearTimeout(hideTimer); if (bar) bar.classList.remove('on'); }

  // ------------------------------------------------------------ playback
  let audio = null, seq = 0, cancel = null;
  N.stop = function () {
    seq++;
    if (cancel) { const c = cancel; cancel = null; c('stopped'); }
    if (audio) { try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch (e) { /* gone */ } audio = null; }
    N.current = null; hideSub();
  };
  /** Speak one cue. Always resolves, never rejects. With no clip (or voice off) it resolves 'none' at once. */
  N.speak = function (id, text, opts) {
    opts = opts || {};
    N.stop();
    const url = N.voice ? A.url(id) : null;
    if (!url) return Promise.resolve('none');
    const my = ++seq; N.current = id;
    return new Promise((resolve) => {
      let settled = false, probe = 0;
      const end = (why) => {
        if (settled) return; settled = true; clearTimeout(probe);
        if (audio && my === seq) audio.onended = audio.onerror = audio.onloadedmetadata = null;
        if (my === seq) { N.current = null; if (opts.sub !== false) hideTimer = setTimeout(hideSub, 500); }
        resolve(why);
      };
      cancel = end;
      const a = audio = new Audio(); a.preload = 'auto';
      probe = setTimeout(() => end('none'), 4000);
      a.onerror = () => end('none');
      a.onloadedmetadata = () => {
        clearTimeout(probe);
        a.onended = () => end('audio'); a.onerror = () => end('audio');
        if (opts.sub !== false) showSub(text);
        const p = a.play();
        if (p && p.catch) p.catch((err) => { if (my !== seq || settled) return; hideSub(); if (err && err.name === 'NotAllowedError') { N.blocked = true; emit(); end('blocked'); } else end('none'); });
      };
      a.src = url;
    });
  };

  const unlock = () => {
    if (N.unlocked) return; N.unlocked = true;
    document.removeEventListener('pointerdown', unlock, true); document.removeEventListener('keydown', unlock, true);
    if (N.blocked) { N.blocked = false; emit(); }
  };
  document.addEventListener('pointerdown', unlock, true); document.addEventListener('keydown', unlock, true);
})();
