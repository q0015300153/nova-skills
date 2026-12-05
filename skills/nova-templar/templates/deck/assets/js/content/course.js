/* A deck site teaches through its slides (assets/js/content/deck.js), so there are no separate lessons.
 * Add lessons here later if the site also needs them; their text goes in assets/locales/<lang>/learn.js. */
(function () {
  'use strict';
  const PF = window.PF;
  PF.COURSE = [];
  PF.LESSONS = [];
  PF.lessonById = (id) => PF.LESSONS.find((l) => l.id === id);
})();
