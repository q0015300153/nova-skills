/* Settings for the guidebook. Settings hold only what every reader may set: the voice and subtitle switches here, language and theme
 * in core/platform.js. Subtitle and voice files are the author's work and live in admin.html (Author tools), not in Settings.
 *   PF.settingsExtra()     the "Voice and subtitles" card; nothing when the language has no clip
 *   PF.settingsData(env)   rows for the "Your data" card: what this browser keeps for this reader (clips an earlier version imported).
 *                          A row shows only when there is something. */
(function () {
  'use strict';
  const PF = window.PF;
  const { h, icon } = PF.util;
  const T = (k, v) => PF.t('deck.ui.' + k, v);
  const langLabel = (c) => (PF.LANGS.find((l) => l.code === c) || {}).label || c;
  const row = (title, help, ...ctl) => h('div', { class: 'set-row' }, h('div', { class: 'lbl' }, h('b', null, title), help ? h('small', null, help) : null), h('div', { class: 'ctl' }, ...ctl));
  const btn = (ico, label, fn, cls) => h('button', { type: 'button', class: ['btn', cls || ''], onclick: fn }, icon(ico), label);

  PF.settingsExtra = function () {
    const wrap = h('div');
    const sw = (key) => { const b = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(PF.narr[key]) }); b.addEventListener('click', () => { PF.narr[key === 'voice' ? 'setVoice' : 'setSubs'](!PF.narr[key]); b.setAttribute('aria-checked', String(PF.narr[key])); }); return b; };
    function build() {
      const lang = PF.i18n.lang;
      if (!PF.audio.any(lang)) { wrap.replaceChildren(); return; }       // no clip, nothing to switch
      const cues = PF.io.cues(lang), have = cues.filter((c) => PF.audio.has(c.id)).length;
      wrap.replaceChildren(h('section', { class: 'set-card' }, h('h2', null, T('voiceTitle')),
        h('p', { class: 'sub' }, T('voiceHave', { n: have, total: cues.length, lang: langLabel(lang) })),
        row(T('voiceSwitch'), T('voiceSwitchHelp'), sw('voice')), row(T('subsSwitch'), T('subsSwitchHelp'), sw('subs'))));
    }
    build();
    PF.narr.onchange(() => { if (wrap.isConnected) build(); });
    return wrap;
  };

  PF.settingsData = function (env) {
    const lang = PF.i18n.lang;
    const mine = PF.audio.list(lang).filter((id) => PF.audio.source(id, lang) === 'imported');
    return [
      mine.length ? row(T('voiceImported', { n: mine.length }), null,
        btn('trash', T('voiceRemove'), async () => { for (const id of mine) await PF.audio.del(id, lang); env.rerender(); }, 'sm')) : null,
    ].filter(Boolean);
  };
})();
