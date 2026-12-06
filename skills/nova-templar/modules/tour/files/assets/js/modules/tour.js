/* Guided narrated tour (optional nova-templar module "tour", guidebook sites only).
 * A floating dock plays the narration of the chapter on screen and then the following ones: voice from clips (PF.audio) when they
 * exist, otherwise the browser's own speech synthesis, otherwise a silent timed read-along. The caption turns from grey to dark
 * as the voice advances, the card being talked about is outlined, and the tour waits (and says so) at every interactive section.
 * The progress track has one segment per chapter; click or drag it to jump. A click in the left menu moves the tour there. */
(function () {
  'use strict';
  const PF = window.PF;
  if (!PF || !PF.deck || PF.admin || /admin\.html/i.test(location.pathname)) return;

  const TXT = {
    en: { tour: 'Guided tour', play: 'Play', pause: 'Pause', replay: 'Play again', prev: 'Previous section', next: 'Next section', mute: 'Mute', unmute: 'Unmute', vol: 'Volume', speed: 'Speed', voice: 'Voice', min: 'Minimize', open: 'Open guided tour', ch: 'Chapter {n}: {t}', sec: 'Section {a} of {b}', yourW: 'Your turn. Try the highlighted interactive area on the page. I will wait here, and continue by myself when you finish. You can also press Continue.', yourL: 'Your turn. Follow the guide in the practice screen, one step at a time. I will wait until you finish. You can also press Continue.', still: 'I am still here. Take your time, and press Continue when you want to move on.', wait: 'Waiting for you to try it', cont: 'Continue', skip: 'Skip', look: 'Look here', quiet: 'No voice in this browser: following with captions only.', ready: 'Press play to start the narrated tour.', end: 'End of the tour. Thanks for following along.', done: 'Already done earlier, moving on.' },
    'zh-Hant': { tour: '導覽播放', play: '播放', pause: '暫停', replay: '重新播放', prev: '上一節', next: '下一節', mute: '靜音', unmute: '取消靜音', vol: '音量', speed: '語速', voice: '語音', min: '收合', open: '開啟導覽播放', ch: '第 {n} 章：{t}', sec: '第 {a} / {b} 節', yourW: '換你操作。請試試頁面上標示的互動區，我會在這裡等你，完成後自動繼續，也可以按「繼續」。', yourL: '換你操作。請照著練習畫面裡的引導，一步一步完成。我會等你做完，也可以按「繼續」。', still: '我還在這裡，不用急。準備好要往下時，請按「繼續」。', wait: '等你操作中', cont: '繼續', skip: '略過', look: '看這裡', quiet: '此瀏覽器沒有語音，改以字幕帶讀。', ready: '按下播放，開始語音導覽。', end: '導覽結束，感謝你一路跟著看。', done: '這一段你之前已完成，直接往下。' },
    ja: { tour: 'ガイドツアー', play: '再生', pause: '一時停止', replay: 'もう一度再生', prev: '前のセクション', next: '次のセクション', mute: 'ミュート', unmute: 'ミュート解除', vol: '音量', speed: '速度', voice: '音声', min: '小さくする', open: 'ガイドツアーを開く', ch: '第{n}章：{t}', sec: 'セクション {a} / {b}', yourW: 'あなたの番です。画面で強調されている操作エリアを試してください。ここで待っていて、終わると自動で続きます。「続ける」を押してもかまいません。', yourL: 'あなたの番です。練習画面のガイドに沿って、一歩ずつ進めてください。終わるまで待ちます。「続ける」を押してもかまいません。', still: 'まだここにいます。急ぐ必要はありません。進みたいときは「続ける」を押してください。', wait: '操作を待っています', cont: '続ける', skip: 'スキップ', look: 'ここを見て', quiet: 'このブラウザでは音声が使えません。字幕だけで進みます。', ready: '再生を押すと音声ガイドが始まります。', end: 'ツアーは以上です。ご視聴ありがとうございました。', done: 'ここは以前に完了しているので、先へ進みます。' },
    ko: { tour: '가이드 투어', play: '재생', pause: '일시정지', replay: '다시 재생', prev: '이전 섹션', next: '다음 섹션', mute: '음소거', unmute: '음소거 해제', vol: '볼륨', speed: '속도', voice: '음성', min: '접기', open: '가이드 투어 열기', ch: '{n}장: {t}', sec: '섹션 {a} / {b}', yourW: '이제 직접 해 볼 차례입니다. 화면에 강조된 상호작용 영역을 사용해 보세요. 여기서 기다리다가 끝나면 자동으로 이어집니다. "계속"을 눌러도 됩니다.', yourL: '이제 직접 해 볼 차례입니다. 연습 화면의 안내를 따라 한 단계씩 진행하세요. 끝날 때까지 기다립니다. "계속"을 눌러도 됩니다.', still: '아직 여기 있습니다. 천천히 하세요. 넘어가려면 "계속"을 누르세요.', wait: '직접 해 보기를 기다리는 중', cont: '계속', skip: '건너뛰기', look: '여기를 보세요', quiet: '이 브라우저에는 음성이 없어 자막으로만 진행합니다.', ready: '재생을 누르면 음성 가이드가 시작됩니다.', end: '투어가 끝났습니다. 끝까지 함께해 주셔서 감사합니다.', done: '이 부분은 이미 완료해서 바로 넘어갑니다.' },
    de: { tour: 'Geführte Tour', play: 'Abspielen', pause: 'Pause', replay: 'Nochmal abspielen', prev: 'Vorheriger Abschnitt', next: 'Nächster Abschnitt', mute: 'Stumm', unmute: 'Ton an', vol: 'Lautstärke', speed: 'Tempo', voice: 'Stimme', min: 'Einklappen', open: 'Geführte Tour öffnen', ch: 'Kapitel {n}: {t}', sec: 'Abschnitt {a} von {b}', yourW: 'Jetzt sind Sie dran. Probieren Sie den markierten interaktiven Bereich aus. Ich warte hier und mache von selbst weiter, sobald Sie fertig sind. Sie können auch auf Weiter klicken.', yourL: 'Jetzt sind Sie dran. Folgen Sie der Anleitung im Übungsbildschirm Schritt für Schritt. Ich warte, bis Sie fertig sind. Sie können auch auf Weiter klicken.', still: 'Ich bin noch da. Lassen Sie sich Zeit und klicken Sie auf Weiter, wenn es weitergehen soll.', wait: 'Warte auf Ihre Eingabe', cont: 'Weiter', skip: 'Überspringen', look: 'Hier schauen', quiet: 'Dieser Browser hat keine Stimme: nur Untertitel.', ready: 'Drücken Sie Abspielen, um die Tour zu starten.', end: 'Ende der Tour. Danke fürs Mitverfolgen.', done: 'Das haben Sie schon erledigt, weiter geht es.' },
    fr: { tour: 'Visite guidée', play: 'Lire', pause: 'Pause', replay: 'Relire', prev: 'Section précédente', next: 'Section suivante', mute: 'Couper le son', unmute: 'Rétablir le son', vol: 'Volume', speed: 'Vitesse', voice: 'Voix', min: 'Réduire', open: 'Ouvrir la visite guidée', ch: 'Chapitre {n} : {t}', sec: 'Section {a} sur {b}', yourW: 'À vous de jouer. Essayez la zone interactive mise en évidence. J’attends ici et je continue seul dès que vous avez fini. Vous pouvez aussi cliquer sur Continuer.', yourL: 'À vous de jouer. Suivez le guide de l’écran d’exercice, étape par étape. J’attends que vous ayez fini. Vous pouvez aussi cliquer sur Continuer.', still: 'Je suis toujours là. Prenez votre temps et cliquez sur Continuer quand vous voulez avancer.', wait: 'En attente de votre essai', cont: 'Continuer', skip: 'Passer', look: 'Regardez ici', quiet: 'Pas de voix dans ce navigateur : sous-titres seulement.', ready: 'Appuyez sur Lire pour démarrer la visite.', end: 'Fin de la visite. Merci de nous avoir suivis.', done: 'Déjà fait auparavant, on continue.' },
    es: { tour: 'Visita guiada', play: 'Reproducir', pause: 'Pausa', replay: 'Reproducir de nuevo', prev: 'Sección anterior', next: 'Sección siguiente', mute: 'Silenciar', unmute: 'Activar sonido', vol: 'Volumen', speed: 'Velocidad', voice: 'Voz', min: 'Minimizar', open: 'Abrir visita guiada', ch: 'Capítulo {n}: {t}', sec: 'Sección {a} de {b}', yourW: 'Te toca. Prueba la zona interactiva resaltada. Espero aquí y sigo solo cuando termines. También puedes pulsar Continuar.', yourL: 'Te toca. Sigue la guía de la pantalla de práctica paso a paso. Espero hasta que termines. También puedes pulsar Continuar.', still: 'Sigo aquí. Tómate tu tiempo y pulsa Continuar cuando quieras avanzar.', wait: 'Esperando tu prueba', cont: 'Continuar', skip: 'Omitir', look: 'Mira aquí', quiet: 'Este navegador no tiene voz: solo subtítulos.', ready: 'Pulsa Reproducir para empezar la visita.', end: 'Fin de la visita. Gracias por acompañarnos.', done: 'Esto ya lo hiciste antes, seguimos.' },
  };
  const LC = { en: 'en-US', 'zh-Hant': 'zh-TW', ja: 'ja-JP', ko: 'ko-KR', de: 'de-DE', fr: 'fr-FR', es: 'es-ES' };
  const CJK = /^(zh|ja|ko)/;
  const lang = () => PF.i18n.lang || 'en';
  const L = (k, v) => { let s = (TXT[lang()] || TXT.en)[k] || TXT.en[k] || k; if (v) Object.keys(v).forEach((x) => { s = s.replace('{' + x + '}', v[x]); }); return s; };
  const plain = (s) => String(s || '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const videoNotices = {
    en: ['Press Play on the video to continue.', 'This video could not be played.'],
    'zh-Hant': ['請按影片上的播放鍵繼續。', '這部影片無法播放。'],
    ja: ['動画の再生ボタンを押すと続けられます。', 'この動画は再生できませんでした。'],
    ko: ['동영상의 재생 버튼을 눌러 계속하세요.', '이 동영상을 재생할 수 없습니다.'],
    de: ['Drücken Sie am Video auf „Abspielen“, um fortzufahren.', 'Dieses Video konnte nicht abgespielt werden.'],
  };
  const SVG = {
    play: '<path class="f" d="M8 5v14l11-7z"/>', pause: '<path class="f" d="M7 5h4v14H7zM13 5h4v14h-4z"/>', prev: '<path class="f" d="M6 6h2v12H6zM9.5 12 18 6v12z"/>', next: '<path class="f" d="M16 6h2v12h-2zM14.5 12 6 18V6z"/>',
    vol: '<path class="f" d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>', mute: '<path class="f" d="M4 9v6h4l5 4V5L8 9z"/><path d="m16 9 5 6M21 9l-5 6"/>', down: '<path d="m6 9 6 6 6-6"/>', up: '<path d="m6 15 6-6 6 6"/>', replay: '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4"/>',
  };
  const svg = (n) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + SVG[n] + '</svg>';
  const E = (tag, attrs, ...kids) => { const e = document.createElement(tag); Object.keys(attrs || {}).forEach((k) => { if (k === 'html') e.innerHTML = attrs[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]); else if (attrs[k] != null) e.setAttribute(k, attrs[k]); }); kids.flat().forEach((c) => { if (c != null) e.append(c); }); return e; };

  // ------------------------------------------------------------------ preferences (own key; never touches PF.store)
  const PKEY = 'pl-prefs:' + ((PF.SITE && PF.SITE.id) || 'site');
  let prefs = { vol: 0.9, muted: false, rate: 1, pack: '' };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(PKEY) || '{}')); } catch (e) { /* default */ }
  const savePrefs = () => { try { localStorage.setItem(PKEY, JSON.stringify(prefs)); } catch (e) { /* private mode */ } };

  // ------------------------------------------------------------------ timeline (rebuilt per language)
  let items = [], total = 0, tlLang = '';
  const cps = () => (CJK.test(lang()) ? 5 : 14);
  const lcPack = () => pack();
  function build() {
    tlLang = lang(); items = [];
    const D = PF.DECK || [], groups = PF.deck.chapters();
    groups.forEach((g) => {
      let first = true;
      g.slides.forEach((i) => {
        const s = D[i]; if (s.layout === 'chapter') return;
        const cues = PF.deck.sectionCues(s).map((c) => ({ type: 'cue', id: c.id, k: c.k, extra: !!c.extra, text: plain(c.text) })).filter((c) => c.text);
        const it = { gi: items.length ? items[items.length - 1].gi : 0, g, sid: s.id, slide: s, title: PF.i18n.get('deck.' + s.id + '.title') || s.id, chTitle: PF.deck.groupTitle(g), chNo: g.n, steps: [] };
        it.gi = groups.indexOf(g);
        if (first && g.id) it.steps.push({ type: 'announce', id: 'tour-ch-' + g.id, text: (L('ch', { n: g.n, t: it.chTitle }) + ' ' + plain(String(PF.i18n.get('deck.' + g.id + '.lead') || '').replace(/^⟦.*⟧$/, ''))).trim() });
        first = false;
        const videos = (s.media || []).map((m) => typeof m === 'string' ? { file: m } : m)
          .filter((m) => m.kind === 'video' || (!m.kind && /\.(mp4|webm|mov|m4v)$/i.test(m.file)));
        for (const video of videos.filter((v) => !v.afterCue)) it.steps.push({ type: 'video', file: video.file });
        for (const cue of cues) {
          it.steps.push(cue);
          for (const video of videos.filter((v) => v.afterCue === cue.id)) it.steps.push({ type: 'video', file: video.file });
        }
        for (const video of videos.filter((v) => v.afterCue && !cues.some((c) => c.id === v.afterCue))) it.steps.push({ type: 'video', file: video.file });

        if (s.lab || ((s.widget || Array.isArray(s.rows)) && cues.length)) it.steps.push({ type: 'interact', id: s.lab ? 'tour-try-lab' : 'tour-try-widget', lab: s.lab || null, text: s.lab ? L('yourL') : L('yourW') });
        if (!it.steps.length) it.steps.push({ type: 'blank', text: '' });
        it.steps.forEach((st) => { st.dur = st.type === 'video' ? 30 : st.type === 'interact' ? st.text.length / cps() + 18 : st.type === 'blank' ? 0.8 : Math.max(st.type === 'announce' ? 1.2 : 2, st.text.length / cps()); });
        it.dur = it.steps.reduce((a, b) => a + b.dur, 0);
        items.push(it);
      });
    });
    let t = 0; items.forEach((it) => { it.t0 = t; let u = t; it.steps.forEach((st) => { st.t0 = u; u += st.dur; }); t += it.dur; });
    total = t || 1;
  }
  // ------------------------------------------------------------------ state
  let pos = { i: 0, s: 0 }, state = 'idle' /* idle | playing | paused | ended */, runTok = 0, offset = 0, prog = 0, waiting = false, selfHash = null, scrub = null;
  let curEngine = null, playbackStatus = '';
  const stepOf = (p) => (items[(p || pos).i] || { steps: [] }).steps[(p || pos).s];

  // ------------------------------------------------------------------ dock
  const dock = E('div', { class: 'pl-dock', role: 'region', 'aria-label': 'Guided tour' });
  const cap = E('p', { class: 'pl-cap', 'aria-live': 'off', hidden: '' });
  const waitBox = E('div', { class: 'pl-wait' });
  const waitT = E('span', { class: 't' }), goBtn = E('button', { type: 'button', class: 'pl-go' }), skipBtn = E('button', { type: 'button', class: 'pl-go alt' });
  waitBox.append(E('span', { class: 'dot' }), waitT, goBtn, skipBtn);
  const note = E('p', { class: 'pl-note' });
  const btn = (name, label, fn, cls) => { const b = E('button', { type: 'button', class: 'pl-btn ' + (cls || ''), html: svg(name), onclick: fn }); b.title = b.ariaLabel = label; return b; };
  const bPlay = btn('play', '', () => toggle(), 'big'), bMute = btn('vol', '', () => { prefs.muted = !prefs.muted; savePrefs(); applyAudioPrefs(); syncUI(); });
  const time = E('span', { class: 'pl-time' });
  const vol = E('input', { type: 'range', class: 'pl-vol', min: '0', max: '100' }); vol.value = String(Math.round(prefs.vol * 100));
  const track = E('div', { class: 'pl-track', role: 'slider', tabindex: '0', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' });
  const thumb = E('span', { class: 'pl-thumb' }), tip = E('div', { class: 'pl-tip' }); tip.style.display = 'none';
  const pointer = E('div', { class: 'pl-pointer' });
  dock.append(cap, waitBox, note, E('div', { class: 'pl-row' }, bPlay, bMute, vol, track, time));

  function buildTrack() {
    track.replaceChildren();
    const groups = [];
    items.forEach((it) => { let g = groups[groups.length - 1]; if (!g || g.gi !== it.gi) { g = { gi: it.gi, list: [], title: it.chTitle, no: it.chNo }; groups.push(g); } g.list.push(it); });
    groups.forEach((g) => {
      const w = g.list.reduce((a, b) => a + b.dur, 0), seg = E('div', { class: 'pl-seg', 'data-gi': g.gi }); seg.style.flex = Math.max(w, 1) + ' 1 0';
      let acc = 0; g.list.forEach((it, k) => { if (k) seg.append(E('i', { style: 'left:' + (acc / w * 100).toFixed(2) + '%' })); acc += it.dur; });
      seg.append(E('b', { class: 'pl-fill' })); seg._g = g; seg._w = w; track.append(seg);
    });
    track.append(thumb);
  }
  // ---- voice packs: assets/audio/<lang>/<cueId>.mp3 (listed in PF.AUDIO). A pack is "complete" when it has a clip for every cue.
  const required = () => { const ids = new Set(); (PF.DECK || []).forEach((sl) => { if (sl.layout !== 'chapter') PF.deck.sectionCues(sl, 'en').forEach((c) => ids.add(c.id)); }); return [...ids]; };
  let reqCache = null; const complete = (l) => { if (!reqCache) reqCache = required(); return !!(PF.audio && reqCache.length && reqCache.every((id) => PF.audio.has(id, l))); };
  const packs = () => Object.keys(TXT).filter(complete);
  /** The pack in use: the reader's choice if it is complete, else the page language if complete, else English. */
  const pack = () => (prefs.pack && complete(prefs.pack) ? prefs.pack : complete(lang()) ? lang() : 'en');
  const clipUrl = (id) => { if (!id || !PF.audio) return null; const p = pack(); if (PF.audio.has(id, p)) return PF.audio.url(id, p); return PF.audio.has(id, 'en') ? PF.audio.url(id, 'en') : null; };

  const fmt = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function frac() { const it = items[pos.i], st = stepOf(); if (!it || !st) return 0; let within = 0; if (st.type === 'interact') within = Math.min(0.5, 0.5 * (prog / Math.max(1, st.text.length))) * st.dur; else if (st.type === 'video' && st.videoDuration) within = st.dur * Math.min(1, prog / st.videoDuration); else if (st.text) within = st.dur * Math.min(1, prog / st.text.length); return Math.min(1, (st.t0 + within) / total); }
  function syncUI() {
    const it = items[pos.i], st = stepOf(), pl = state === 'playing';
    dock.classList.toggle('waiting', waiting);
    const pIcon = state === 'ended' ? 'replay' : pl ? 'pause' : 'play'; if (bPlay._icon !== pIcon) { bPlay.innerHTML = svg(pIcon); bPlay._icon = pIcon; } bPlay.title = bPlay.ariaLabel = state === 'ended' ? L('replay') : pl ? L('pause') : L('play');
    const mIcon = prefs.muted || prefs.vol === 0 ? 'mute' : 'vol'; if (bMute._icon !== mIcon) { bMute.innerHTML = svg(mIcon); bMute._icon = mIcon; } bMute.title = bMute.ariaLabel = prefs.muted ? L('unmute') : L('mute'); vol.title = vol.ariaLabel = L('vol');
    time.textContent = fmt(frac() * total) + ' / ' + fmt(total);
    track.setAttribute('aria-valuenow', String(Math.round(frac() * 100))); track.setAttribute('aria-valuetext', (it ? it.title : '') + ' ' + time.textContent);
    // segments
    const segs = [...track.querySelectorAll('.pl-seg')];
    segs.forEach((seg) => {
      const g = seg._g, idx = items.findIndex((x) => x.gi === g.gi), cur = it && it.gi === g.gi, before = it && g.gi < it.gi;
      seg.classList.toggle('done', !!before); seg.classList.toggle('cur', !!cur);
      const f = seg.querySelector('.pl-fill');
      if (cur) { const p = Math.max(0, Math.min(1, (frac() * total - items[idx].t0) / seg._w)); f.style.width = (p * 100).toFixed(2) + '%'; seg.append(thumb); thumb.style.left = (p * 100).toFixed(2) + '%'; } else f.style.width = '0';
    });
    if (scrub != null) { const seg = scrub.seg; if (seg) { seg.append(thumb); thumb.style.left = (scrub.p * 100).toFixed(2) + '%'; } }
    const status = dock.hidden + ':' + state + ':' + it?.gi;
    if (status !== playbackStatus) {
      playbackStatus = status;
      document.dispatchEvent(new Event('pf:tour-state'));
    }
    note.textContent = state === 'playing' && engineMode === 'timer' && !silentWarned ? '' : '';
    document.documentElement.style.setProperty('--pl-h', (dock.offsetHeight + 40) + 'px');
  }

  // ------------------------------------------------------------------ captions, outlines
  let engineMode = 'tts';
  let spans = [], capSpans = [], targets = [], pointerEl = null;
  function tokenise(el, root) {          // wrap every word (every CJK character) of el's text in a span; returns [{el,end}]
    const out = []; let n = 0; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
    const re = /[　-鿿＀-￯가-힯]|[^\s　-鿿＀-￯가-힯]+|\s+/g;
    nodes.forEach((tn) => { const t = tn.nodeValue, f = document.createDocumentFragment(); let m; while ((m = re.exec(t))) { const sp = document.createElement('span'); sp.className = 'pl-w'; sp.textContent = m[0]; n += m[0].length; out.push({ el: sp, end: n }); f.append(sp); } re.lastIndex = 0; tn.replaceWith(f); });
    return out;
  }
  function paintTo(p) { const f = (arr) => arr.forEach((x) => x.el.classList.toggle('d', x.end <= p)); f(spans); f(capSpans); }
  function clearOutline() { targets.forEach((t) => t.classList.remove('pl-target', 'focus')); targets = []; document.querySelectorAll('.say.pl-now').forEach((e) => e.classList.remove('pl-now')); pointerEl = null; pointer.style.display = 'none'; }
  function showTarget(el) {
    const main = document.getElementById('main');
    if (!main || !el) return;
    const top = main.getBoundingClientRect().top + 16;
    const bottom = dock.getBoundingClientRect().top - 16;
    const r = el.getBoundingClientRect();
    const delta = r.top < top || (r.height > bottom - top && r.bottom > bottom) ? r.top - top : Math.max(0, r.bottom - bottom);
    if (delta) main.scrollBy({ top: delta, behavior: reduced() ? 'instant' : 'smooth' });
  }
  function outline(els, scroll = true) {
    clearOutline();
    targets = els.filter((el) => el?.getClientRects().length);
    targets.forEach((el) => el.classList.add('pl-target'));
    pointerEl = targets[0] || null;
    pointer.textContent = '👉 ' + L('look');
    if (scroll) showTarget(pointerEl);
  }
  function placePointer() { if (pointerEl && pointerEl.isConnected && state !== 'idle') { const r = pointerEl.getBoundingClientRect(), vis = r.bottom > 60 && r.top < innerHeight - 100; if (vis) { pointer.style.display = 'block'; pointer.style.left = Math.max(8, Math.min(r.left + 8, innerWidth - 150)) + 'px'; pointer.style.top = Math.max(70, r.top - 10) + 'px'; return; } } pointer.style.display = 'none'; }
  (function loop() { placePointer(); requestAnimationFrame(loop); })();

  /** Points whose heading or code the cue names, so the outline follows what is being said (null if none). */
  const norm = (s) => String(s || '').toLowerCase().replace(/[`*_"“”«»「」『』'’.,:;!?()（）、，。：；！？]/g, ' ').replace(/\s+/g, ' ').trim();
  const cjk = (s) => /[぀-ヿ㐀-鿿가-힯]/.test(s);
  function grams(s) { s = norm(s); if (cjk(s)) { const t = s.replace(/\s/g, ''), g = []; for (let i = 0; i < t.length - 1; i++) g.push(t.slice(i, i + 2)); return g; } return s.split(' ').filter((w) => w.length > 3); }
  function pointsNamed(sec, text) {
    const said = norm(text), saidGrams = new Set(grams(text)), hits = [];
    sec.querySelectorAll('.pt[data-i]').forEach((pt) => {
      if (!pt.getClientRects().length) return;
      const h = pt.querySelector('h4, h3, b, strong, th'), head = norm(h ? h.textContent : ''); let score = 0;
      if (head.length > 2 && said.includes(head)) score = 3;
      else { const g = grams(head); if (g.length) { const share = g.filter((x) => saidGrams.has(x)).length / g.length; if (share >= 0.6) score = 2; } }
      pt.querySelectorAll('code').forEach((c) => { const t = norm(c.textContent); if (t.length > 3 && said.includes(t)) score = Math.max(score, 2); });
      if (score) hits.push({ pt, score });
    });
    if (!hits.length) return null;
    const best = Math.max(...hits.map((h) => h.score));
    return hits.filter((h) => h.score === best).slice(0, 4).map((h) => h.pt);
  }

  /** The page elements a step talks about. */
  function targetsFor(it, st, sec) {
    if (!sec) return [];
    if (st.type === 'interact') return [sec.querySelector('.tryit')];
    if (st.type === 'announce') return [document.querySelector('.ch-head h1') || sec];
    if (st.type === 'cue') {
      const named = pointsNamed(sec, st.text);
      if (named) return named;
      const first = it.steps.filter((x) => x.type === 'cue')[0] === st;
      if (first) return [sec.querySelector('.sec-head') || sec];
      if (st.k != null) { const n = PF.deck.sectionCues(it.slide).filter((c) => c.k != null).length, idx = (PF.deck.focusMap(it.slide, n)[st.k] || []); const pts = idx.map((i) => sec.querySelector('.pt[data-i="' + i + '"]')).filter((e) => e && e.getClientRects().length); if (pts.length) return pts.slice(0, 4); }
      return [sec.querySelector('.keypts') || sec.querySelector('.sec-main') || sec];
    }
    return [sec];
  }
  async function ensureSection(it, tok) {
    let sec = document.getElementById('sec-' + it.sid), moved = false;
    if (!sec) {
      const target = '#/' + lang() + '/deck/' + it.sid; selfHash = target; if (location.hash !== target) location.hash = target;
      for (let n = 0; n < 80 && !sec; n++) { await sleep(50); if (tok !== runTok) return null; sec = document.getElementById('sec-' + it.sid); }
      if (!sec) return null; await sleep(250); sec = document.getElementById('sec-' + it.sid); moved = true;
    }
    if (it._shown !== true || moved) { it._shown = true; sec.scrollIntoView({ block: 'start', behavior: moved || reduced() ? 'auto' : 'smooth' }); }
    return sec;
  }

  // ------------------------------------------------------------------ voice engines
  let audioEl = null, tickId = 0, doneFn = null, silentWarned = false;
  let activeVideo = null, cancelVideo = null;
  function applyAudioPrefs() {
    if (audioEl) audioEl.volume = prefs.muted ? 0 : prefs.vol;
    if (activeVideo) activeVideo.volume = prefs.muted ? 0 : prefs.vol;
  }

  function stopEngine() { clearInterval(tickId); if (audioEl) { try { audioEl.pause(); } catch (e) { /* gone */ } audioEl.onended = audioEl.onerror = audioEl.onloadedmetadata = null; audioEl = null; } if (doneFn) { const f = doneFn; doneFn = null; f('abort'); } }
  /** Play the local recording or follow the captions at reading speed. */
  function speak(st, from) {
    return new Promise((resolve) => {
      let settled = false, loadTimer;
      const finish = (why) => { if (settled) return; settled = true; clearTimeout(loadTimer); clearInterval(tickId); doneFn = null; resolve(why); };
      doneFn = finish;
      const len = Math.max(1, st.text.length); if (from >= len) { prog = len; paintTo(len); finish('end'); return; }
      let t0 = Date.now(), base = from; const url = clipUrl(st.id);
      const timer = () => { engineMode = 'timer'; t0 = Date.now(); base = prog; clearInterval(tickId); tickId = setInterval(() => { prog = Math.min(len, base + ((Date.now() - t0) / 1000) * cps()); paintTo(prog); syncUI(); if (prog >= len - 0.5) { prog = len; finish('end'); } }, 80); };
      if (!url) { timer(); return; }
      engineMode = 'clip'; const a = audioEl = new Audio(url); applyAudioPrefs();
      const fallback = () => { if (settled || audioEl !== a) return; clearTimeout(loadTimer); a.pause(); audioEl = null; timer(); };
      a.onended = () => { prog = len; paintTo(len); finish('end'); }; a.onerror = fallback;
      a.onloadedmetadata = () => { if (from > 0 && Number.isFinite(a.duration)) a.currentTime = (from / len) * a.duration; };
      loadTimer = setTimeout(fallback, 4000);
      a.play().then(() => clearTimeout(loadTimer), fallback);
      tickId = setInterval(() => { if (audioEl && audioEl.duration) { prog = Math.max(prog, Math.min(len, (audioEl.currentTime / audioEl.duration) * len)); paintTo(prog); syncUI(); } }, 80);
    });
  }

  function playVideo(st, sec) {
    const video = [...(sec?.querySelectorAll('video[data-lesson-video]') || [])].find((el) => el.dataset.lessonVideo === st.file);
    const notices = videoNotices[lang()] || videoNotices.en;
    engineMode = 'video';
    cap.hidden = true;
    outline([video?.closest('figure')]);
    return new Promise((resolve) => {
      const original = video && { loop: video.loop, volume: video.volume };
      const listeners = new AbortController();
      const listen = (event, fn) => video.addEventListener(event, fn, { signal: listeners.signal });
      const finish = (why) => {
        listeners.abort();
        if (video) {
          if (why === 'abort') prog = video.currentTime;
          video.pause();
          Object.assign(video, original);
        }
        activeVideo = cancelVideo = null;
        cap.hidden = true;
        waiting = false;
        goBtn.onclick = null;
        syncUI();
        resolve(why);
      };
      const unavailable = () => {
        waiting = true;
        waitT.textContent = notices[1];
        goBtn.textContent = L('cont');
        skipBtn.style.display = 'none';
        goBtn.onclick = () => finish('next');
        syncUI();
      };
      cancelVideo = () => finish('abort');
      if (!video || video.error) { unavailable(); return; }
      activeVideo = video;
      video.loop = false;
      applyAudioPrefs();
      const startAt = prog;
      const seek = () => {
        if (Number.isFinite(video.duration)) {
          st.videoDuration = video.duration;
          video.currentTime = Math.min(startAt, video.duration);
        }
      };
      if (video.readyState) seek(); else listen('loadedmetadata', seek);
      listen('playing', () => { cap.hidden = true; });
      listen('timeupdate', () => { prog = video.currentTime; syncUI(); });
      listen('ended', () => finish('next'));
      listen('error', unavailable);
      video.play().catch((error) => {
        if (listeners.signal.aborted) return;
        if (error.name !== 'NotAllowedError') { unavailable(); return; }
        cap.textContent = notices[0];
        cap.hidden = false;
      });
    });
  }

  // ------------------------------------------------------------------ playing
  const stepDone = (it) => { if (!it.slide.lab && !it.slide.widget) return false; const d = PF.store.data; return it.slide.lab ? !!(d.sim && d.sim[it.slide.lab] && d.sim[it.slide.lab].done) : !!(d.deck && d.deck.widgets && d.deck.widgets[it.sid]); };
  async function runStep(tok) {
    const it = items[pos.i], st = stepOf(); if (!it || !st) return 'end';
    const sec = await ensureSection(it, tok); if (tok !== runTok) return 'abort';
    if (st.type === 'video') return playVideo(st, sec);
    const sectionIntro = st === it.steps.find((step) => step.type === 'cue');
    if (sectionIntro) sec?.scrollIntoView({ block: 'start', behavior: 'instant' });
    if (st.type === 'interact' && stepDone(it) && !prog) { cap.hidden = false; cap.textContent = L('done'); await sleep(1200); return tok === runTok ? 'next' : 'abort'; }
    // paragraph and captions
    let p = null; spans = []; capSpans = [];
    let text = st.text;
    if (st.type === 'cue' && sec) { p = sec.querySelector('.say[data-cue="' + st.id + '"]'); const tn = p && p.querySelector('.say-text'); if (tn) { if (!tn.querySelector('.pl-w')) spans = tokenise(tn); else { let n = 0; spans = [...tn.querySelectorAll('.pl-w')].map((el) => ({ el, end: (n += el.textContent.length) })); } text = tn.textContent; st.text = text; } }
    const showCap = !!text && (st.type !== 'cue' || it.steps[pos.s + 1]?.type === 'video'); cap.hidden = !showCap; cap.textContent = showCap ? text : ''; if (showCap) capSpans = tokenise(cap);
    const videoIntro = p?.closest('.video-intro') && it.steps[pos.s + 1]?.type === 'video';
    outline(videoIntro && !sectionIntro ? [p] : targetsFor(it, st, sec), !sectionIntro); if (p) p.classList.add('pl-now');
    if (p && !reduced() && !(sec && sec.querySelector('.keypts') === null)) { /* narration column follows via its own scroll */ }
    paintTo(prog);
    const r = text ? await speak(st, prog) : 'end';
    if (tok !== runTok || r === 'abort') return 'abort';
    if (st.type === 'interact') { const w = await waitUser(it, tok); if (tok !== runTok) return 'abort'; return w === 'abort' ? 'abort' : 'next'; }
    if (p) { spans.forEach((x) => x.el.classList.add('d')); }
    await sleep(st.type === 'announce' ? 200 : 350); return tok === runTok ? 'next' : 'abort';
  }
  function waitUser(it, tok) {
    waiting = true; syncUI(); waitT.textContent = L('wait'); goBtn.textContent = L('cont'); skipBtn.textContent = L('skip'); skipBtn.style.display = 'none';
    const sec = document.getElementById('sec-' + it.sid), area = sec && sec.querySelector('.tryit'); let touched = 0, finished = false, reminded = 0;
    const d0 = JSON.stringify((PF.store.data.deck && PF.store.data.deck.widgets && PF.store.data.deck.widgets[it.sid]) || null);
    return new Promise((resolve) => {
      const end = (why) => { if (finished) return; finished = true; clearInterval(iv); ['click', 'input', 'change', 'keydown'].forEach((e) => area && area.removeEventListener(e, mark, true)); goBtn.onclick = null; waiting = false; waitBox.classList.remove('waiting'); syncUI(); cancelWait = null; resolve(why); };
      const mark = () => { touched = Date.now(); };
      if (area) ['click', 'input', 'change', 'keydown'].forEach((e) => area.addEventListener(e, mark, true));
      const t0 = Date.now(); goBtn.onclick = () => end('go');
      const iv = setInterval(async () => {
        if (tok !== runTok) { end('abort'); return; }
        if (state !== 'playing') return;
        const dd = PF.store.data;
        const done = it.slide.lab ? !!(dd.sim && dd.sim[it.slide.lab] && dd.sim[it.slide.lab].done) : (JSON.stringify((dd.deck && dd.deck.widgets && dd.deck.widgets[it.sid]) || null) !== d0) || (touched && Date.now() - touched > 8000);
        if (done) { clearInterval(iv); await sleep(1200); if (tok === runTok) end('go'); else end('abort'); return; }
        const idle = (Date.now() - Math.max(t0, touched)) / 1000;
        if (idle > 30 * (reminded + 1) && reminded < 2) { reminded++; const rs = { type: 'still', id: 'tour-still', text: L('still') }; cap.hidden = false; cap.textContent = L('still'); capSpans = tokenise(cap); speak(rs, 0).then(() => {}); }
      }, 400);
      cancelWait = () => end('abort');
    });
  }
  let cancelWait = null;

  async function run() {
    const tok = ++runTok; state = 'playing'; syncUI();
    PF.narr?.stop();
    document.querySelectorAll('#main video').forEach((video) => video.pause());
    while (tok === runTok && state === 'playing') {
      const r = await runStep(tok); if (tok !== runTok) return;
      if (r === 'abort') return;
      prog = 0; const it = items[pos.i];
      if (pos.s + 1 < it.steps.length) pos.s++; else if (pos.i + 1 < items.length) { pos.i++; pos.s = 0; } else { state = 'ended'; clearOutline(); cap.hidden = false; cap.textContent = L('end'); pos = { i: 0, s: 0 }; prog = 0; syncUI(); return; }
      syncUI();
    }
  }
  function halt(keepProg) { runTok++; cancelWait?.(); cancelVideo?.(); stopEngine(); waiting = false; if (!keepProg) prog = 0; }
  function toggle(forcePlay) {
    if (state === 'playing') { if (!forcePlay) { halt(true); state = 'paused'; syncUI(); } return; }
    if (state === 'ended') { pos = { i: 0, s: 0 }; prog = 0; }
    if (!items.length) build();
    run();
  }
  function toggleChapter(group) {
    const first = items.findIndex((item) => item.gi === group);
    if (dock.hidden || first < 0) return false;
    const sameChapter = items[pos.i]?.gi === group;
    if (sameChapter && (state === 'playing' || state === 'paused')) toggle();
    else jump(first, 0, true);
    return true;
  }
  /** Jump to a section (and optionally a step). */
  async function jump(i, s, play) {
    const wasPlaying = state === 'playing'; halt(false); clearOutline();
    pos = { i: Math.max(0, Math.min(items.length - 1, i)), s: s || 0 }; items.forEach((x) => { x._shown = false; });
    if (state === 'ended' || state === 'idle') state = 'paused';
    cap.hidden = true; syncUI();
    if (wasPlaying || play) run(); else { const tok = ++runTok; const sec = await ensureSection(items[pos.i], tok); if (tok === runTok && sec) { state = state === 'idle' ? 'paused' : state; syncUI(); } }
  }
  function step(d) { jump(pos.i + d, 0, state === 'playing'); }
  /** A section the reader picked starts at the section, not at the chapter announcement. */
  const skipAnn = (k) => { const st = items[k] && items[k].steps; return st && st.length > 1 && st[0].type === 'announce' ? 1 : 0; };
  /** Start (or restart) the tour at one narration cue; used by a click on a narration paragraph. */
  function playCue(sid, cueId) { const k = items.findIndex((x) => x.sid === sid); if (k < 0) return; const s = items[k].steps.findIndex((x) => x.id === cueId); jump(k, s < 0 ? skipAnn(k) : s, true); }

  // ------------------------------------------------------------------ track interaction
  function posFromEvent(e) {
    const segs = [...track.querySelectorAll('.pl-seg')]; if (!segs.length) return null;
    let seg = segs.find((s) => { const r = s.getBoundingClientRect(); return e.clientX >= r.left - 1.5 && e.clientX <= r.right + 1.5; }) || (e.clientX < segs[0].getBoundingClientRect().left ? segs[0] : segs[segs.length - 1]);
    const r = seg.getBoundingClientRect(), p = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width))), g = seg._g;
    let acc = 0, it = g.list[g.list.length - 1]; for (const x of g.list) { if (p * seg._w < acc + x.dur) { it = x; break; } acc += x.dur; }
    return { seg, p, it, x: e.clientX, y: r.top };
  }
  track.addEventListener('pointerdown', (e) => { track.setPointerCapture && track.setPointerCapture(e.pointerId); scrub = posFromEvent(e); showTip(scrub); syncUI(); });
  track.addEventListener('pointermove', (e) => { const q = posFromEvent(e); if (e.buttons) scrub = q; showTip(q); if (e.buttons) syncUI(); });
  track.addEventListener('pointerleave', () => { if (!scrub) tip.style.display = 'none'; });
  track.addEventListener('pointerup', (e) => { const q = scrub ? posFromEvent(e) : null; scrub = null; tip.style.display = 'none'; if (q) { const k = items.indexOf(q.it); jump(k, skipAnn(k), state === 'playing'); } });
  track.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); step(1); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); step(-1); } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
  function showTip(q) { if (!q) return; tip.style.display = ''; tip.textContent = (q.it.chNo ? L('ch', { n: q.it.chNo, t: q.it.chTitle }) : q.it.chTitle) + ' · ' + q.it.title; tip.style.left = Math.max(120, Math.min(innerWidth - 120, q.x)) + 'px'; tip.style.top = (q.y - 6) + 'px'; }
  vol.addEventListener('input', () => { prefs.vol = vol.value / 100; if (prefs.vol > 0) prefs.muted = false; savePrefs(); applyAudioPrefs(); syncUI(); });
  // the tour follows the learner's own navigation: a click in the left menu, a language change, the browser's back button
  function langChanged() { const sid = (items[pos.i] || {}).sid, s = pos.s, was = state === 'playing'; halt(false); const re = () => { build(); buildTrack(); const k = Math.max(0, items.findIndex((x) => x.sid === sid)); pos = { i: k, s: Math.min(s, items[k].steps.length - 1) }; syncUI(); }; re(); setTimeout(re, 900); if (was) { state = 'playing'; setTimeout(run, 1000); }}
  setInterval(() => { if (lang() !== tlLang) langChanged(); }, 400);
  /** The reader moved to a section: by the browser (hash change) or by the left-hand section links (replaceState, so no hash event). */
  function followHash() {
    if (selfHash === location.hash) { selfHash = null; return; }
    const m = /^#\/([^/]+)\/deck\/([^/?]+)/.exec(location.hash);
    if (!m) { if (state === 'playing') { halt(true); state = 'paused'; clearOutline(); cap.hidden = true; syncUI(); } return; }
    const k = items.findIndex((x) => x.sid === m[2]);
    if (k < 0 || k === pos.i) return;
    const was = state === 'playing'; halt(false); clearOutline(); cap.hidden = true; pos = { i: k, s: skipAnn(k) }; items.forEach((x) => { x._shown = false; });
    if (state === 'ended') state = 'paused'; syncUI(); if (was) { state = 'playing'; setTimeout(run, 500); }
  }
  window.addEventListener('hashchange', followHash);
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.subs a')) setTimeout(followHash, 0); }, true);
  window.addEventListener('resize', () => syncUI());
  document.addEventListener('visibilitychange', () => { /* the voice keeps going in a background tab; nothing to do */ });


  // ------------------------------------------------------------------ settings page: choose the narration voice (only complete voice packs are listed)
  const SET = {
    en: ['Narration voice', 'Automatic: your language, English when it has no voice pack', 'Only voices with a complete recording are listed.'],
    'zh-Hant': ['旁白語音', '自動：依語言，沒有語音包時使用英文', '只列出錄音完整的語音。'],
    ja: ['ナレーション音声', '自動：表示言語、音声パックがなければ英語', '録音が揃っている音声だけを表示します。'],
    ko: ['내레이션 음성', '자동: 표시 언어, 음성 팩이 없으면 영어', '녹음이 완전한 음성만 표시됩니다.'],
    de: ['Sprecherstimme', 'Automatisch: Ihre Sprache, Englisch ohne Sprachpaket', 'Nur vollständig aufgenommene Stimmen werden angezeigt.'],
    fr: ['Voix de narration', 'Automatique : votre langue, anglais sans pack vocal', 'Seules les voix complètement enregistrées sont listées.'],
    es: ['Voz de narración', 'Automático: tu idioma, inglés si no hay paquete de voz', 'Solo se muestran las voces con grabación completa.'],
  };
  const LN = (c) => { const l = (PF.LANGS || []).find((x) => x.code === c); return l ? l.label : c; };
  function settingsRow() {
    if (!/^#\/[^/]+\/settings/.test(location.hash)) return;
    const main = document.getElementById('main'); if (!main || main.querySelector('.pl-set')) return;
    const card = main.querySelector('.set-card'); if (!card) return;
    const T3 = SET[lang()] || SET.en, list = packs();
    const sel = E('select', { class: 'pl-sel', 'aria-label': T3[0] }, E('option', { value: '' }, T3[1]), list.map((c) => E('option', { value: c }, LN(c))));
    sel.value = list.includes(prefs.pack) ? prefs.pack : '';
    sel.addEventListener('change', () => { prefs.pack = sel.value; savePrefs(); if (state === 'playing') { const keep = prog; halt(true); prog = 0; run(); void keep; } });
    const sec = E('section', { class: 'set-card pl-set' }, E('h2', null, L('tour')), E('div', { class: 'set-row' }, E('div', { class: 'lbl' }, E('b', null, T3[0]), E('span', { class: 'muted' }, ' ' + T3[2])), E('div', { class: 'ctl' }, sel)));
    card.after(sec);
  }
  new MutationObserver(settingsRow).observe(document.body, { childList: true, subtree: true });

  // ------------------------------------------------------------------ boot
  function init() {
    build(); buildTrack();
    if (!items.length) return;                       // a site with no guidebook sections has nothing to play
    const m = /^#\/[^/]+\/deck\/([^/?]+)/.exec(location.hash), k = m ? items.findIndex((x) => x.sid === m[1]) : -1; if (k >= 0) pos.i = k;
    document.body.append(dock, pointer, tip); document.body.classList.add('pl-on'); syncUI();
    if ('ResizeObserver' in window) new ResizeObserver(() => document.documentElement.style.setProperty('--pl-h', (dock.offsetHeight + 40) + 'px')).observe(dock);
    PF.player = { state: () => ({ state, pos: { ...pos }, items: items.length, mode: engineMode }), play: () => toggle(true), pause: () => { if (state === 'playing') toggle(); }, playCue, toggleChapter, isPlayingChapter: (group) => !dock.hidden && state === 'playing' && items[pos.i]?.gi === group, pauseLabel: () => L('pause'), ownsVideo: (video) => activeVideo === video, jump, items: () => items, named: (sid, text) => { const s = document.getElementById('sec-' + sid); return s ? pointsNamed(s, text) : undefined; } };
  }
  if (PF.i18n && PF.DECK) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); }
})();
