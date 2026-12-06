/* Guidebook reader: a chapter is one long, readable page (like an encyclopedia entry), never a slide player.
 * Route: #/{lang}/deck/{sectionId}
 *
 * A chapter page has a title block, then its sections. A section has two columns: the content (pictures or video, a hands-on
 * widget or a practice screen, the key points in the layout that fits them (layouts.js, charts.js), a "Remember" note, sources)
 * and a narration block beside it (annotation style) with the narration text of the section. The narration is always visible, with or without voice, and it also appears in a bubble next to
 * what it explains (a key point the reader clicks, the control being used in a hands-on widget, the card being spoken about).
 * index.html is for learning and offers no maintenance (no downloads, no editing); the author edits the site's own text in admin.html.
 * Voice is optional: listen buttons and the voice switch appear only when the current language has voice clips (core/narr.js).
 * While a cue is spoken, the cards it talks about are highlighted.
 *
 * Structure (language-neutral): PF.DECK from deck/slides.json - { id, layout, blocks?, points?, chart?, hi?, cues?, widget?, lab?, media?, rows?, links?, wide? }
 * Text: deck.<id>.{kicker, title, lead, note, points:[{h,t,tag?,c?}], cols?, axes?, center?, chart?, cues:[…], extra:[{id,t}], w:{…}} in assets/locales/<lang>/deck.js */
