/* Achievements. Two groups appear on the page:
 *  1. Chapter / lesson-module achievements are made automatically (one per chapter of a guidebook, one per module of a course).
 *     Their text comes from the chapter title, so there is nothing to write or translate.
 *  2. General achievements are listed below. Words live in locales/<lang>/ach.js as <id>.name and <id>.desc (every language).
 * rule.kind: lesson|lab|section {ref} · module|chapter {ref} (all of it) · count {of:'lessons'|'labs'|'sections'|'units'|'chapters', n}
 *            every {of} (all of that kind) · percent {n} · all · langs {n languages opened} · badges (every other badge)
 * Optional fields: xp, icon (a name from PF.util icons, default trophy), hidden (shows "hidden achievement" until unlocked),
 *            optional (true = quietly left out when the site has none of what the rule needs, e.g. no labs).
 * ?qa reports a rule that can never be met on this site and any missing name or description.
 * Learner statistics ("x% of learners have this") are not known offline. A parent system can send them (host command
 * setAchievementStats), or paste them here:  PF.ACH_STATS = { learners: 120, rareBelow: 10 (optional, default 10), percent: { 'first-step': 96.5, 'ch-intro': 71 } }; */
(function () {
  'use strict';
  const PF = (window.PF = window.PF || {});
  PF.ACHIEVEMENTS = [
    { id: 'first-step', rule: { kind: 'count', of: 'units', n: 1 }, xp: 10, icon: 'sparkle' },
    { id: 'first-lab', rule: { kind: 'count', of: 'labs', n: 1 }, xp: 15, icon: 'hand', optional: true },
    { id: 'quarter', rule: { kind: 'percent', n: 25 }, xp: 20 },
    { id: 'halfway', rule: { kind: 'percent', n: 50 }, xp: 30 },
    { id: 'three-quarters', rule: { kind: 'percent', n: 75 }, xp: 40 },
    { id: 'all-chapters', rule: { kind: 'every', of: 'chapters' }, xp: 40, icon: 'book', optional: true },
    { id: 'all-labs', rule: { kind: 'every', of: 'labs' }, xp: 40, icon: 'hand', optional: true },
    { id: 'finisher', rule: { kind: 'all' }, xp: 100, icon: 'award' },
    { id: 'polyglot', rule: { kind: 'langs', n: 2 }, xp: 10, icon: 'globe', optional: true },
    { id: 'collector', rule: { kind: 'badges' }, xp: 100, icon: 'award', hidden: true },
  ];
})();
