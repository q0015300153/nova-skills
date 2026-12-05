/* Settings cards for the guidebook: voice and subtitle switches, subtitle / voice export and import with a per-cue selection,
 * and the narration readers added on pages. Called by the settings page (core/platform.js) through PF.settingsExtra. */
(function () {
  'use strict';
  const PF = window.PF;
  const { h, icon } = PF.util;
  const T = (k, v) => PF.t('deck.ui.' + k, v);
  const langLabel = (c) => (PF.LANGS.find((l) => l.code === c) || {}).label || c;

  PF.settingsExtra = function (env) {
    const lang = PF.i18n.lang;
    const cues = PF.io.cues(lang);
    let sel = new Set(cues.filter((c) => !PF.audio.has(c.id)).map((c) => c.id));   // default: everything that has no voice yet
    const wrap = h('div');
    const file = (accept, multiple, dir, onfiles) => {
      const i = h('input', { type: 'file', accept: accept || null, multiple: multiple ? true : null, style: 'display:none' });
      if (dir) { i.setAttribute('webkitdirectory', ''); i.setAttribute('directory', ''); }
      i.addEventListener('change', async () => { if (i.files && i.files.length) await onfiles(i.files); i.value = ''; });
      return i;
    };
    const btn = (ico, label, fn, cls) => h('button', { type: 'button', class: ['btn', cls || ''], onclick: fn }, icon(ico), label);
    const pick = (input) => () => input.click();

    function build() {
      const clips = PF.audio.any(lang), have = cues.filter((c) => PF.audio.has(c.id)).length;
      const sw = (key) => { const b = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(PF.narr[key]) }); b.addEventListener('click', () => { PF.narr[key === 'voice' ? 'setVoice' : 'setSubs'](!PF.narr[key]); b.setAttribute('aria-checked', String(PF.narr[key])); }); return b; };

      // ---- voice and subtitle switches
      const cardVoice = h('section', { class: 'set-card' }, h('h2', null, T('voiceTitle')),
        clips ? h('p', { class: 'sub' }, T('voiceHave', { n: have, total: cues.length, lang: langLabel(lang) })) : h('p', { class: 'set-note' }, T('voiceNone', { lang: langLabel(lang) })),
        clips ? h('div', { class: 'set-row' }, h('div', { class: 'lbl' }, h('b', null, T('voiceSwitch')), h('small', null, T('voiceSwitchHelp'))), h('div', { class: 'ctl' }, sw('voice'))) : null,
        clips ? h('div', { class: 'set-row' }, h('div', { class: 'lbl' }, h('b', null, T('subsSwitch')), h('small', null, T('subsSwitchHelp'))), h('div', { class: 'ctl' }, sw('subs'))) : null);

      // ---- cue selection
      const count = h('span', { class: 'count' });
      const upd = () => { count.textContent = T('selCount', { n: sel.size, total: cues.length }); };
      const groups = [];
      cues.forEach((c) => { let g = groups[groups.length - 1]; if (!g || g.name !== c.group) { g = { name: c.group, items: [] }; groups.push(g); } g.items.push(c); });
      const boxes = [];
      const list = h('div', { class: 'cue-list' }, groups.map((g) => h('details', { open: groups.length < 3 ? true : null },
        h('summary', null, g.name, ' ', h('span', { class: 'tag' }, g.items.length)),
        g.items.map((c) => { const cb = h('input', { type: 'checkbox', checked: sel.has(c.id) ? true : null, 'aria-label': c.id }); cb.addEventListener('change', () => { cb.checked ? sel.add(c.id) : sel.delete(c.id); upd(); }); boxes.push([c.id, cb]); return h('label', { class: 'cue-item' }, cb, h('span', null, h('code', null, c.id), PF.audio.has(c.id) ? h('span', { class: 'tag ok', style: 'margin-left:8px' }, T('hasVoice')) : null, h('p', null, PF.io.plain(c.text))), h('span')); }))));
      const setSel = (fn) => { sel = new Set(cues.filter(fn).map((c) => c.id)); boxes.forEach(([id, cb]) => { cb.checked = sel.has(id); }); upd(); };
      upd();
      const chosen = () => cues.filter((c) => sel.has(c.id));
      const need = () => { const c = chosen(); if (!c.length) { PF.io.toast(T('nothingSelected')); return null; } return c; };
      const out = (fmt, ext, mime) => () => { const c = need(); if (!c) return; PF.io.download(lang + '-subtitles.' + ext, PF.io.subtitles(c, fmt, lang), mime); PF.io.toast(T('savedFile', { n: c.length })); };

      const subIn = file('.vtt,.srt,.csv,text/vtt,text/csv', false, false, async (fl) => {
        const text = await fl[0].text(), parsed = PF.io.parseSubtitles(text, cues.map((c) => c.id)), ids = new Set(cues.map((c) => c.id));
        const ok = parsed.filter((p) => ids.has(p.id)), bad = parsed.length - ok.length;
        if (ok.length) { const m = {}; ok.forEach((p) => { m[p.id] = p.text; }); PF.io.setText(lang, m); }
        PF.io.toast(T('importedSubs', { n: ok.length }) + (bad ? ' · ' + T('unmatched', { n: bad }) : '')); env.rerender();
      });
      const voiceIn = file('audio/*,.mp3,.m4a,.ogg,.wav,.zip', true, false, async (fl) => { const r = await PF.io.importVoice(fl); PF.io.toast(T('importedVoice', { n: r.added }) + (r.unknown.length ? ' · ' + T('unmatched', { n: r.unknown.length }) : '')); env.rerender(); });
      const dirIn = file('', true, true, async (fl) => { const r = await PF.io.importVoice(fl); PF.io.toast(T('importedVoice', { n: r.added }) + (r.unknown.length ? ' · ' + T('unmatched', { n: r.unknown.length }) : '')); env.rerender(); });
      const mine = PF.audio.list(lang).filter((id) => PF.audio.source(id, lang) === 'imported').length;

      const cardIo = h('section', { class: 'set-card' }, h('h2', null, T('ioTitle')), h('p', { class: 'sub' }, T('ioSub', { lang: langLabel(lang) })),
        h('div', { class: 'set-row' }, h('div', { class: 'lbl' }, h('b', null, T('chooseTitle')), h('small', null, T('chooseHelp'))), h('div', { class: 'ctl' },
          btn('x', T('selNone'), () => setSel(() => false), 'sm'), btn('check', T('selAll'), () => setSel(() => true), 'sm'), btn('volume', T('selNoVoice'), () => setSel((c) => !PF.audio.has(c.id)), 'sm'))),
        h('div', { class: 'cue-bar' }, count), list,
        h('div', { class: 'set-row' }, h('div', { class: 'lbl' }, h('b', null, T('subsTitle')), h('small', null, T('subsHelp'))), h('div', { class: 'ctl' },
          btn('download', 'VTT', out('vtt', 'vtt', 'text/vtt;charset=utf-8')), btn('download', 'SRT', out('srt', 'srt', 'text/plain;charset=utf-8')), btn('download', 'CSV', out('csv', 'csv', 'text/csv;charset=utf-8')), btn('download', T('script'), out('md', 'md', 'text/markdown;charset=utf-8')),
          btn('upload', T('importSubs'), pick(subIn), 'primary'), subIn)),
        PF.io.hasOverrides(lang) ? h('div', { class: 'set-row' }, h('div', { class: 'lbl' }, h('small', null, T('subsEdited'))), h('div', { class: 'ctl' }, btn('trash', T('subsRevert'), () => { PF.io.clearText(lang); env.rerender(); }, 'sm'))) : null,
        h('div', { class: 'set-row' }, h('div', { class: 'lbl' }, h('b', null, T('voiceIoTitle')), h('small', null, T('voiceIoHelp'))), h('div', { class: 'ctl' },
          btn('download', T('exportVoice'), async () => { let ids = chosen().filter((x) => PF.audio.has(x.id)).map((x) => x.id); if (!ids.length) ids = PF.audio.list(lang).filter((id) => PF.audio.source(id, lang) === 'imported'); const z = await PF.io.exportVoice(ids, lang); if (!z) { PF.io.toast(T('noClips')); return; } PF.io.download(lang + '-voice.zip', z.blob); PF.io.toast(T('savedFile', { n: z.count })); }),
          btn('upload', T('importVoice'), pick(voiceIn), 'primary'), btn('upload', T('importFolder'), pick(dirIn)), voiceIn, dirIn)),
        mine ? h('div', { class: 'set-row' }, h('div', { class: 'lbl' }, h('small', null, T('voiceImported', { n: mine }))), h('div', { class: 'ctl' }, btn('trash', T('voiceRemove'), async () => { for (const id of PF.audio.list(lang)) await PF.audio.del(id, lang); env.rerender(); }, 'sm'))) : null,
        PF.audio.persistent ? null : h('p', { class: 'set-note' }, T('noStorage')));

      // ---- narration readers added on pages
      const adds = PF.io.adds.all();
      const cardNotes = h('section', { class: 'set-card' }, h('h2', null, T('notesTitle')), h('p', { class: 'sub' }, T('notesSub')),
        h('div', { class: 'set-row' }, h('div', { class: 'lbl' }, h('b', null, T('notesCount', { n: adds.length })), h('small', null, T('notesHelp'))), h('div', { class: 'ctl' },
          btn('download', T('notesExport'), () => { if (!adds.length) { PF.io.toast(T('nothingSelected')); return; } PF.io.download('additions-' + PF.SITE.id + '.json', PF.io.adds.file(), 'application/json'); PF.io.toast(T('notesSaved')); }, adds.length ? 'primary' : ''),
          adds.length ? btn('trash', T('notesClear'), () => { if (confirm(T('notesClearConfirm'))) { PF.io.adds.clear(); env.rerender(); } }, 'sm') : null)));

      wrap.replaceChildren(cardVoice, cardIo, cardNotes);
    }
    build();
    PF.narr.onchange(() => { if (wrap.isConnected) build(); });
    return wrap;
  };
})();