(function () {
  'use strict';
  const PF = window.PF;
  const { h, md, icon } = PF.util;
  const T = (k, v) => PF.t('deck.ui.' + k, v);
  const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const tx = (id, key, lang) => PF.i18n.get('deck.' + id + '.' + key, lang);
  const D = () => PF.DECK || [];
  const byId = (id) => D().find((s) => s.id === id);
  const st = () => { const d = PF.store.data; d.deck = d.deck || {}; d.deck.seen = d.deck.seen || {}; d.deck.widgets = d.deck.widgets || {}; return d.deck; };
  const save = () => PF.store.set({ deck: PF.store.data.deck });
  const colorOf = (n) => 'var(--m' + ((n % 6) + 1) + ')';
  /** The layout of a section's points: the one it names, or the one picked from the shape of its data (the same in every language). */
  let lyDeck = null, lyMap = {};
  const layoutOf = (s) => { if (lyDeck !== PF.DECK) { lyDeck = PF.DECK; lyMap = PF.deckLayouts.resolve(D(), (PF.locales && PF.locales.en && PF.locales.en.deck) || {}); } return lyMap[s.id] || 'grid'; };

  /** Which points does cue k talk about? Explicit slide.cues wins; otherwise the points are spread evenly over the cues. */
  function focusMap(slide, nCues) {
    if (slide.cues && slide.cues.length) return slide.cues;
    const nPts = (slide.points || []).length, map = [];
    for (let k = 0; k < nCues; k++) { const a = Math.round((k * nPts) / nCues), b = Math.round(((k + 1) * nPts) / nCues); map.push(Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)); }
    return map;
  }

  /** Chapters = a chapter slide plus the slides after it. Slides before the first chapter form the opening group (id null). */
  function chapters() {
    const out = []; let cur = null;
    D().forEach((s, i) => { if (s.layout === 'chapter') { cur = { id: s.id, slides: [i], n: out.filter((c) => c.id).length + 1 }; out.push(cur); } else { if (!cur) { cur = { id: null, slides: [], n: 0 }; out.push(cur); } cur.slides.push(i); } });
    return out;
  }
  const chapterOf = (slideId) => chapters().find((g) => g.slides.some((i) => D()[i].id === slideId));
  const groupTitle = (g) => (g.id ? tx(g.id, 'title') : T('intro'));

  /** The cues of one section in reading order: the built text, then the author's overrides (PF.OVERRIDES.cues, written by admin.html). */
  function sectionCues(slide, lang) {
    lang = lang || PF.i18n.lang;
    const rd = (id, t) => t;
    const ov = PF.OVERRIDES && PF.OVERRIDES.cues && PF.OVERRIDES.cues[lang] && PF.OVERRIDES.cues[lang][slide.id];
    let list;
    if (Array.isArray(ov)) list = ov.map((c) => { const m = /-c(\d+)$/.exec(c.id); return { id: c.id, orig: c.t, text: rd(c.id, c.t), k: m ? +m[1] - 1 : null, extra: !m }; });
    else {
      const base = (tx(slide.id, 'cues', lang) || []).map((t, i) => ({ id: slide.id + '-c' + (i + 1), orig: t, text: rd(slide.id + '-c' + (i + 1), t), k: i }));
      const extra = (tx(slide.id, 'extra', lang) || []).map((e) => ({ id: e.id, orig: e.t, text: rd(e.id, e.t), extra: true }));
      list = [...base, ...extra];
    }
    return list;
  }
  const hiddenCues = () => [];   // kept for admin.js: readers can no longer hide cues
  /** Every cue of the site for one language (used by Settings, exports and the dubbing files). */
  function cuesFor(lang, siteOnly) {
    const out = [];
    chapters().forEach((g) => g.slides.forEach((i) => {
      const s = D()[i];
      sectionCues(s, lang).filter((c) => !c.mine || c.lang === lang).forEach((c) => out.push({ id: c.id, group: groupTitle(g) || '', title: tx(s.id, 'title', lang) || s.id, text: c.text, kind: 'deck', slide: s.id }));
    }));
    return out;
  }

  /** Text search over chapter and section titles, leads, key points and explanations in the current language. */
  function searchIndex() {
    const out = [];
    chapters().forEach((g) => g.slides.forEach((i) => {
      const s = D()[i], pts = (tx(s.id, 'points') || []).map((p) => [p.tag, p.h, p.t].concat(p.c || []).filter(Boolean).join(' ')).join(' ');
      out.push({ id: s.id, title: tx(s.id, 'title') || '', where: g.id && g.id !== s.id ? groupTitle(g) : '', text: [tx(s.id, 'lead'), pts, sectionCues(s).map((c) => c.text).join(' '), tx(s.id, 'note')].filter(Boolean).join(' ') });
    }));
    return out;
  }

  // ------------------------------------------------------------------ pieces
  const chips = (slide) => (slide.links && slide.links.length
    ? h('div', { class: 'dk-src' }, h('span', null, icon('link'), T('sources')), slide.links.map((l) => { let host = l.url; try { host = new URL(l.url).hostname.replace(/^www\./, ''); } catch (e) { /* raw */ } return h('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer', title: l.t || '' }, host + ' ↗'); }))
    : null);

  function mediaEl(m, ctx) {
    const f = typeof m === 'string' ? { file: m } : m;
    const kind = f.kind || (/\.(mp4|webm|mov|m4v)$/i.test(f.file) ? 'video' : 'image');
    if (kind === 'video') {
      const v = h('video', { src: f.file, controls: f.loop ? null : true, loop: f.loop ? true : null, playsinline: true, preload: 'metadata' });
      v.dataset.lessonVideo = f.file;
      if (f.loop) { v.muted = true; v.autoplay = true; v.addEventListener('loadeddata', () => { v.play().catch(() => {}); }); }
      v.addEventListener('play', () => {
        if (f.loop) return;
        if (!PF.player?.ownsVideo?.(v)) PF.player?.pause();
        ctx.stopVoice();
      });
      return h('figure', { class: 'dk-media video' }, v);
    }
    return h('figure', { class: 'dk-media' }, h('img', { src: f.file, alt: f.alt || '', loading: 'lazy' }));
  }

  const iconBtn = (name, label, fn, cls) => h('button', { type: 'button', class: ['tool-btn', cls], title: label, 'aria-label': label, onclick: fn }, icon(name));

  /** One narration cue (a paragraph beside the content). Listening appears only when a voice clip exists. */
  function paragraph(slide, c, ctx) {
    if (PF.admin) return PF.admin.paragraph(slide, c, ctx);
    const p = h('p', { class: 'say', 'data-cue': c.id });
    p.append(h('span', { class: 'say-text', html: md(c.text) }), h('span', { class: 'say-tools' }, iconBtn('volume', T('listenSection'), () => ctx.speakCue(slide.id, c), 'say-play')));
    p.addEventListener('click', (e) => { if (!e.target.closest('a, button, input, .say-tools')) ctx.playFrom(slide, c); });
    return p;
  }

  /** One section = one source slide, written as part of an article. */
  function buildSection(slide, ctx, no) {
    const id = slide.id, L = slide.layout, LY = PF.deckLayouts;
    const title = tx(id, 'title') || '', lead = tx(id, 'lead'), note = tx(id, 'note'), pts = tx(id, 'points') || [];
    const ly = L === 'cover' || !pts.length ? null : layoutOf(slide);
    const sec = h('section', { class: ['sec', 'k-' + L, slide.wide ? 'wide' : ''], id: 'sec-' + id, 'data-id': id, 'data-ly': ly, style: PF.motion ? { '--mx-sec-from': PF.motion.sectionFrom(slide, ly) } : null });
    const head = h('header', { class: 'sec-head' },
      L === 'cover' ? h('p', { class: 'kicker' }, tx(id, 'kicker') || '') : null,
      h('div', { class: 'sec-title' }, no ? h('span', { class: 'sec-no' }, String(no)) : null, h('h2', null, title)),
      lead ? h('p', { class: 'lead', html: md(lead) }) : null);
    const main = h('div', { class: 'sec-main' });
    const side = h('aside', { class: 'narr-side', 'aria-label': T('narration') });
    const sideHead = h('div', { class: 'narr-h' }), prose = h('div', { class: 'prose' }), back = h('div', { class: 'narr-back' });
    side.append(sideHead, prose, back);
    sec.append(head, h('div', { class: 'sec-grid' }, main, side));
    const videoIntros = new Map();
    if (slide.media?.length && !LY.usesMedia(ly)) {
      const captions = tx(id, 'captions') || [];
      main.append(h('div', { class: slide.media.length > 1 ? 'dk-gallery' : 'dk-one' }, slide.media.map((media, i) => {
        const intro = !PF.admin && media.afterCue ? h('div', { class: 'video-intro', hidden: true }) : null;
        if (intro) videoIntros.set(media.afterCue, intro);
        return h('div', { class: 'gal' }, intro, mediaEl(media, ctx), captions[i] ? h('figcaption', null, captions[i]) : null);
      })));
    }
    const fill = () => {
      const cues = sectionCues(slide);
      const beside = cues.filter((c) => !videoIntros.has(c.id));
      for (const [cueId, intro] of videoIntros) {
        const cue = cues.find((c) => c.id === cueId);
        intro.hidden = !cue;
        intro.replaceChildren(...(cue ? [paragraph(slide, cue, ctx)] : []));
      }
      side.hidden = !PF.admin && !beside.length;
      prose.replaceChildren(...(beside.length ? beside.map((c) => paragraph(slide, c, ctx)) : [h('p', { class: 'narr-empty' }, T('narrationEmpty'))]));
      sideHead.replaceChildren(h('b', null, icon('cc'), T('narration')), h('span', { class: 'sec-tools' },
        iconBtn('volume', T('listenSection'), () => ctx.listen(id), 'sec-play')));
      ctx.syncAudio(sec);
      if (PF.admin) PF.admin.afterFill(sec, slide, ctx, { sideHead, prose, back, fill });
    };
    sec._fill = fill; fill();
    const isTable = Array.isArray(slide.rows);
    if (slide.widget || isTable) {
      const wk = isTable ? 'table' : slide.widget.kind, make = PF.deckWidgets && PF.deckWidgets[wk];
      const cfg = isTable ? { ...(slide.widget || {}), rows: slide.rows, cols: slide.cols } : slide.widget;
      const wt = tx(id, 'w') || (cfg.ref && (PF.i18n.get('deck.wg.' + cfg.ref) || PF.i18n.get('deck.ui.wg.' + cfg.ref))) || null;
      main.append(h('div', { class: 'tryit' }, h('div', { class: 'tryit-h' }, h('span', { class: 'pill' }, icon('hand'), T('interactive')), h('span', { class: 'tryit-t' }, T('tryIt'))),
        make ? make(cfg, { w: wt || {}, id, lang: PF.i18n.lang, T, saved: st().widgets[id], done: (v) => { st().widgets[id] = v === undefined ? true : v; save(); } }) : h('p', null, '⟦widget ' + wk + '⟧'), wt || isTable ? null : h('p', { class: 'wg-note' }, '⟦widget text ' + (cfg.ref || id) + '⟧')));
    }
    const tryit = main.querySelector('.tryit');
    // A practice screen: the simulated application with its step guide (assets/js/sim). It brings its own coaching, so no narration bubble follows the clicks.
    const lab = slide.lab && PF.sim && PF.sim.labById(slide.lab);
    if (lab) {
      const m = PF.sim.mount(lab, { qa: !!ctx.qa });
      if (ctx.cleanup) ctx.cleanup.push(m.destroy);
      main.append(h('div', { class: 'tryit lab' }, h('div', { class: 'tryit-h' }, h('span', { class: 'pill' }, icon('hand'), T('practice')), h('span', { class: 'tryit-t' }, T('practiceTip'))), m.el));
    } else if (slide.lab) main.append(h('p', { class: 'wg-note' }, '⟦lab ' + slide.lab + '⟧'));
    if (tryit) {                                               // narration beside the control being used, one cue per step
      const hit = (e) => e.target.closest('button, input, select, textarea, label, tr, li, a, [role="button"]') || e.target;
      tryit.addEventListener('click', (e) => { if (!e.target.closest('.dk-bubble')) ctx.stepSay(sec, slide, hit(e)); });
      tryit.addEventListener('change', (e) => { if (e.target.matches('select, input[type="range"], input[type="text"], textarea')) ctx.stepSay(sec, slide, hit(e)); });
    }
    if (pts.length && L !== 'cover') {
      const env = { slide, id, lang: PF.i18n.lang, T, tx: { points: pts, cols: tx(id, 'cols'), axes: tx(id, 'axes'), center: tx(id, 'center'), chart: tx(id, 'chart') }, media: (m) => mediaEl(m, ctx), saved: st().widgets[id + ':pts'], save: (v) => { st().widgets[id + ':pts'] = v; save(); } };
      const wrap = h('div', { class: 'keypts', 'aria-label': T('keyPoints') }, LY.render(slide, ly, env));
      wrap.querySelectorAll('.pt').forEach((el) => { el.tabIndex = 0; if (el.tagName !== 'TR' && !el.querySelector('input, .pt')) el.setAttribute('role', 'button'); });
      // A click (or Enter) on a point, or on its mark in a drawing, shows what the narration says about it right there (and plays it when there is a clip).
      wrap.addEventListener('click', (e) => { if (e.target.closest('a, button, input, label, summary, .dk-bubble')) return; const mk = e.target.closest('.mk[data-i]'), el = mk ? wrap.querySelector('.pt[data-i="' + mk.dataset.i + '"]') : e.target.closest('.pt'); if (el && wrap.contains(el)) ctx.explain(el, +el.dataset.i); });
      wrap.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('pt')) { e.preventDefault(); ctx.explain(e.target, +e.target.dataset.i); } });
      // Pointing at a point lights its mark in the drawing, and the other way round.
      wrap.addEventListener('pointerover', (e) => { const el = e.target.closest('[data-i]'); wrap.querySelectorAll('.hov').forEach((x) => x.classList.remove('hov')); if (el && wrap.contains(el)) wrap.querySelectorAll('[data-i="' + el.dataset.i + '"]').forEach((x) => x.classList.add('hov')); });
      wrap.addEventListener('pointerleave', () => wrap.querySelectorAll('.hov').forEach((x) => x.classList.remove('hov')));
      main.append(wrap);
    } else if (L === 'cover' && pts.length) main.append(h('div', { class: 'cv-meta' }, pts.map((p) => h('span', { class: 'chip' }, p.h || p.t))));
    if (note) main.append(h('aside', { class: 'remember' }, h('b', null, icon('bulb'), T('remember')), h('p', { html: md(note) })));
    const src = chips(slide); if (src) main.append(src);
    if (PF.admin) PF.admin.section(sec, slide, ctx);
    return sec;
  }

  // ------------------------------------------------------------------ reader
  function mount(startId, env) {
    const all = D(), groups = chapters(), s0 = st();
    let gi = Math.max(0, groups.findIndex((g) => g.slides.some((i) => all[i].id === startId)));
    if (startId == null && s0.last) gi = Math.max(0, groups.findIndex((g) => g.slides.some((i) => all[i].id === s0.last)));
    let auto = !!PF.store.data.autoRead, my = 0, dead = false, listening = false, io = null, autoTimer = 0, curId = null;
    const cleanup = [];   // practice screens to shut down when the chapter changes

    const cursor = h('div', { class: 'dk-cursor', 'aria-hidden': 'true' });
    const bar = h('div', { class: 'rd-bar' });
    const body = h('div', { class: 'rd-body' });
    const hear = h('button', { type: 'button', class: 'dk-hear', style: 'display:none', onclick: () => { PF.narr.unlocked = true; PF.narr.blocked = false; hear.style.display = 'none'; } }, icon('volume'), T('tapToHear'));
    const root = h('article', { class: 'page rd' }, body, cursor, hear);
    const scroller = () => document.getElementById('main');
    const ctx = {
      cleanup,
      stopVoice() { my++; listening = false; PF.narr.stop(); clearSpeaking(); syncBar(); },
      listen(id) { listenFrom(id, false); },
      playFrom(slide, c) { if (PF.player?.playCue) PF.player.playCue(slide.id, c.id); else listenFrom(slide.id, false, c.id); },
      speakCue(id, c) { PF.player?.pause(); my++; listening = false; speak(id, c, true); syncBar(); },
      explain(el, i) {
        if (PF.admin) return;
        const sec = el.closest('.sec'), slide = byId(sec.dataset.id), cs = sectionCues(slide).filter((c) => c.k != null);
        const k = focusMap(slide, cs.length).findIndex((m) => m.includes(i)), c = cs[k];
        if (!c) { hideBubble(); return; }
        if (PF.narr.canPlay(c.id)) { PF.player?.pause(); my++; listening = false; speak(slide.id, c, true, i); } else { clearSpeaking(); showBubble(el, c, slide); el.classList.add('sel'); sec.querySelectorAll('.mk[data-i="' + i + '"]').forEach((m) => m.classList.add('sel')); }
      },
      stepSay(sec, slide, el) {                                 // the next explanation each time the learner uses the widget
        if (PF.admin) return;
        const cs = sectionCues(slide); if (!cs.length) return;
        const n = (sec._step = (sec._step == null ? 0 : sec._step + 1)), c = cs[Math.min(n, cs.length - 1)];
        showBubble(el, c, slide);
      },
      syncAudio, hideBubble: () => hideBubble(), rebuildSection(slide) { const old = body.querySelector('#sec-' + slide.id); if (!old) return; const no = +((old.querySelector('.sec-no') || {}).textContent || 0), n = buildSection(slide, ctx, no); n.classList.add('in'); old.replaceWith(n); if (io) io.observe(n); },
      reopen() { const sc = scroller(), y = sc ? sc.scrollTop : 0; open(gi); if (sc) sc.scrollTop = y; },
      refreshSection(slide) { const sec = body.querySelector('#sec-' + slide.id); if (sec && sec._fill) sec._fill(); },
    };

    /** A narration bubble beside the thing it explains: to the right when there is room, otherwise just below it. */
    let bub = null;
    function hideBubble() { if (bub) { (bub._wrap || bub).remove(); bub = null; } root.querySelectorAll('.sel').forEach((e) => e.classList.remove('sel')); }
    function showBubble(el, c, slide) {
      hideBubble(); if (PF.admin || !el || !c) return;
      const main = el.closest('.sec-main'); if (!main) return;
      const play = PF.narr.canPlay(c.id) ? iconBtn('volume', T('listenSection'), () => ctx.speakCue(slide.id, c), 'bub-play') : null;
      bub = h('div', { class: 'dk-bubble', role: 'status' }, h('span', { class: 'bub-text', html: md(c.text) }), play, iconBtn('x', T('bubbleClose'), hideBubble, 'bub-x'));
      if (el.classList.contains('pt')) {                      // a key point: the bubble sits right under it and pushes what follows down (covers nothing)
        const box = el.closest('.pts');
        bub.classList.add('inline');
        if (!el.getClientRects().length || (box && box.dataset.bub === 'after')) (box || el).after(bub);          // a drawing, or a point folded away: under the whole layout
        else if (el.tagName === 'TR') { bub._wrap = h('tr', { class: 'bub-row' }, h('td', { colspan: String(el.children.length) }, bub)); el.after(bub._wrap); }
        else el.after(bub);
        if (!reduced()) bub.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        return;
      }
      main.append(bub);
      const m = main.getBoundingClientRect(), r = el.getBoundingClientRect(), w = bub.offsetWidth, side = r.right - m.left + 14 + w <= m.width;
      bub.classList.toggle('side', side);
      bub.style.left = Math.round(side ? r.right - m.left + 14 : Math.max(0, Math.min(r.left - m.left, m.width - w))) + 'px';
      bub.style.top = Math.round(side ? r.top - m.top : r.bottom - m.top + 10) + 'px';
      if (!reduced()) bub.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    const onDoc = (e) => { if (bub && !e.target.closest('.dk-bubble, .pt, .tryit')) hideBubble(); };
    const onKey = (e) => { if (e.key === 'Escape') hideBubble(); };
    document.addEventListener('click', onDoc); document.addEventListener('keydown', onKey);

    /** Show listen buttons only for paragraphs that have a voice clip (and only while voice is on). */
    function syncAudio(scope) {
      const on = PF.narr.voice;
      (scope || root).querySelectorAll('.say').forEach((p) => p.classList.toggle('has-clip', on && PF.audio.has(p.dataset.cue)));
      (scope || root).querySelectorAll('.sec').forEach((s) => s.classList.toggle('has-clip', !!s.querySelector('.say.has-clip')));
      if (scope && scope.classList.contains('sec')) scope.classList.toggle('has-clip', !!scope.querySelector('.say.has-clip'));
    }

    function clearSpeaking() { root.querySelectorAll('.say.speaking, .pt.focus, .mk.focus, .sec.now').forEach((e) => e.classList.remove('speaking', 'focus', 'now')); cursor.classList.remove('on'); hideBubble(); }
    function pointCursor(el) {
      if (!el || reduced()) { cursor.classList.remove('on'); return; }
      const c = root.getBoundingClientRect(), r = el.getBoundingClientRect();
      cursor.style.transform = 'translate(' + Math.round(r.left - c.left + Math.min(r.width * 0.7, 140)) + 'px,' + Math.round(r.top - c.top + Math.min(r.height * 0.55, 36)) + 'px)';
      cursor.classList.add('on');
    }
    /** Say one cue: highlight the paragraph, point at the cards it talks about, scroll it into view. */
    async function speak(id, c, manual, onlyPoint, tok) {
      const slide = byId(id), sec = body.querySelector('#sec-' + id); if (!slide || !sec) return 'stopped';
      const token = tok || ++my; clearSpeaking(); PF.narr.stop();
      const p = sec.querySelector('.say[data-cue="' + c.id + '"]');
      sec.classList.add('now'); if (p) p.classList.add('speaking');
      const nBase = sectionCues(slide).filter((x) => x.k != null).length;
      const pts = onlyPoint != null ? [onlyPoint] : (c.k != null ? (focusMap(slide, nBase)[c.k] || []) : []);
      const ptEl = (i) => sec.querySelector('.pt[data-i="' + i + '"]'), first = pts.length ? ptEl(pts[0]) : null;
      pts.forEach((i) => { const e = ptEl(i); if (e) e.classList.add('focus'); sec.querySelectorAll('.mk[data-i="' + i + '"]').forEach((m) => m.classList.add('focus')); });
      const anchor = first || sec.querySelector('.tryit, .dk-gallery, .dk-one');
      if (anchor) showBubble(anchor, c, slide);
      else if (p && !manual) p.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
      setTimeout(() => { if (token === my) pointCursor(first && first.getClientRects().length ? first : null); }, reduced() ? 0 : 500);
      markSeen(id);
      const why = await PF.narr.speak(c.id, c.text);
      if (token !== my) return 'stopped';
      if (!listening) clearSpeaking();
      return why;
    }
    async function listenFrom(id, wholeChapter, fromCue) {
      PF.player?.pause();
      listening = true; const token = ++my; syncBar();
      const g = groups[gi]; let started = !!wholeChapter, cueOn = !fromCue;
      for (const i of g.slides) {
        const s = all[i]; if (!started && s.id !== id) continue; started = true;
        for (const c of sectionCues(s)) {
          if (!cueOn) { if (c.id !== fromCue) continue; cueOn = true; }
          if (!PF.narr.canPlay(c.id)) continue;
          await speak(s.id, c, false, undefined, token); if (token !== my || !listening) return; await wait(reduced() ? 80 : 350);
        }
        if (!wholeChapter && !auto) break;
      }
      if (token === my) { listening = false; clearSpeaking(); syncBar(); }
    }
    const chapterHasClip = () => groups[gi].slides.some((i) => sectionCues(all[i]).some((c) => PF.audio.has(c.id)));
    function listenChapter() {
      if (PF.player?.toggleChapter?.(gi)) return;
      if (listening) ctx.stopVoice();
      else listenFrom(null, true);
    }

    function markSeen(id) { s0.last = id; if (!s0.seen[id]) { s0.seen[id] = true; env.changed && env.changed(); } save(); }

    const chapterButton = h('button', { type: 'button', class: 'btn sm primary', onclick: listenChapter });
    function syncChapterButton() {
      const playing = PF.player?.isPlayingChapter?.(gi);
      const key = (playing ? 'p' : listening ? 's' : 'v') + PF.i18n.lang;
      if (chapterButton._k === key) return;   // re-rendering under the pointer would swallow the click
      chapterButton._k = key;
      chapterButton.replaceChildren(icon(playing ? 'pause' : listening ? 'stop' : 'volume'),
        playing ? PF.player.pauseLabel() : listening ? T('stopListening') : T('listenChapter'));
    }
    function syncBar() {
      const clips = PF.narr.voice && chapterHasClip();
      syncChapterButton();
      bar.replaceChildren(...[
        clips ? chapterButton : null,
        clips ? h('label', { class: 'rd-auto', title: T('autoReadTip') }, h('input', { type: 'checkbox', checked: auto ? true : null, onchange: (e) => { auto = e.target.checked; PF.store.set({ autoRead: auto }); } }), T('autoRead')) : null,
      ].filter(Boolean));
    }

    const minutes = (g) => { const chars = g.slides.reduce((a, i) => { const s = all[i]; return a + [tx(s.id, 'lead'), tx(s.id, 'note'), ...sectionCues(s).map((c) => c.text), ...(tx(s.id, 'points') || []).map((p) => (p.h || '') + (p.t || ''))].filter(Boolean).join('').length; }, 0); const cjk = ['zh-Hant', 'ja', 'ko'].includes(PF.i18n.lang); return Math.max(1, Math.round(chars / (cjk ? 450 : 1100))); };

    function open(n, secId) {
      my++; listening = false; PF.narr.stop(); clearSpeaking(); cleanup.splice(0).forEach((fn) => fn());
      gi = n; const g = groups[gi], banner = g.id ? all[g.slides[0]] : null, secs = g.slides.filter((i) => all[i].layout !== 'chapter');
      const widgets = secs.filter((i) => all[i].widget || all[i].lab).length;
      root.style.setProperty('--ch', g.id ? colorOf(g.n) : 'var(--accent)');
      body.replaceChildren(...[
        h('nav', { class: 'crumbs', 'aria-label': 'breadcrumb' }, h('a', { href: '#/' + PF.i18n.lang + '/home' }, PF.t('common.home')), h('i', null, '›'), h('span', null, groupTitle(g))),
        h('header', { class: 'ch-head' },
          banner ? h('span', { class: 'ch-big', 'aria-hidden': 'true' }, banner.no != null ? String(banner.no) : String(g.n).padStart(2, '0')) : null,
          banner ? h('p', { class: 'ch-no' }, tx(banner.id, 'kicker') || '') : null,
          h('h1', null, groupTitle(g)),
          banner && tx(banner.id, 'lead') ? h('p', { class: 'lead', html: md(tx(banner.id, 'lead')) }) : null,
          h('div', { class: 'meta' }, h('span', null, icon('clock'), PF.t('common.readMin', { n: minutes(g) })), h('span', null, icon('layers'), PF.t('common.sectionsN', { n: secs.length })), widgets ? h('span', null, icon('hand'), PF.t('common.exercisesN', { n: widgets })) : null)),
        bar,
        ...secs.map((i, k) => buildSection(all[i], ctx, k + 1)),
        h('nav', { class: 'rd-pager' },
          gi > 0 ? h('button', { type: 'button', class: 'btn', onclick: () => open(gi - 1) }, '← ' + T('prevChapter') + ': ' + groupTitle(groups[gi - 1])) : h('span'),
          gi < groups.length - 1 ? h('button', { type: 'button', class: 'btn primary', onclick: () => open(gi + 1) }, T('nextChapter') + ': ' + groupTitle(groups[gi + 1]) + ' →') : h('span'))].flat().filter(Boolean));
      if (PF.admin) PF.admin.chapter(body, banner, ctx);
      curId = secId || (secs.length ? all[secs[0]].id : (g.slides[0] != null ? all[g.slides[0]].id : null));
      env.setArg(curId);
      syncBar(); syncAudio(); observe(); env.changed && env.changed();
      const sc = scroller(); if (sc) sc.scrollTop = 0;
      if (secId && secId !== (secs.length ? all[secs[0]].id : null)) setTimeout(() => scrollToSec(secId), 80);
    }
    function scrollToSec(id) { const el = body.querySelector('#sec-' + id); if (el) el.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); }

    /** A section counts as read once it has been in view; with read-aloud on, the section in view is read to the learner. */
    function observe() {
      if (io) io.disconnect();
      if (!('IntersectionObserver' in window)) return;
      io = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        const id = e.target.dataset.id; e.target.classList.add('in'); curId = id; env.current && env.current(id);
        setTimeout(() => { if (!dead && !s0.seen[id]) markSeen(id); }, 1500);
        if (auto && !listening && PF.narr.voice && chapterHasClip()) { clearTimeout(autoTimer); autoTimer = setTimeout(() => { const tour = PF.player?.state().state; if (!dead && auto && !listening && tour !== 'playing') listenFrom(id, false); }, 900); }
      }), { root: scroller(), threshold: 0.3 });
      body.querySelectorAll('.sec').forEach((s) => io.observe(s));
    }

    const onNarr = () => { if (dead) return; hear.style.display = PF.narr.blocked && PF.narr.voice ? '' : 'none'; syncAudio(); syncBar(); };
    const onTour = () => {
      if (PF.player?.state().state === 'playing') {
        clearTimeout(autoTimer);
        if (listening || PF.narr.current) ctx.stopVoice();
      }
      syncChapterButton();
    };
    PF.narr.onchange(onNarr);
    document.addEventListener('pf:tour-state', onTour);

    open(gi, startId && all.find((s) => s.id === startId && s.layout !== 'chapter') ? startId : null);
    return { el: root, destroy() { document.removeEventListener('pf:tour-state', onTour); dead = true; my++; PF.narr.stop(); cleanup.splice(0).forEach((fn) => fn()); document.removeEventListener('click', onDoc); document.removeEventListener('keydown', onKey); if (io) io.disconnect(); clearTimeout(autoTimer); }, current: () => curId, go: (n) => open(n), group: () => gi, state: () => ({ gi, auto, listening }), listenChapter };
  }

  /** Build one section without starting the reader (used by the ?qa self-test). */
  function render(id) {
    const s = byId(id); const noop = () => {};
    const ctx = { qa: true, cleanup: [], stopVoice: noop, listen: noop, speakCue: noop, explain: noop, syncAudio: noop, refreshSection: noop, rebuildSection: noop, reopen: noop, hideBubble: noop, stepSay: noop };
    const el = buildSection(s, ctx, 1); el.classList.add('in'); ctx.cleanup.forEach((fn) => fn()); return el;
  }
  PF.deck = { mount, render, byId, focusMap, chapters, chapterOf, groupTitle, sectionCues, hiddenCues, cuesFor, searchIndex, layoutOf };
})();
