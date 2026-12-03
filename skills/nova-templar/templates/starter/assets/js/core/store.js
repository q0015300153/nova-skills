/* Learner state (progress, language, theme). Stored only in this browser. No server, no account. */
(function () {
  'use strict';
  const PF = window.PF;
  const KEY = 'pf:' + PF.SITE.id;
  let data = {};
  try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { data = {}; }
  data.lessons = data.lessons || {}; // { <lessonId>: true }
  data.sim = data.sim || {};         // { <labId>: { done: true } }

  PF.store = {
    data,
    set(patch) {
      Object.assign(data, patch);
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode: progress lasts for this visit only */ }
    },
    reset() {
      Object.keys(data).forEach((k) => delete data[k]);
      data.lessons = {}; data.sim = {};
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    },
  };
})();
