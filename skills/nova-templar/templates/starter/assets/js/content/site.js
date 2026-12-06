/* Site settings: the one place for the name, version, languages and locale namespaces.
 * Adding a namespace? Add it here AND add its English <script> tag to index.html. */
(function () {
  'use strict';
  const PF = (window.PF = window.PF || {});
  PF.SITE = {
    id: '{{ID}}',
    title: '{{TITLE}}',
    version: '{{VERSION}}',
    logo: {{LOGO_JSON}},   // path to a logo image, e.g. 'assets/img/brand/logo.svg'. Shown only when set (scaffold --logo).
    author: {{AUTHOR_JSON}}, // a name / team line. Shown only when set (scaffold --author).
    langs: {{LANGS_JSON}},
    source: '{{SOURCE}}', // the language the text is written in (scaffold --source). English stays the fallback for a missing key.
    namespaces: ['common', 'learn', 'sim'{{DECK_NS}}],
    // false: a shared link always opens in English unless the URL, ?lang= or the learner's saved choice says otherwise.
    // true: start in the browser's language when the site has it.
    autoDetect: false,
    // Dotted keys whose English text is intentionally the same in every language (product names, "OK").
    // ?qa skips these; every other identical-to-English string in a non-English locale is reported.
    keepEnglish: [],
    // Host integration (core/host.js): origins allowed to send commands to this site when it is embedded. [] = any embedding parent.
    hostOrigins: [],
    // Motion presets by name (assets/js/core/motion.js): theme calm · crisp · lively · playful · focus · minimal · corporate · cinematic;
    // override one slot with page / step / section / cue. Never write new animation code.
    motion: { theme: 'calm' },
  };
})();
