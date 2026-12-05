/* Guidebook reader: a chapter is one long, readable page (like an encyclopedia entry), never a slide player.
 * Route: #/{lang}/deck/{sectionId}
 *
 * A chapter page has a title block, then its sections. A section has two columns: the content (pictures or video, a hands-on
 * widget, key points shown in full, a "Remember" note, sources) and a narration block beside it (annotation style) with the
 * narration text of the section. The narration is always visible, with or without voice. Readers can add, edit and hide
 * narration cues (kept in this browser) and download the subtitles; the author edits the site's own text in admin.html.
 * Voice is optional: listen buttons and the voice switch appear only when the current language has voice clips (core/narr.js).
 * While a cue is spoken, the cards it talks about are highlighted.
 *
 * Structure (language-neutral): PF.DECK from deck/slides.json - { id, layout, no?, points?, cues?, widget?, media?, rows?, links? }
 * Text: deck.<id>.{kicker, title, lead, note, points:[{h,t}], cues:[…], extra:[{id,t}], w:{…}} in assets/locales/<lang>/deck.js */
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

  /** The cues of one section in reading order. Layers: the built text, the author's overrides (PF.OVERRIDES.cues, written by
   *  admin.html) and, unless siteOnly, the reader's own edits, hidden cues and added notes (this browser only). */
  function sectionCues(slide, lang, siteOnly) {
    lang = lang || PF.i18n.lang; if (PF.admin) siteOnly = true;   // the author's editor shows the site's own text, never one reader's edits
    const rd = (id, t) => (!siteOnly && PF.io ? PF.io.text(lang, id, t) : t);
    const ov = PF.OVERRIDES && PF.OVERRIDES.cues && PF.OVERRIDES.cues[lang] && PF.OVERRIDES.cues[lang][slide.id];
    let list;
    if (Array.isArray(ov)) list = ov.map((c) => { const m = /-c(\d+)$/.exec(c.id); return { id: c.id, orig: c.t, text: rd(c.id, c.t), k: m ? +m[1] - 1 : null, extra: !m }; });
    else {
      const base = (tx(slide.id, 'cues', lang) || []).map((t, i) => ({ id: slide.id + '-c' + (i + 1), orig: t, text: rd(slide.id + '-c' + (i + 1), t), k: i }));
      const extra = (tx(slide.id, 'extra', lang) || []).map((e) => ({ id: e.id, orig: e.t, text: rd(e.id, e.t), extra: true }));
      list = [...base, ...extra];
    }
    if (!siteOnly && PF.io) list = list.filter((c) => !PF.io.hidden(lang, c.id));
    const seen = new Set([...list.map((e) => e.id), ...(tx(slide.id, 'extra', 'en') || []).map((e) => e.id)]);
    const mine = !siteOnly && PF.io ? PF.io.adds.forSlide(slide.id).filter((a) => !seen.has(a.id)).map((a) => ({ id: a.id, text: a.text, mine: true, lang: a.lang })) : [];
    return [...list, ...mine];
  }
  /** Cues the reader hid in this section (so the page can offer to bring them back). */
  function hiddenCues(slide, lang) {
    lang = lang || PF.i18n.lang;
    const shown = new Set(sectionCues(slide, lang).map((c) => c.id));
    return sectionCues(slide, lang, true).filter((c) => !shown.has(c.id));
  }
  /** Every cue of the site for one language (used by Settings, exports and the dubbing files). */
  function cuesFor(lang, siteOnly) {
    const out = [];
    chapters().forEach((g) => g.slides.forEach((i) => {
      const s = D()[i];
      sectionCues(s, lang, siteOnly).filter((c) => !c.mine || c.lang === lang).forEach((c) => out.push({ id: c.id, group: groupTitle(g) || '', title: tx(s.id, 'title', lang) || s.id, text: c.text, kind: 'deck', slide: s.id }));
    }));
    return out;
  }

  /** Text search over chapter and section titles, leads, key points and explanations in the current language. */
  function searchIndex() {
    const out = [];
    chapters().forEach((g) => g.slides.forEach((i) => {
      const s = D()[i], pts = (tx(s.id, 'points') || []).map((p) => (p.h || '') + ' ' + (p.t || '')).join(' ');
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
      if (f.loop) { v.muted = true; v.autoplay = true; v.addEventListener('loadeddata', () => { v.play().catch(() => {}); }); }
      if (!f.loop) v.addEventListener('play', () => ctx.stopVoice());
      return h('figure', { class: 'dk-media video' }, v);
    }
    return h('figure', { class: 'dk-media' }, h('img', { src: f.file, alt: f.alt || '', loading: 'lazy' }));
  }

  function pointEl(p, t, i, ctx) {
    const lead = p.stat ? h('div', { class: 'pt-stat' }, p.stat) : p.icon ? h('div', { class: 'pt-ico', 'aria-hidden': 'true' }, p.icon) : h('div', { class: 'pt-no' }, String(i + 1));
    const el = h('div', { class: 'pt', 'data-i': String(i) }, lead,
      h('div', { class: 'pt-body' }, t && t.h ? h('h4', { html: md(t.h) }) : null, t && t.t ? h('p', { html: md(t.t) }) : null));
    el.addEventListener('click', () => ctx.explain(el, i));      // with a voice clip: hear what the narration says about this card
    return el;
  }

  const iconBtn = (name, label, fn, cls) => h('button', { type: 'button', class: ['tool-btn', cls], title: label, 'aria-label': label, onclick: fn }, icon(name));

  /** One narration cue (a paragraph beside the content). Edit and delete work on every cue and only change this browser;
   *  listening appears only when a voice clip exists. */
  function paragraph(slide, c, ctx) {
    if (PF.admin) return PF.admin.paragraph(slide, c, ctx);
    const lang = PF.i18n.lang, edited = !c.mine && PF.io && PF.io.isEdited(lang, c.id);
    const p = h('p', { class: ['say', c.mine ? 'added' : '', edited ? 'edited' : ''], 'data-cue': c.id, lang: c.lang || null });
    p.append(h('span', { class: 'say-text', html: md(c.text) }));
    if (c.mine) p.append(h('span', { class: 'tag added-tag' }, T('yourNote')));
    else if (edited) p.append(h('span', { class: 'tag added-tag' }, T('edited')));
    const tools = h('span', { class: 'say-tools' });
    tools.append(iconBtn('volume', T('listenSection'), () => ctx.speakCue(slide.id, c), 'say-play'), iconBtn('edit', T('edit'), () => ctx.editNote(slide, c, p)));
    if (edited) tools.append(iconBtn('x', T('revertCue'), () => { PF.io.unsetText(lang, c.id); ctx.refreshSection(slide); }));
    tools.append(iconBtn('trash', T('remove'), () => { if (c.mine) PF.io.adds.remove(c.id); else PF.io.hide(lang, c.id); ctx.refreshSection(slide); }), iconBtn('download', T('exportCue'), () => ctx.exportCues([c.id], c.id)));
    p.append(tools);
    return p;
  }

  /** One section = one source slide, written as part of an article. */
  function buildSection(slide, ctx, no) {
    const id = slide.id, L = slide.layout;
    const title = tx(id, 'title') || '', lead = tx(id, 'lead'), note = tx(id, 'note'), pts = tx(id, 'points') || [];
    const sec = h('section', { class: ['sec', 'k-' + L], id: 'sec-' + id, 'data-id': id });
    const head = h('header', { class: 'sec-head' },
      L === 'cover' ? h('p', { class: 'kicker' }, tx(id, 'kicker') || '') : null,
      h('div', { class: 'sec-title' }, no ? h('span', { class: 'sec-no' }, String(no)) : null, h('h2', null, title)),
      lead ? h('p', { class: 'lead', html: md(lead) }) : null);
    const main = h('div', { class: 'sec-main' });
    const side = h('aside', { class: 'narr-side', 'aria-label': T('narration') });
    const sideHead = h('div', { class: 'narr-h' }), prose = h('div', { class: 'prose' }), back = h('div', { class: 'narr-back' });
    side.append(sideHead, prose, back);
    sec.append(head, h('div', { class: 'sec-grid' }, main, side));
    const fill = () => {
      const cues = sectionCues(slide), hid = hiddenCues(slide);
      prose.replaceChildren(...(cues.length ? cues.map((c) => paragraph(slide, c, ctx)) : [h('p', { class: 'narr-empty' }, T('narrationEmpty'))]));  // (never pass null to replaceChildren: it becomes the text "null")
      sideHead.replaceChildren(h('b', null, icon('cc'), T('narration')), h('span', { class: 'sec-tools' },
        iconBtn('volume', T('listenSection'), () => ctx.listen(id), 'sec-play'),
        iconBtn('download', T('exportPage'), () => ctx.exportCues(cues.filter((c) => !c.mine || c.lang === PF.i18n.lang).map((c) => c.id), id)),
        iconBtn('plus', T('addNote'), () => ctx.addNote(slide, prose, fill), 'sec-add')));
      back.replaceChildren(...(hid.length ? [h('button', { type: 'button', class: 'btn sm ghost', onclick: () => { hid.forEach((c) => PF.io.unhide(PF.i18n.lang, c.id)); fill(); } }, T('restoreHidden', { n: hid.length }))] : []));
      ctx.syncAudio(sec);
      if (PF.admin) PF.admin.afterFill(sec, slide, ctx, { sideHead, prose, back, fill });
    };
    sec._fill = fill; fill();
    if (slide.media && slide.media.length) main.append(h('div', { class: slide.media.length > 1 ? 'dk-gallery' : 'dk-one' }, slide.media.map((m, i) => h('div', { class: 'gal' }, mediaEl(m, ctx), (tx(id, 'captions') || [])[i] ? h('figcaption', null, tx(id, 'captions')[i]) : null))));
    if (L === 'widget' || L === 'table') {
      const wk = L === 'table' ? 'table' : slide.widget.kind, make = PF.deckWidgets && PF.deckWidgets[wk];
      const cfg = L === 'table' ? { ...(slide.widget || {}), rows: slide.rows, cols: slide.cols } : slide.widget;
      const wt = tx(id, 'w') || (cfg.ref && (PF.i18n.get('deck.wg.' + cfg.ref) || PF.i18n.get('deck.ui.wg.' + cfg.ref))) || null;
      main.append(h('div', { class: 'tryit' }, h('div', { class: 'tryit-h' }, h('span', { class: 'pill' }, icon('hand'), T('interactive')), h('span', { class: 'tryit-t' }, T('tryIt'))),
        make ? make(cfg, { w: wt || {}, id, lang: PF.i18n.lang, T, saved: st().widgets[id], done: (v) => { st().widgets[id] = v === undefined ? true : v; save(); } }) : h('p', null, '⟦widget ' + wk + '⟧'), wt || L === 'table' ? null : h('p', { class: 'wg-note' }, '⟦widget text ' + (cfg.ref || id) + '⟧')));
    }
    if (pts.length && L !== 'cover') {
      const layout = L === 'flow' ? 'flow' : L === 'stats' ? 'stats' : 'grid';
      main.append(h('div', { class: 'keypts' }, h('div', { class: 'keypts-h' }, icon('key'), T('keyPoints')),
        h('div', { class: 'pts ' + layout }, (slide.points || []).map((p, i) => pointEl(p, pts[i], i, ctx)))));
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

    const cursor = h('div', { class: 'dk-cursor', 'aria-hidden': 'true' });
    const bar = h('div', { class: 'rd-bar' });
    const body = h('div', { class: 'rd-body' });
    const hear = h('button', { type: 'button', class: 'dk-hear', style: 'display:none', onclick: () => { PF.narr.unlocked = true; PF.narr.blocked = false; hear.style.display = 'none'; } }, icon('volume'), T('tapToHear'));
    const root = h('article', { class: 'page rd' }, body, cursor, hear);
    const scroller = () => document.getElementById('main');
    const ctx = {
      stopVoice() { my++; listening = false; PF.narr.stop(); clearSpeaking(); syncBar(); },
      listen(id) { listenFrom(id, false); },
      speakCue(id, c) { my++; listening = false; speak(id, c, true); syncBar(); },
      explain(el, i) { const sec = el.closest('.sec'); const slide = byId(sec.dataset.id); const cs = sectionCues(slide).filter((c) => c.k != null); const k = focusMap(slide, cs.length).findIndex((m) => m.includes(i)); if (k > -1 && cs[k] && PF.narr.canPlay(cs[k].id)) { my++; listening = false; speak(slide.id, cs[k], true, i); } },
      syncAudio, rebuildSection(slide) { const old = body.querySelector('#sec-' + slide.id); if (!old) return; const no = +((old.querySelector('.sec-no') || {}).textContent || 0), n = buildSection(slide, ctx, no); n.classList.add('in'); old.replaceWith(n); if (io) io.observe(n); },
      reopen() { const sc = scroller(), y = sc ? sc.scrollTop : 0; open(gi); if (sc) sc.scrollTop = y; },
      refreshSection(slide) { const sec = body.querySelector('#sec-' + slide.id); if (sec && sec._fill) sec._fill(); },
      exportCues(ids, name) {
        const lang = PF.i18n.lang, set = new Set(ids), cues = PF.io.cues(lang).filter((c) => set.has(c.id));
        if (!cues.length) { PF.io.toast(T('nothingSelected')); return; }
        const fmt = PF.io.format(); PF.io.download(lang + '-' + name + '.' + PF.io.FORMATS[fmt].ext, PF.io.subtitles(cues, fmt, lang), PF.io.FORMATS[fmt].mime); PF.io.toast(T('savedFile', { n: cues.length }));
      },
      addNote(slide, prose, refill) {
        if (prose.querySelector('.note-form')) return;
        const area = h('textarea', { rows: '3', maxlength: '600', placeholder: T('notePlaceholder'), 'aria-label': T('addNote') });
        const lab = (PF.LANGS.find((l) => l.code === PF.i18n.lang) || {}).label || PF.i18n.lang;
        const form = h('div', { class: 'note-form' }, area, h('p', { class: 'note-hint' }, T('noteHint', { lang: lab })),
          h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn sm primary', onclick: () => { if (!area.value.trim()) return; const built = (tx(slide.id, 'extra', 'en') || []).map((e) => e.id); PF.io.adds.add(slide.id, PF.i18n.lang, area.value, built); refill(); } }, T('save')), h('button', { type: 'button', class: 'btn sm', onclick: () => form.remove() }, T('cancel'))));
        prose.append(form); area.focus();
      },
      editNote(slide, c, p) {
        const area = h('textarea', { rows: '4', maxlength: '900', 'aria-label': T('edit') }, PF.io.plain ? c.text : c.text);
        const done = () => { const v = area.value.trim(); if (!v) return; if (c.mine) PF.io.adds.edit(c.id, v); else if (v === String(c.orig).trim()) PF.io.unsetText(PF.i18n.lang, c.id); else PF.io.setText(PF.i18n.lang, { [c.id]: v }); ctx.refreshSection(slide); };
        const form = h('div', { class: 'note-form' }, area, h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn sm primary', onclick: done }, T('save')), h('button', { type: 'button', class: 'btn sm', onclick: () => ctx.refreshSection(slide) }, T('cancel'))));
        p.replaceWith(form); area.focus();
      },
    };

    /** Show listen buttons only for paragraphs that have a voice clip (and only while voice is on). */
    function syncAudio(scope) {
      const on = PF.narr.voice;
      (scope || root).querySelectorAll('.say').forEach((p) => p.classList.toggle('has-clip', on && PF.audio.has(p.dataset.cue)));
      (scope || root).querySelectorAll('.sec').forEach((s) => s.classList.toggle('has-clip', !!s.querySelector('.say.has-clip')));
      if (scope && scope.classList.contains('sec')) scope.classList.toggle('has-clip', !!scope.querySelector('.say.has-clip'));
    }

    function clearSpeaking() { root.querySelectorAll('.say.speaking, .pt.focus, .sec.now').forEach((e) => e.classList.remove('speaking', 'focus', 'now')); cursor.classList.remove('on'); }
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
      const els = [...sec.querySelectorAll('.pt')];
      pts.forEach((i) => { if (els[i]) els[i].classList.add('focus'); });
      if (p && !manual) p.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
      setTimeout(() => { if (token === my) pointCursor(els[pts[0]]); }, reduced() ? 0 : 500);
      markSeen(id);
      const why = await PF.narr.speak(c.id, c.text);
      if (token !== my) return 'stopped';
      if (!listening) clearSpeaking();
      return why;
    }
    async function listenFrom(id, wholeChapter) {
      listening = true; const token = ++my; syncBar();
      const g = groups[gi]; let started = !!wholeChapter;
      for (const i of g.slides) {
        const s = all[i]; if (!started && s.id !== id) continue; started = true;
        for (const c of sectionCues(s)) {
          if (!PF.narr.canPlay(c.id)) continue;
          await speak(s.id, c, false, undefined, token); if (token !== my || !listening) return; await wait(reduced() ? 80 : 350);
        }
        if (!wholeChapter && !auto) break;
      }
      if (token === my) { listening = false; clearSpeaking(); syncBar(); }
    }
    const chapterHasClip = () => groups[gi].slides.some((i) => sectionCues(all[i]).some((c) => PF.audio.has(c.id)));
    function listenChapter() { if (listening) { ctx.stopVoice(); return; } listenFrom(null, true); }

    function markSeen(id) { s0.last = id; if (!s0.seen[id]) { s0.seen[id] = true; env.changed && env.changed(); } save(); }

    function syncBar() {
      const clips = PF.narr.voice && chapterHasClip();
      bar.replaceChildren(...[
        clips ? h('button', { type: 'button', class: 'btn sm primary', onclick: listenChapter }, icon(listening ? 'stop' : 'volume'), listening ? T('stopListening') : T('listenChapter')) : null,
        clips ? h('label', { class: 'rd-auto', title: T('autoReadTip') }, h('input', { type: 'checkbox', checked: auto ? true : null, onchange: (e) => { auto = e.target.checked; PF.store.set({ autoRead: auto }); } }), T('autoRead')) : null,
        h('span', { class: 'grow' }),
        h('select', { class: 'fmt-pick', 'aria-label': T('subFormat'), title: T('subFormat'), onchange: (e) => { PF.io.setFormat(e.target.value); } }, Object.keys(PF.io.FORMATS).map((f) => h('option', { value: f, selected: PF.io.format() === f ? true : null }, f.toUpperCase()))),
        h('button', { type: 'button', class: 'btn sm ghost', title: T('exportChapterTip'), onclick: () => ctx.exportCues(groups[gi].slides.flatMap((i) => sectionCues(all[i]).filter((c) => !c.mine || c.lang === PF.i18n.lang).map((c) => c.id)), 'chapter-' + (groups[gi].id || 'intro')) }, icon('download'), T('exportChapter'))].filter(Boolean));
    }

    const minutes = (g) => { const chars = g.slides.reduce((a, i) => { const s = all[i]; return a + [tx(s.id, 'lead'), tx(s.id, 'note'), ...sectionCues(s).map((c) => c.text), ...(tx(s.id, 'points') || []).map((p) => (p.h || '') + (p.t || ''))].filter(Boolean).join('').length; }, 0); const cjk = ['zh-Hant', 'zh-Hans', 'ja', 'ko'].includes(PF.i18n.lang); return Math.max(1, Math.round(chars / (cjk ? 450 : 1100))); };

    function open(n, secId) {
      my++; listening = false; PF.narr.stop(); clearSpeaking();
      gi = n; const g = groups[gi], banner = g.id ? all[g.slides[0]] : null, secs = g.slides.filter((i) => all[i].layout !== 'chapter');
      const widgets = secs.filter((i) => all[i].layout === 'widget').length;
      body.replaceChildren(...[
        h('nav', { class: 'crumbs', 'aria-label': 'breadcrumb' }, h('a', { href: '#/' + PF.i18n.lang + '/home' }, PF.t('common.home')), h('i', null, '›'), h('span', null, groupTitle(g))),
        h('header', { class: 'ch-head' },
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
        if (auto && !listening && PF.narr.voice && chapterHasClip()) { clearTimeout(autoTimer); autoTimer = setTimeout(() => { if (!dead && auto && !listening) listenFrom(id, false); }, 900); }
      }), { root: scroller(), threshold: 0.3 });
      body.querySelectorAll('.sec').forEach((s) => io.observe(s));
    }

    const onNarr = () => { if (dead) return; hear.style.display = PF.narr.blocked && PF.narr.voice ? '' : 'none'; syncAudio(); syncBar(); };
    PF.narr.onchange(onNarr);
    open(gi, startId && all.find((s) => s.id === startId && s.layout !== 'chapter') ? startId : null);
    return { el: root, destroy() { dead = true; my++; PF.narr.stop(); if (io) io.disconnect(); clearTimeout(autoTimer); }, current: () => curId, go: (n) => open(n), group: () => gi, state: () => ({ gi, auto, listening }), listenChapter };
  }

  /** Build one section without starting the reader (used by the ?qa self-test). */
  function render(id) {
    const s = byId(id); const noop = () => {};
    const ctx = { stopVoice: noop, listen: noop, speakCue: noop, explain: noop, syncAudio: noop, refreshSection: noop, rebuildSection: noop, reopen: noop, exportCues: noop, addNote: noop, editNote: noop };
    const el = buildSection(s, ctx, 1); el.classList.add('in'); return el;
  }
  PF.deck = { mount, render, byId, focusMap, chapters, chapterOf, groupTitle, sectionCues, hiddenCues, cuesFor, searchIndex };
})();
