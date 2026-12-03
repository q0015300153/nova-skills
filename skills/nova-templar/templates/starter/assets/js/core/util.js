/* Core helpers. Plain browser JavaScript (no build step, no modules) so the site
 * works when index.html is opened straight from disk (file://). */
(function () {
  'use strict';
  const PF = (window.PF = window.PF || {});

  /** Create an element. props: class (string|array), style (string|object), html, text, on<Event>, any attribute. */
  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.setAttribute('class', Array.isArray(v) ? v.filter(Boolean).join(' ') : v);
        else if (k === 'style') {
          if (typeof v === 'string') el.style.cssText = v;
          else for (const [sk, sv] of Object.entries(v)) { if (sv != null) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; } }
        } else if (k === 'html') el.innerHTML = v;
        else if (k === 'text') el.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false) continue;
      el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /** Tiny inline markdown: **bold**, `code`, *em*, [label](https://…). Input is escaped first. */
  function md(s) {
    if (s == null) return '';
    let out = escapeHtml(s);
    out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, href) => (/^https?:\/\//.test(href) ? `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>` : label));
    return out.replace(/\n/g, '<br>');
  }

  const clone = (o) => JSON.parse(JSON.stringify(o));

  /** Load a classic script (works on file://, unlike fetch or ES modules). */
  function loadScript(src) {
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }

  PF.util = { h, md, escapeHtml, clone, loadScript };
})();
