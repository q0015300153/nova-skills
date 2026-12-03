/* The simulated application. REPLACE this with an imitation of the REAL system you are teaching:
 * same screens, tabs, buttons, dialog fields and flow as the real one; only the names, numbers and dates are made up.
 * Labels that exist in the real product stay in the product's own language (like the real UI); explanations go
 * through S.T(...) so they are translated. Anything that is NOT real UI (a teaching note) uses the .fx-note style. */
(function () {
  'use strict';
  const PF = window.PF;
  const { h } = PF.util;
  const S = PF.sim;
  const ui = S.ui;

  // State of the simulated app. Labs read and write this; nothing is ever sent anywhere.
  S.freshWorkspace = () => ({ ui: { screen: 'board', modal: null }, flags: {}, items: [], draft: { name: '' } });

  S.screens.board = function (api, ws) {
    return h('div', { class: 'fx-page' },
      h('header', { class: 'fx-bar' }, h('strong', null, 'Task Board'), h('span', { class: 'fx-grow' }),
        ui.btn('New item', { primary: true, t: 'new-item', on: () => { ws.draft.name = ''; api.modal('newItem'); } }),
        ui.btn('Export', { off: true })),
      ws.items.length
        ? h('ul', { class: 'fx-list' }, ws.items.map((it) => h('li', { 'data-t': 'item-' + it.id }, it.name)))
        : h('div', { class: 'fx-empty' }, S.T('demo.empty')));
  };

  S.modals.newItem = function (api, ws) {
    const ok = ws.draft.name.trim().length >= 3;
    return h('div', null,
      h('h3', null, 'New item'),
      h('label', { class: 'fx-field' }, h('span', null, 'Name'),
        ui.input({ t: 'item-name', value: ws.draft.name, placeholder: 'e.g. Weekly report', on: (v) => { ws.draft.name = v; } })),
      h('div', { class: 'fx-actions' },
        ui.btn('Cancel', { t: 'cancel', on: () => api.close() }),
        ui.btn('Create', { primary: true, t: 'create', off: !ok, on: () => { ws.items.push({ id: ws.items.length + 1, name: ws.draft.name.trim() }); api.close(); } })));
  };
})();
