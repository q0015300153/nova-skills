/* Internationalisation. Locale files are classic scripts that call
 * PF.addLocale(lang, namespace, data). English is always loaded and is the
 * fallback for any missing key. Other languages are loaded on demand. */
(function () {
  'use strict';
  const PF = window.PF;

  PF.LANGS = PF.SITE.langs;
  PF.NAMESPACES = PF.SITE.namespaces;
  PF.locales = {};

  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  function merge(into, data) {
    Object.keys(data).forEach((k) => {
      if (isObj(into[k]) && isObj(data[k])) merge(into[k], data[k]);
      else into[k] = data[k];
    });
    return into;
  }
  /** Register strings. Several files may add to the same namespace (keys are merged). */
  PF.addLocale = function (lang, ns, data) {
    PF.locales[lang] = PF.locales[lang] || {};
    PF.locales[lang][ns] = isObj(PF.locales[lang][ns]) ? merge(PF.locales[lang][ns], data) : data;
  };

  /** Text the author changed in admin.html (assets/js/content/overrides.js): { text: { lang: { fullKey: value } } }. */
  const authored = (lang, key) => {
    const o = PF.OVERRIDES && PF.OVERRIDES.text && PF.OVERRIDES.text[lang];
    return o && Object.prototype.hasOwnProperty.call(o, key) ? o[key] : undefined;
  };
  function lookup(lang, key, raw) {
    if (!raw) { const a = authored(lang, key); if (a !== undefined) return a; }
    let node = PF.locales[lang];
    for (const p of key.split('.')) {
      if (node == null) return undefined;
      node = node[p];
    }
    return node;
  }

  const loaded = { en: true };
  const missing = new Set();

  const i18n = {
    lang: 'en',
    missing,
    /** Raw value (string, array, object) with English fallback. */
    get(key, lang) {
      const l = lang || i18n.lang;
      let v = lookup(l, key);
      if (v === undefined && l !== 'en') {
        v = lookup('en', key);
        if (v !== undefined) missing.add(l + ':' + key);
      }
      return v;
    },
    /** The built text of a key, ignoring anything the author changed in admin.html (used by admin.html to offer "restore original"). */
    base(key, lang) { return lookup(lang || i18n.lang, key, true); },
    /** Is the key present in this exact language (no fallback)? */
    has(key, lang) { return lookup(lang || i18n.lang, key) !== undefined; },
    /** Translated string with {var} interpolation. A missing key renders as ⟦key⟧ so it is impossible to miss. */
    t(key, vars, lang) {
      let v = i18n.get(key, lang);
      if (v === undefined) { missing.add((lang || i18n.lang) + ':' + key); return '⟦' + key + '⟧'; }
      if (typeof v !== 'string') return String(v);
      if (vars) v = v.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
      return v;
    },
    async load(lang) {
      if (loaded[lang]) return true;
      if (!PF.LANGS.some((l) => l.code === lang)) return false;
      await Promise.all(PF.NAMESPACES.map((ns) => PF.util.loadScript(`assets/locales/${lang}/${ns}.js`)));
      loaded[lang] = true;
      return true;
    },
    /** The language a visitor starts in: the one the text is written in (SITE.source, English unless set), when the site offers it. */
    first() { const codes = PF.LANGS.map((l) => l.code), want = PF.SITE.source || 'en'; return codes.includes(want) ? want : codes.includes('en') ? 'en' : codes[0]; },
    async loadAll() { for (const l of PF.LANGS) await i18n.load(l.code); },
    /** Best match from the browser's language list; Chinese needs the script/region to pick Traditional. */
    detect() {
      const codes = PF.LANGS.map((l) => l.code);
      for (const p of navigator.languages || [navigator.language || 'en']) {
        const low = p.toLowerCase();
        if (low.startsWith('zh')) {
          const trad = low.includes('hant') || /-(tw|hk|mo)$/.test(low);
          if (trad && codes.includes('zh-Hant')) return 'zh-Hant';
          if (!trad && codes.includes('zh-Hans')) return 'zh-Hans';
          continue;
        }
        const base = low.split('-')[0];
        if (codes.includes(base)) return base;
      }
      return i18n.first();
    },
  };

  PF.i18n = i18n;
  PF.t = i18n.t;
})();
