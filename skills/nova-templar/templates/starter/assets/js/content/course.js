/* Course structure only: which modules exist, which lessons they hold, which lab a lesson links to.
 * All learner-facing text lives in assets/locales/<lang>/learn.js (learn.modules.<id>, learn.<lessonId>). */
(function () {
  'use strict';
  const PF = window.PF;

  PF.COURSE = [
    { id: 'm1', lessons: [{ id: 'welcome' }, { id: 'first-steps', lab: 'firstItem' }] },
  ];

  PF.LESSONS = [];
  PF.COURSE.forEach((m) => m.lessons.forEach((l) => { l.module = m.id; PF.LESSONS.push(l); }));
  PF.lessonById = (id) => PF.LESSONS.find((l) => l.id === id);
})();
