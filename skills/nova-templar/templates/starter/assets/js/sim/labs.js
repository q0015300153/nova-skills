/* Lab definitions (the steps only; every learner-facing word is in assets/locales/<lang>/sim.js).
 * A step is finished when the workspace REACHES the state, not when one particular button was clicked.
 * target() says what to highlight NOW (it may depend on the state, e.g. "open the dialog first");
 * auto() reaches the state directly and powers both "Do it for me" and the ?qa self-test. */
(function () {
  'use strict';
  const PF = window.PF;
  const S = PF.sim;

  S.LABS.push({
    id: 'firstItem', minutes: 3,
    steps: [
      { id: 'ask', ask: () => [{ label: S.T('labs.firstItem.steps.ask.a1'), ok: false }, { label: S.T('labs.firstItem.steps.ask.a2'), ok: true }, { label: S.T('labs.firstItem.steps.ask.a3'), ok: false }] },
      {
        id: 'open', done: (ws) => ws.ui.modal === 'newItem' || ws.items.length > 0,
        target: () => ['new-item'],
        auto: (ws) => { ws.ui.modal = 'newItem'; },
      },
      {
        id: 'name', done: (ws) => ws.draft.name.trim().length >= 3 || ws.items.length > 0,
        target: (ws) => (ws.ui.modal === 'newItem' ? ['item-name'] : ['new-item']),
        auto: (ws) => { ws.ui.modal = 'newItem'; ws.draft.name = 'Weekly report'; },
      },
      {
        id: 'create', done: (ws) => ws.items.length > 0,
        target: (ws) => (ws.ui.modal === 'newItem' ? ['create'] : ['new-item']),
        auto: (ws) => { ws.items.push({ id: 1, name: ws.draft.name.trim() || 'Weekly report' }); ws.ui.modal = null; },
      },
    ],
  });
})();
