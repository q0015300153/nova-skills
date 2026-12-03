/* Site settings: the one place for the name, version, languages and locale namespaces.
 * Adding a namespace? Add it here AND add its English <script> tag to index.html. */
(function () {
  'use strict';
  const PF = (window.PF = window.PF || {});
  PF.SITE = {
    id: '{{ID}}',
    title: '{{TITLE}}',
    version: '{{VERSION}}',
    langs: {{LANGS_JSON}},
    namespaces: ['common', 'learn', 'sim'],
    // Dotted keys whose English text is intentionally the same in every language (product names, "OK").
    // ?qa skips these; every other identical-to-English string in a non-English locale is reported.
    keepEnglish: [],
  };
})();
