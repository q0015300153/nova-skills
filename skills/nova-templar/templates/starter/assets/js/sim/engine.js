/* Hands-on simulator engine.
 * A small, clickable imitation of a real application ("the window") next to a step-by-step guide.
 * A step completes when the simulated workspace REACHES the required state (step.done(ws)), so learners may
 * click around freely instead of following one rigid path. Plain script; works from file://.
 *
 * Contract (see references/simulation-and-labs.md in the skill):
 *   lab  = { id, minutes, app?, start?(ws), complete?(ws), steps: [step...] }      app: which simulated application (S.apps) when a site has several
 *   step = { id, done(ws) -> bool, target(ws) -> ['data-t keys'], auto(ws) }      // an action step
 *        | { id, ask: (ws) => [{ label, ok }] }                                   // a quick question
 *   Texts: sim.labs.<labId>.title and sim.labs.<labId>.steps.<stepId>.{title, desc, ok}
 *   Clickable things in the window carry data-t="<key>"; that is what target() points at. */
(function () {
  'use strict';
  const PF = window.PF;
  const { h, md } = PF.util;
  const S = (PF.sim = PF.sim || {});
  const T = (k, v) => PF.t('sim.' + k, v);
  S.T = T;
  S.screens = {};   // name -> (api, ws) => Element        (one per screen of the simulated app)
  S.modals = {};    // name -> (api, ws) => Element        (dialogs)
  S.apps = {};      // name -> { fresh: () => workspace }   (only when one site imitates several applications; a lab names its app)
  S.LABS = [];
  S.current = null;
  const reduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /** The simulated app's starting state. Your app file REPLACES this (see apps-demo.js). */
  S.freshWorkspace = () => ({ ui: { screen: null, modal: null }, flags: {} });
  S.labById = (id) => S.LABS.find((l) => l.id === id);

  /** Workspace at the start of a lab: the results of all earlier labs are pre-built. */
  S.prepare = function (lab) {
    const own = lab.app && S.apps[lab.app], ws = own ? own.fresh() : S.freshWorkspace();
    for (const l of S.LABS) {
      if (l.id === lab.id) break;
      if (l.complete && (l.app || null) === (lab.app || null)) l.complete(ws);
    }
    if (lab.start) lab.start(ws);
    return ws;
  };

  // ---------------------------------------------------------------------------
  // UI primitives of the simulated window. Everything clickable gets a data-t key.
  const ui = (S.ui = {});
  ui.notInSim = (e) => { if (e) e.stopPropagation(); if (S.current) S.current.api.toast(T('ui.notInSim'), 'muted'); };
  /** Button. o: { t, on, primary, off }. `off` = looks real but is not part of this simulation. */
  ui.btn = (label, o) => {
    o = o || {};
    return h('button', {
      type: 'button', class: ['fx-btn', o.primary ? 'primary' : '', o.off ? 'off' : ''], 'data-t': o.t || null,
      title: o.off ? T('ui.notInSim') : null, onclick: o.off ? ui.notInSim : (e) => { if (o.on) o.on(e); },
    }, label);
  };
  /** Text input. o: { t, value, placeholder, on(value), fill }. `fill` is what "Do it for me" types. */
  ui.input = (o) => {
    const el = h('input', { class: 'fx-input', type: 'text', 'data-t': o.t || null, placeholder: o.placeholder || '', value: o.value || '', spellcheck: 'false' });
    el.addEventListener('input', () => { if (o.on) o.on(el.value); if (S.current) S.current.liveRender(o.t, el); });
    return el;
  };
  ui.card = (title, ...kids) => h('section', { class: 'fx-card' }, title ? h('h3', null, title) : null, ...kids);

  // ---------------------------------------------------------------------------
  function stepText(lab, step, k) { return PF.i18n.get('sim.labs.' + lab.id + '.steps.' + step.id + '.' + k); }
  const plain = (s) => String(s || '').replace(/\*\*|`/g, '');

  /** Mount a lab. Returns { el, ctx, destroy }. opts: { qa: true } skips animation, saving and confetti. */
  S.mount = function (lab, opts) {
    opts = opts || {};
    const ws = S.prepare(lab);
    const ctx = { lab, ws, idx: 0, answered: {}, wrong: null, hint: false, finished: false, busy: false };
    const win = h('div', { class: 'fx', 'data-lab': lab.id });
    const guide = h('aside', { class: 'sim-guide' });
    const toasts = h('div', { class: 'fx-toasts' });
    const coach = h('div', { class: 'fx-coach', 'aria-hidden': 'true' });
    const cursor = h('div', { class: 'fx-cursor', 'aria-hidden': 'true' });
    cursor.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M5 2.5l13.5 12.2-6.1.6 3.6 7.1-2.6 1.3-3.6-7.2-4.8 4z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    const root = h('div', { class: 'sim' }, win, guide);
    // Several practice screens can be on one page: the one being used is the current one.
    ['pointerdown', 'focusin'].forEach((ev) => win.addEventListener(ev, () => { S.current = ctx; }, true));
    const timers = [];
    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };

    const api = {
      ws,
      render: () => renderWin(),
      nav(screen) { ws.ui = { screen, modal: null }; renderWin(); },
      modal(name) { ws.ui.modal = name; renderWin(); },
      close() { ws.ui.modal = null; renderWin(); },
      flag(name) { ws.flags[name] = true; check(); },
      toast(msg, kind) {
        const t = h('div', { class: ['fx-toast', kind || 'ok'] }, msg);
        toasts.appendChild(t);
        while (toasts.children.length > 3) toasts.firstChild.remove();
        later(() => t.remove(), 2800);
      },
      check: () => check(),
    };
    ctx.api = api;
    /** After typing pauses, redraw (buttons and previews depend on the text) and keep focus and caret. */
    ctx.liveRender = (t, el) => {
      check();
      clearTimeout(ctx.liveT);
      ctx.liveT = later(() => {
        if (!win.contains(el)) return;
        const focused = document.activeElement === el;
        const pos = [el.selectionStart, el.selectionEnd];
        renderWin();
        const n = t && win.querySelector('[data-t="' + t + '"]');
        if (n && focused) { n.focus(); try { n.setSelectionRange(pos[0], pos[1]); } catch (e) { /* not a text field */ } }
      }, 280);
    };

    function renderWin() {
      S.current = ctx;
      const scr = S.screens[ws.ui.screen];
      const body = scr ? scr(api, ws) : h('div', { class: 'fx-empty' }, '⟦screen:' + ws.ui.screen + '⟧');
      const mod = ws.ui.modal && S.modals[ws.ui.modal];
      win.replaceChildren(...[body, mod ? h('div', { class: 'fx-modal-bg' }, h('div', { class: 'fx-modal' }, mod(api, ws))) : null, toasts, coach, cursor].filter(Boolean));   // replaceChildren would print a null as the word "null"
      check(true);
    }

    const stepDone = (step) => (step.ask ? !!ctx.answered[step.id] : (() => { try { return !!step.done(ws); } catch (e) { return false; } })());
    function check(fromRender) {
      let advanced = false;
      while (ctx.idx < lab.steps.length && stepDone(lab.steps[ctx.idx])) {
        ctx.okMsg = stepText(lab, lab.steps[ctx.idx], 'ok') || null;
        ctx.idx++; ctx.hint = false; ctx.wrong = null; advanced = true;
      }
      if (advanced) {
        if (ctx.idx >= lab.steps.length && !ctx.finished) finish();
        renderGuide();
        if (!opts.qa && !fromRender && ctx.okMsg) api.toast(T('ui.stepDone'));
      }
      spot();
    }
    function finish() {
      ctx.finished = true;
      if (opts.qa) return;
      const sim = Object.assign({}, PF.store.data.sim || {});
      sim[lab.id] = { done: true };
      PF.store.set({ sim });
    }

    // ---- Spotlight + coach bubble ----
    function spotTarget() {
      const step = lab.steps[ctx.idx];
      if (!step || step.ask || !step.target) return null;
      let keys = [];
      try { keys = step.target(ws) || []; } catch (e) { keys = []; }
      for (const k of keys) {
        const el = [...win.querySelectorAll('[data-t="' + k + '"]')].find((e) => !win.isConnected || e.getClientRects().length > 0);
        if (el) return el;
      }
      return null;
    }
    function spot() {
      const show = PF.store.data.simGuided !== false || ctx.hint;
      const el = ctx.finished ? null : spotTarget();
      win.querySelectorAll('.sim-spot').forEach((e) => { if (e !== el) e.classList.remove('sim-spot'); });
      if (el && show) el.classList.add('sim-spot');
      if (!el || !show || ctx.busy || !win.isConnected) { coach.classList.remove('on'); return el; }
      const step = lab.steps[ctx.idx];
      coach.replaceChildren(h('b', null, String(ctx.idx + 1)), h('span', null, plain(stepText(lab, step, 'title'))));
      // A tick box is read with its words: the bubble goes beside the pair, not over the words.
      const own = (/^(checkbox|radio)$/.test(el.type || '') && el.closest('label')) || el;
      const range = document.createRange(); if (own !== el) range.selectNodeContents(own);   // the box and its words, not the whole row
      const W = win.getBoundingClientRect(); const R = (own !== el ? range : el).getBoundingClientRect();
      coach.classList.add('on');
      const bw = coach.offsetWidth || 160; const bh = coach.offsetHeight || 32;
      const fit = (x, y) => ({ x: Math.max(8, Math.min(W.width - bw - 8, x)), y: Math.max(8, Math.min(W.height - bh - 8, y)) });
      const cx = R.left - W.left + R.width / 2 - bw / 2; const top = R.top - W.top; const mid = top + R.height / 2 - bh / 2;
      // Around the control: under and over it (centred, or at either end), beside it, one and two rows away, or on the empty end of a wide field.
      // The place that hides the least of what the screen says wins; among equals, the nearest (so: under the control when nothing is there).
      const L = R.left - W.left; const xs = [cx, L, L + R.width - bw]; const places = [];
      [top + R.height + 10, top - bh - 10, top + R.height + 16 + bh, top - 2 * bh - 16].forEach((y) => xs.forEach((x) => places.push(fit(x, y))));
      [0, 1, -1, 2, -2].forEach((k) => [L + R.width + 10, L - bw - 10].forEach((x) => places.push(fit(x, mid + k * (bh + 6)))));
      if (R.width > bw * 3) places.push(Object.assign(fit(L + R.width - bw - 6, mid), { own: 0.2 }));
      const area = el.closest('.fx-modal') || win; const seen = [];
      area.querySelectorAll('input, select, textarea, button, [data-t]').forEach((e) => { if (!own.contains(e) && !e.contains(own)) seen.push(e.getBoundingClientRect()); });
      const walk = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.nodeValue.trim() && !own.contains(n) && !coach.contains(n)) { range.selectNodeContents(n); seen.push(...range.getClientRects()); }
      const over = (p, r) => Math.max(0, Math.min(p.x + bw, r.right - W.left) - Math.max(p.x, r.left - W.left)) * Math.max(0, Math.min(p.y + bh, r.bottom - W.top) - Math.max(p.y, r.top - W.top));
      const hides = (p) => seen.reduce((sum, r) => sum + over(p, r), over(p, R) * (p.own || 1));
      const far = (p) => Math.hypot(p.x + bw / 2 - (L + R.width / 2), p.y + bh / 2 - (top + R.height / 2)) / 2;
      const at = places.map((p) => [hides(p) + far(p), p]).reduce((a, b) => (b[0] < a[0] ? b : a))[1];
      coach.style.left = at.x + 'px';
      coach.style.top = at.y + 'px';
      return el;
    }

    // ---- Virtual cursor ("Show me" / "Do it for me") ----
    function cursorTo(el, click) {
      if (!el || reduced() || !win.isConnected) return Promise.resolve();
      const W = win.getBoundingClientRect(); const R = el.getBoundingClientRect();
      cursor.classList.add('on');
      cursor.style.transform = `translate(${R.left - W.left + Math.min(R.width / 2, 40)}px, ${R.top - W.top + Math.min(R.height / 2, 14)}px)`;
      return wait(700).then(() => (click ? wait(250) : null)).then(() => later(() => cursor.classList.remove('on'), 1000));
    }
    function showHint() {
      ctx.hint = true;
      renderGuide();
      const el = spot();
      if (el) { el.classList.remove('sim-flash'); void el.offsetWidth; el.classList.add('sim-flash'); cursorTo(el, false); }
    }
    async function doIt() {
      const step = lab.steps[ctx.idx];
      if (!step || !step.auto || ctx.busy) return;
      ctx.hint = true; ctx.busy = true;
      const el = spot();
      renderGuide();
      if (el) await cursorTo(el, true);
      ctx.busy = false;
      if (lab.steps[ctx.idx] !== step) { renderGuide(); return; }
      step.auto(ws, api);
      renderWin(); check(); renderGuide();
    }
    function restart() {
      const fresh = S.prepare(lab);
      Object.keys(ws).forEach((k) => delete ws[k]);
      Object.assign(ws, fresh);
      Object.assign(ctx, { idx: 0, answered: {}, wrong: null, finished: false, hint: false, okMsg: null });
      renderWin(); renderGuide();
    }

    // ---- Guide column ----
    function renderGuide() {
      // A step animates when it becomes current; a re-render during that animation continues it instead of cutting it short.
      if (ctx.shownIdx !== ctx.idx) { ctx.shownIdx = ctx.idx; ctx.enterAt = Date.now(); }
      const age = Date.now() - ctx.enterAt, enter = age < 400;
      const items = lab.steps.map((step, i) => {
        const cur = i === ctx.idx && !ctx.finished;
        const done = i < ctx.idx || ctx.finished;
        const kids = [h('b', { class: 'sim-step-n' }, done ? '✓' : String(i + 1)), h('span', { class: 'sim-step-t' }, plain(stepText(lab, step, 'title')))];
        if (cur) {
          const desc = stepText(lab, step, 'desc');
          const cueId = 'lab-' + lab.id + '-' + step.id;
          const say = () => PF.narr.speak(cueId, plain(desc), { sub: false });
          // Voice: ▶ replays the step's narration by hand; with voice on and the page already clicked, it also starts by itself.
          const voiceBtn = PF.narr && PF.narr.canPlay(cueId) && desc ? h('button', { type: 'button', class: 'btn sm sim-say', 'aria-label': T('ui.listen'), title: T('ui.listen'), onclick: say }, '🔊') : null;
          if (voiceBtn && PF.narr.unlocked && ctx.spoken !== cueId) { ctx.spoken = cueId; say(); }
          const body = [desc ? h('p', { html: md(desc) }) : null, voiceBtn];
          if (step.ask) {
            body.push(...step.ask(ws).map((o, n) => h('button', {
              type: 'button', class: 'btn sm', 'data-ask': String(n),
              onclick: () => { if (o.ok) { ctx.answered[step.id] = true; check(); } else { ctx.wrong = stepText(lab, step, 'wrong') || T('ui.tryAgain'); renderGuide(); } },
            }, o.label)));
            if (ctx.wrong) body.push(h('p', { class: 'sim-wrong' }, ctx.wrong));
          } else {
            body.push(h('div', { class: 'sim-actions' },
              h('button', { type: 'button', class: 'btn sm', onclick: showHint, disabled: ctx.busy ? true : null }, T('ui.hint')),
              step.auto ? h('button', { type: 'button', class: 'btn sm', 'data-auto': '1', onclick: doIt, disabled: ctx.busy ? true : null }, T('ui.doIt')) : null));
          }
          kids.push(h('div', { class: ['sim-step-b', enter ? 'pg-in' : ''], style: enter && age > 0 ? { animationDelay: -age + 'ms' } : null }, body));
        }
        return h('li', { class: ['sim-step', cur ? 'cur' : '', done ? 'done' : ''] }, kids);
      });
      guide.replaceChildren(...[
        h('h3', null, T('labs.' + lab.id + '.title')),
        h('ol', { class: 'sim-steps' }, items),
        ctx.finished ? h('div', { class: 'sim-finish' }, h('strong', null, T('ui.finished')), h('button', { type: 'button', class: 'btn sm', onclick: restart }, T('ui.restart'))) : null].filter(Boolean));
    }

    renderWin();
    renderGuide();
    check();
    // The window goes on the page after this returns; only then can the bubble of the first step be placed.
    if (!opts.qa) [60, 500].forEach((ms) => later(() => { if (win.isConnected && !coach.classList.contains('on')) spot(); }, ms));
    return {
      el: root, ctx,
      destroy() { timers.forEach(clearTimeout); if (S.current === ctx) S.current = null; },
    };
  };

  /** Run every step with "Do it for me" and report problems (used by ?qa). Returns an array of strings. */
  S.autoplay = function (lab) {
    const problems = [];
    const host = h('div', { style: 'position:fixed;left:-9999px;top:0;width:1100px;height:700px' });
    document.body.appendChild(host);
    const m = S.mount(lab, { qa: true });
    host.appendChild(m.el);
    m.ctx.api.render();
    for (let guard = 0; guard < lab.steps.length + 2 && !m.ctx.finished; guard++) {
      const step = lab.steps[m.ctx.idx];
      if (step.ask) {
        const right = step.ask(m.ctx.ws).findIndex((o) => o.ok);
        if (right < 0) { problems.push(step.id + ': no correct answer'); break; }
        m.ctx.answered[step.id] = true;
      } else {
        let keys = [];
        try { keys = step.target ? step.target(m.ctx.ws) : []; } catch (e) { problems.push(step.id + ': target() threw ' + e.message); }
        if (!keys.length) problems.push(step.id + ': target() returned nothing (the learner gets no highlight)');
        else if (!keys.some((k) => m.el.querySelector('[data-t="' + k + '"]'))) problems.push(step.id + ': highlight ' + keys.join(' / ') + ' does not exist on screen');
        if (!step.auto) { problems.push(step.id + ': no auto()'); break; }
        try { step.auto(m.ctx.ws, m.ctx.api); } catch (e) { problems.push(step.id + ': auto() threw ' + e.message); break; }
        m.ctx.api.render();
      }
      m.ctx.api.check();
      if (lab.steps[m.ctx.idx] === step) { problems.push(step.id + ': still not done after auto()'); break; }
    }
    if (!m.ctx.finished && !problems.length) problems.push('lab did not finish');
    m.destroy();
    host.remove();
    return problems;
  };
})();
