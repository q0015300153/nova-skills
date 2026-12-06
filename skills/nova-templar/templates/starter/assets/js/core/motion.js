/* Motion presets: entry transitions, guidebook section reveals and guidance cues, chosen BY NAME, never hand-written.
 * The site picks a theme in PF.SITE.motion ({ theme: 'calm' }) and may override one slot ({ cue: 'halo' }); a guidebook
 * section may set its own reveal ("Motion: from-left" in lesson.md, or "motion" in deck/slides.json); otherwise the
 * section's layout picks one. The keyframes live in assets/css/motion.css; scripts/lesson.mjs reads this file too. */
(function () {
  'use strict';
  const PF = (window.PF = window.PF || {});

  // Entry transitions for a page and for a step that becomes current: keyframes `mx-<name>` in motion.css.
  const ENTRY = ['fade', 'fade-up', 'fade-down', 'fade-left', 'fade-right', 'rise', 'sink', 'slide-up', 'slide-left', 'slide-right',
    'zoom-in', 'zoom-out', 'pop', 'blur-in', 'flip-x', 'flip-y', 'tilt-in', 'unfold', 'wipe', 'drop-in'];
  // Section reveal: where a guidebook section starts before it scrolls into view (it then settles in place).
  const SECTION = { fade: 'none', rise: 'translateY(12px)', 'rise-far': 'translateY(28px)', sink: 'translateY(-12px)',
    'from-left': 'translateX(-20px)', 'from-right': 'translateX(20px)', zoom: 'scale(.97)', 'zoom-out': 'scale(1.03)',
    tilt: 'perspective(900px) rotateX(6deg)', skew: 'skewY(1deg) translateY(10px)' };
  // Guidance cues on the control to press next: keyframes `cue-<name>` in motion.css. `steady` does not move.
  const CUE = ['pulse', 'glow', 'breathe', 'ripple', 'halo', 'beacon', 'blink', 'nudge', 'shimmer', 'underline', 'corner', 'steady'];
  // Themes: one coherent set per site. `dur` is the entry duration.
  const THEMES = {
    calm: { page: 'fade-up', step: 'fade', section: 'rise', cue: 'pulse', dur: '.24s' },
    crisp: { page: 'fade', step: 'fade-left', section: 'fade', cue: 'corner', dur: '.16s' },
    lively: { page: 'rise', step: 'slide-left', section: 'rise-far', cue: 'ripple', dur: '.3s' },
    playful: { page: 'pop', step: 'pop', section: 'tilt', cue: 'nudge', dur: '.32s' },
    focus: { page: 'zoom-in', step: 'fade-up', section: 'zoom', cue: 'halo', dur: '.24s' },
    minimal: { page: 'fade', step: 'fade', section: 'fade', cue: 'steady', dur: '.18s' },
    corporate: { page: 'fade-up', step: 'fade-left', section: 'rise', cue: 'glow', dur: '.22s' },
    cinematic: { page: 'blur-in', step: 'unfold', section: 'zoom-out', cue: 'beacon', dur: '.36s' },
  };
  // A layout that shows order or direction reveals along it; every other layout uses the theme's reveal.
  const BY_LAYOUT = { timeline: 'from-left', roadmap: 'from-left', flow: 'from-left', steps: 'rise', stairs: 'rise-far', funnel: 'sink',
    cycle: 'zoom', versus: 'zoom', compare: 'fade', spotlight: 'zoom', zigzag: 'from-right', cover: 'fade', chapter: 'rise-far' };

  function resolve(cfg) {
    const c = cfg || {}, t = THEMES[c.theme] || THEMES.calm;
    return { page: c.page || t.page, step: c.step || t.step, section: c.section || t.section, cue: c.cue || t.cue, dur: c.dur || t.dur };
  }
  /** Names that are not in the catalog (?qa and lesson.mjs report them). */
  function problems(cfg, slides) {
    const c = cfg || {}, out = [];
    if (c.theme && !THEMES[c.theme]) out.push('motion theme "' + c.theme + '" does not exist: ' + Object.keys(THEMES).join(', '));
    ['page', 'step'].forEach((k) => { if (c[k] && !ENTRY.includes(c[k])) out.push('motion ' + k + ' "' + c[k] + '" does not exist: ' + ENTRY.join(', ')); });
    if (c.section && !SECTION[c.section]) out.push('motion section "' + c.section + '" does not exist: ' + Object.keys(SECTION).join(', '));
    if (c.cue && !CUE.includes(c.cue)) out.push('motion cue "' + c.cue + '" does not exist: ' + CUE.join(', '));
    (slides || []).forEach((s) => { if (s.motion && !SECTION[s.motion]) out.push('section ' + s.id + ': motion "' + s.motion + '" does not exist: ' + Object.keys(SECTION).join(', ')); });
    return out;
  }
  /** The reveal of one guidebook section: its own, the one its layout calls for, or the theme's. */
  function sectionFrom(slide, layout) {
    const name = (slide && SECTION[slide.motion] && slide.motion) || BY_LAYOUT[layout] || BY_LAYOUT[slide && slide.layout] || resolve(PF.SITE && PF.SITE.motion).section;
    return SECTION[name] || SECTION.rise;
  }
  function apply() {
    if (typeof document === 'undefined') return;
    const m = resolve(PF.SITE && PF.SITE.motion), st = document.documentElement.style;
    st.setProperty('--mx-page', 'mx-' + (ENTRY.includes(m.page) ? m.page : 'fade-up'));
    st.setProperty('--mx-step', 'mx-' + (ENTRY.includes(m.step) ? m.step : 'fade'));
    st.setProperty('--mx-sec-from', SECTION[m.section] || SECTION.rise);
    st.setProperty('--mx-cue', 'cue-' + (CUE.includes(m.cue) ? m.cue : 'pulse'));
    st.setProperty('--mx-dur', m.dur);
  }

  PF.motion = { ENTRY, SECTION, CUE, THEMES, BY_LAYOUT, resolve, problems, sectionFrom, apply };
  apply();
})();
