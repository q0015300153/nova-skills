#!/usr/bin/env node
/* nova-templar lesson: ONE Markdown file in, a complete teaching site out. Made so that a small AI model (or a person) can build a
 * rich guidebook without choosing layouts, writing JSON across several files, or writing code for the practice screens.
 *
 *   node lesson.mjs <folder>            builds <folder>/lesson.md (+ lesson.<lang>.md) into <folder>/site/
 *                                       a folder with no lesson.md gets a worked example to edit
 *   node lesson.mjs guide               prints the format (references/lesson-format.md)
 *   options: --site <dir> (where the site goes) · --json (the result as JSON)
 *
 * What the author writes                      What this script decides
 *   # chapter, ## section, a paragraph          ids, chapter numbers, the cover
 *   > narration                                 cues (read aloud, shown beside the content)
 *   - bullets, 1. steps, - [ ] tasks, a table   the layout that fits (48 exist), charts from numbers, table columns
 *   Quiz: + answers                             the quiz
 *   ```practice  (screens and steps as data)    the simulated application, what to highlight next, "Do it for me"
 *   lesson.<lang>.md (same lines, translated)   the other languages, checked line against line
 *
 * It then creates or refreshes the site (scaffold.mjs), writes deck/slides.json, deck/text.<lang>.json and assets/js/sim/labs.js,
 * runs deck-build.mjs, plays every practice from start to end, and prints a numbered list of what to fix, each with the line in
 * lesson.md. Exit code 0 = nothing to fix. It only ever writes into a site it created itself (deck/slides.json says "from": "lesson.md"). */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const skill = (...p) => resolve(here, '..', ...p);
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf('--' + name); return i > -1 ? argv[i + 1] : null; };
const JSON_OUT = argv.includes('--json');
const first = argv.find((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1] === '--site'));
const say = (s) => process.stdout.write(s + '\n');

if (first === 'guide' || argv.includes('--help') || argv.includes('-h')) { say(readFileSync(skill('references', 'lesson-format.md'), 'utf8')); process.exit(0); }
if (!first) { say('usage: node lesson.mjs <folder>     (the folder holds lesson.md; a new folder gets an example)\n       node lesson.mjs guide        (how to write lesson.md)'); process.exit(1); }
const dir = resolve(first), site = resolve(opt('site') || join(dir, 'site')), main = join(dir, 'lesson.md');
if (!existsSync(main)) {
  mkdirSync(dir, { recursive: true });
  copyFileSync(skill('templates', 'lesson', 'lesson.md'), main);
  say('Wrote an example: ' + main + '\n\nNext:\n 1. Replace its content with your own (keep the same kinds of lines). The format: node "' + join(here, 'lesson.mjs') + '" guide\n 2. Run again: node "' + join(here, 'lesson.mjs') + '" "' + dir + '"\n 3. Repeat until it prints RESULT: OK.');
  process.exit(0);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The layouts and the practice player are the same files the site runs: nothing is listed twice.
const LY = (() => { const PF = { util: { h: () => ({}), md: (x) => x, icon: () => ({}), escapeHtml: (x) => x }, t: (k) => k, i18n: { lang: 'en' } }; for (const f of ['layouts.js', 'charts.js']) new Function('window', 'PF', readFileSync(skill('templates', 'deck', 'assets', 'js', 'deck', f), 'utf8'))({ PF }, PF); return PF.deckLayouts; })();
const DECL = (() => { const PF = { util: {}, i18n: { get: () => '' }, sim: { screens: {}, modals: {}, apps: {}, LABS: [], ui: {}, kit: {}, T: (k) => k } }; new Function('window', readFileSync(skill('templates', 'starter', 'assets', 'js', 'sim', 'declared.js'), 'utf8'))({ PF }); return PF.sim.declared; })();
const LAYOUTS = Object.keys(LY.META);

const problems = [], advice = [];
const fix = (file, line, msg) => problems.push({ file, line: line || 0, msg });
const hint = (file, line, msg) => advice.push({ file, line: line || 0, msg });
const plain = (s) => !!slug(s) && !/[^\p{Script=Latin}\p{N}\p{P}\p{Z}\p{S}\p{M}]/u.test(String(s));   // can this title be an address as it is?
const slug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/\p{M}+/gu, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^(.{12,36})(?:-.*)?$/, '$1').slice(0, 36).replace(/-+$/, '');   // whole words, at most 36 characters
const nearest = (word, list) => { const w = String(word).toLowerCase(); const d = (a, b) => { const m = [...Array(a.length + 1)].map((_, i) => [i]); for (let j = 1; j <= b.length; j++) m[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return m[a.length][b.length]; }; return list.map((x) => [d(w, x), x]).sort((a, b) => a[0] - b[0])[0]; };

// ---------------------------------------------------------------------------------------------------------------------------------
// Reading a lesson file.
const MX = (() => { const PF = {}; new Function('window', 'PF', readFileSync(skill('templates', 'starter', 'assets', 'js', 'core', 'motion.js'), 'utf8'))({ PF }, PF); return PF.motion; })();
const DIRECTIVES = { layout: 1, center: 1, centre: 1, axes: 1, note: 1, remember: 1, quiz: 1, why: 1, right: 1, wrong: 1, source: 1, sources: 1, kicker: 1, motion: 1 };
const TONE = [[/^(?:✅|✔️?|☑️?|👍)\s*/u, 'ok'], [/^(?:❌|✖️?|🚫|⛔|👎)\s*/u, 'bad'], [/^(?:⚠️?|❗)\s*/u, 'warn'], [/^(?:⏳|⌛|🕒|🔜)\s*/u, 'wait']];
const NUM = String.raw`([$€£¥]?)(-?\d[\d,]*(?:\.\d+)?)\s?(%|‰|°[CF]?|[a-zA-Zµ×]{1,10})?`;
const AFTER = String.raw`(?=$|\s*[—–:;,(]|\s+-\s|\.\s|\.$)`;
const RE_PAIR = new RegExp('^' + NUM + String.raw`\s*(?:→|->|=>)\s*` + NUM + AFTER), RE_ONE = new RegExp('^' + NUM + AFTER);
const toNum = (s) => Number(String(s).replace(/,/g, ''));
const strip = (s) => String(s).trim().replace(/^\*\*(.+)\*\*$/, '$1');

/** One list item -> a point: { h, t, icon, tone, tag, task, right, stat, v, unit, prefix }. */
function point(raw) {
  let s = String(raw).trim();
  const p = { h: '', t: '' };
  const task = /^\[( |x|X|✓)?\]\s+/.exec(s);
  if (task) { p.task = true; p.right = !!(task[1] && task[1].trim()); s = s.slice(task[0].length); }
  for (const [re, tone] of TONE) { const m = re.exec(s); if (m) { p.tone = tone; s = s.slice(m[0].length); break; } }
  const tag = /^\[([^\]]{2,28})\]\s+/.exec(s);
  if (tag) { p.tag = tag[1].trim(); s = s.slice(tag[0].length); }
  const ico = /^(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*)\s*/u.exec(s);
  if (ico && !/^[#*\d©®™]/.test(ico[1])) { p.icon = ico[1]; s = s.slice(ico[0].length); }
  let m = /^\*\*(.+?)\*\*\s*(?:[:：=—–-]\s*)?(.*)$/s.exec(s);
  if (m) { p.h = m[1].trim().replace(/[:：]$/, ''); p.t = m[2].trim(); }
  else if ((m = /^(.{1,60}?)(?::\s+|：\s*|\s+[—–]\s+|\s+-\s+|\s+=\s+)(.+)$/s.exec(s)) && !/^https?$/i.test(m[1])) { p.h = m[1].trim(); p.t = m[2].trim(); }
  else p.h = s;
  const pair = RE_PAIR.exec(p.t), one = !pair && RE_ONE.exec(p.t);
  if (pair) { p.stat = pair[0].trim(); p.v = [toNum(pair[2]), toNum(pair[5])]; p.prefix = pair[4] || pair[1] || ''; p.unit = pair[6] || pair[3] || ''; }
  else if (one) { p.stat = one[0].trim(); p.v = toNum(one[2]); p.prefix = one[1] || ''; p.unit = one[3] || ''; }
  if (p.stat) p.t = p.t.slice(p.stat.length).replace(/^\s*(?:[—–:;,.]|-\s)\s*/, '').trim();
  return p;
}
const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());

/**
 * Brackets that do not pair, mended by the indent of the lines: a small model loses count on a long line, but it indents well.
 * What earlier lines opened at this depth or deeper is closed before a line that is not deeper begins; on a line, a closer
 * closes what that line opened (with the right bracket), and one closer too many is dropped. Null when nothing was changed.
 */
function mend(src) {
  const stack = [], res = [], closer = (o) => (o.c === '{' ? '}' : ']');
  let first = -1, last = -1;
  const note = (r) => { if (first < 0) first = r; };
  src.split('\n').forEach((line, r) => {
    if (!line.trim()) { res.push(line); return; }
    const n = line.length - line.trimStart().length, lead = line.trim()[0], closes = lead === '}' || lead === ']';
    let add = '';
    while (stack.length && stack[stack.length - 1].r < r && (closes ? stack[stack.length - 1].n > n : stack[stack.length - 1].n >= n)) add += closer(stack.pop());
    if (add && last >= 0) { res[last] = res[last].replace(/(,?)(\s*)$/, add + '$1$2'); note(last); }
    let o = '', inq = false;
    for (let k = 0; k < line.length; k++) {
      const c = line[k];
      if (inq) { o += c; if (c === '\\') { o += line[k + 1] || ''; k++; } else if (c === '"') inq = false; continue; }
      if (c === '"') { inq = true; o += c; } else if (c === '{' || c === '[') { stack.push({ c, r, n }); o += c; } else if (c === '}' || c === ']') {
        const top = stack[stack.length - 1], leading = !/[^}\]\s]/.test(o);
        if (!top || (top.r < r && !leading)) { note(r); continue; }
        stack.pop(); if (closer(top) !== c) note(r); o += closer(top);
      } else o += c;
    }
    res.push(o); last = res.length - 1;
  });
  if (stack.length && last >= 0) { let add = ''; while (stack.length) add += closer(stack.pop()); res[last] += add; note(last); }
  return first < 0 ? null : { text: res.join('\n').replace(/,(\s*[}\]])/g, '$1'), row: first };
}

/** Tolerant JSON for a practice block: comments, trailing commas, curly quotes, unquoted keys, brackets that do not pair. */
function relaxed(src, asWritten) {
  let out = '', i = 0, q = null;
  const s = src.replace(/[“”]/g, '"');
  while (i < s.length) {
    const c = s[i];
    if (q) {
      // A backslash that starts no JSON escape (a formula like $\le$, a Windows path) is meant as a backslash.
      if (c === '\\') { const nx = s[i + 1] || ''; out += ('"\\/bfnrtu'.includes(nx) && nx ? '\\' : '\\\\') + nx; i += 2; continue; }
      out += c; if (c === q) q = null; i++; continue;
    }
    if (c === '"') { q = c; out += c; i++; continue; }
    if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; continue; }
    if (c === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); const cut = s.slice(i, e < 0 ? s.length : e + 2); out += cut.replace(/[^\n]/g, ''); i += cut.length; continue; }
    out += c; i++;
  }
  out = out.replace(/,(\s*[}\]])/g, '$1').replace(/([{,]\s*)([A-Za-z_][\w-]*)(\s*:)/g, '$1"$2"$3');
  try { return { value: JSON.parse(out) }; } catch (e) {
    const at = /position (\d+)/.exec(e.message), pos = at ? +at[1] : -1;
    const row = pos < 0 ? 0 : out.slice(0, pos).split('\n').length - 1;
    const m = asWritten ? null : mend(out);
    if (m) { try { return { value: JSON.parse(m.text), mended: m.row }; } catch (e2) { /* not mended: say what is wrong */ } }
    // Brackets that do not pair are the usual cause, and "broken here" does not help to find them: name the pair.
    const open = [];
    for (let k = 0, inq = false; k < out.length; k++) {
      const c = out[k];
      if (inq) { if (c === '\\') k++; else if (c === '"') inq = false; continue; }
      if (c === '"') inq = true;
      else if (c === '{' || c === '[') open.push({ c, k });
      else if (c === '}' || c === ']') {
        const top = open.pop(), want = top ? (top.c === '{' ? '}' : ']') : null;
        if (want === c) continue;
        const r = out.slice(0, k).split('\n').length - 1, cut = (p) => out.slice(Math.max(0, p - 30), p + 1).replace(/\s+/g, ' ').trim();
        return { error: top ? 'the brackets do not pair: this ' + c + ' (after: ' + cut(k - 1) + ' ) closes the ' + top.c + ' opened at: ' + cut(top.k) + ' — that one needs ' + want + '. Count the brackets of this part again; every { ends with } and every [ ends with ]' : 'there is one ' + c + ' too many here (after: ' + cut(k - 1) + ' ): delete it', row: r, near: (out.split('\n')[r] || '').trim().slice(0, 80) };
      }
    }
    const what =/Unexpected end/.test(e.message) ? 'the block ends too early: a } or ] is missing' : /Unexpected token|Expected|Unexpected string|Bad control/.test(e.message) ? 'JSON is broken here (often a missing comma at the end of the line above, or a missing quote)' : e.message;
    return { error: what, row, near: (out.split('\n')[row] || '').trim().slice(0, 80) };
  }
}

function parse(file, levels) {
  const name = basename(file), L = readFileSync(file, 'utf8').replace(/^﻿/, '').split(/\r?\n/);
  const doc = { file: name, meta: {}, title: null, cover: { cues: [], lead: '', line: 1 }, slides: [] };
  // A chat answer saved as it came: the whole file inside one ``` fence. Those two lines are not part of the lesson (kept as empty lines, so line numbers stay true).
  let i = Math.max(0, L.findIndex((x) => x.trim()));
  if (/^\s*(```+|~~~+)\s*(markdown|md|yaml|text)?\s*$/i.test(L[i] || '') && /^(---\s*$|#{1,3}\s)/.test(L[i + 1] || '')) {
    L[i] = ''; i++;
    let e = L.length - 1; while (e > i && !L[e].trim()) e--;
    let inner = 0; for (let k = i; k < e; k++) if (/^\s*(```|~~~)/.test(L[k])) inner++;
    if (/^\s*(```+|~~~+)\s*$/.test(L[e]) && inner % 2 === 0) L[e] = '';
  }
  if (/^---\s*$/.test(L[i] || '')) { for (i = i + 1; i < L.length && !/^---\s*$/.test(L[i]); i++) { const m = /^\s*([A-Za-z]+)\s*[:：]\s*(.*)$/.exec(L[i]); if (m) doc.meta[m[1].toLowerCase()] = m[2].trim().replace(/^["']|["']$/g, ''); } i++; }
  const body = i;
  // Which heading level is what: "# title / ## chapter / ### section" and "# chapter / ## section" are both common.
  const heads = []; { let fence = false; for (let k = body; k < L.length; k++) { if (/^\s*(```|~~~)/.test(L[k])) fence = !fence; const m = !fence && /^(#{1,6})\s+\S/.exec(L[k]); if (m) heads.push(m[1].length); } }
  // A single "#" at the top is the name of the lesson only when the file does not give one in "title:". A translation uses the levels of lesson.md.
  const has = (n) => heads.includes(n), titleH1 = levels ? levels.titleH1 : !doc.meta.title && heads.filter((x) => x === 1).length === 1 && heads[0] === 1 && has(2);
  const chap = levels ? levels.chap : titleH1 ? (has(3) ? 2 : 0) : has(2) ? 1 : 0, sec = levels ? levels.sec : titleH1 ? (has(3) ? 3 : 2) : has(2) ? 2 : 1;
  doc.levels = { titleH1, chap, sec };

  let cur = doc.cover, kind = 'cover', para = [], paraLine = 0, cue = [], cueLine = 0, list = null, item = null, table = null, mode = null, open = null;
  const endCue = () => { if (cue.length) { cur.cues = cur.cues || []; cur.cues.push({ text: cue.join(' ').trim(), line: cueLine }); cue = []; } };
  const endPara = () => {
    if (!para.length) return;
    const text = para.join(' ').trim(); para = [];
    if (open) { open.t = (open.t ? open.t + ' ' : '') + text; return; }
    if (!cur.lead) { cur.lead = text; cur.leadLine = paraLine; return; }
    if (kind === 'chapter') { hint(name, paraLine, 'a chapter shows one sentence under its title; this paragraph is not shown. Move it into a section (## …)'); return; }
    (cur.cues = cur.cues || []).push({ text, line: paraLine });
  };
  const endBlocks = () => { endPara(); endCue(); list = null; item = null; table = null; };
  const block = (b) => { if (kind !== 'section') return null; if (cur.pendingLayout) { b.layout = cur.pendingLayout; cur.pendingLayout = null; } cur.blocks.push(b); return b; };

  for (i = body; i < L.length; i++) {
    const raw = L[i], line = i + 1, t = raw.trim();
    if (/^<!--/.test(t)) { while (i < L.length && !/-->/.test(L[i])) i++; continue; }   // a comment for the author
    const fence =/^\s*(```+|~~~+)\s*([\w-]*)/.exec(raw);
    if (fence) {
      endBlocks(); open = null;
      let k = i + 1; const buf = [];
      const named = /^practice$/i.test(fence[2]), dataTag = /^(json[c5]?|js|javascript)?$/i.test(fence[2]);
      const glued = named || dataTag ? new RegExp('^(.*[}\\]])\\s*' + fence[1][0] + '{3,}\\s*$') : null;
      while (k < L.length && !new RegExp('^\\s*' + fence[1][0] + '{3,}\\s*$').test(L[k])) {
        const g = glued && glued.exec(L[k]);   // the closing fence written on the last line of the block: "}```"
        if (g) { buf.push(g[1]); break; }
        buf.push(L[k++]);
      }
      if (k >= L.length && !fence[2] && !buf.join('').trim()) continue;
      const isP = named || (dataTag && /"steps"\s*:/.test(buf.join('\n')) && /"screens"\s*:/.test(buf.join('\n')));
      if (isP && !named) hint(name, line, 'this ```' + (fence[2] || '') + ' block holds a practice, so it was read as one. Write ```practice on this line');   // a stray fence at the very end closes nothing and hides nothing
      if (k >= L.length) {
        let end = -1;
        if (isP) for (let n = 1; n <= buf.length && end < 0; n++) { if (/\}\s*$/.test(buf[n - 1]) && !relaxed(buf.slice(0, n).join('\n'), true).error) end = n; }
        if (end < 0 && isP) for (let n = buf.length; n >= 1 && end < 0; n--) if (/^\}\s*$/.test(buf[n - 1])) end = n;
        if (end < 0) fix(name, line, 'this ``` block is never closed: add a line with only ``` after it');
        else { hint(name, line + end, 'the ```practice block is not closed: add a line with only ``` after this line (it was read as if it were there)'); buf.length = end; k = i + end; }
      }
      if (isP) { if (kind !== 'section') fix(name, line, 'a ```practice block belongs inside a section (after a ## heading)'); else if (cur.practice) fix(name, line, 'one practice per section: put this one in its own section'); else cur.practice = { line, src: buf.join('\n') }; }
      else hint(name, line, 'only ```practice blocks are read; this ```' + (fence[2] || '') + ' block is not shown. Write its content as text or bullets');
      i = k; continue;
    }
    const hd = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(raw);
    if (hd) {
      endBlocks(); open = null; mode = null;
      const lvl = hd[1].length, idm = /\s*\{#([\w-]+)\}\s*$/.exec(hd[2]), title = strip(idm ? hd[2].slice(0, idm.index) : hd[2]);
      if (titleH1 && lvl === 1) { doc.title = title; doc.cover.line = line; cur = doc.cover; kind = 'cover'; }
      else if (lvl === chap) { cur = { type: 'chapter', line, title, id: idm && idm[1], lead: '' }; kind = 'chapter'; doc.slides.push(cur); }
      else if (lvl === sec || (lvl < sec && !chap)) { cur = { type: 'section', line, title, id: idm && idm[1], lead: '', cues: [], blocks: [], media: [], links: [] }; kind = 'section'; doc.slides.push(cur); }
      else if (kind === 'section') {   // a deeper heading with a paragraph under it is a point
        const last = cur.blocks[cur.blocks.length - 1], b = last && last.kind === 'list' && last.heads ? last : block({ kind: 'list', line, heads: true, items: [] });
        open = { line, h: title, t: '', pre: true }; b.items.push(open);
      } else hint(name, line, 'this heading is not inside a section, so it is not shown');
      continue;
    }
    if (!t) { endPara(); endCue(); item = null; continue; }
    if (/^>/.test(t)) { endPara(); open = null; list = null; table = null; const body2 = t.replace(/^>\s?/, '').trim(); if (!body2) endCue(); else { if (!cue.length) cueLine = line; cue.push(body2); } continue; }
    endCue();
    if (/^\|.*\|\s*$/.test(t)) {
      endPara(); open = null; list = null;
      if (/^\|[\s:|-]+\|$/.test(t)) continue;
      if (!table) { table = block({ kind: 'table', line, header: cells(t), rows: [] }); if (!table) { hint(name, line, 'a table belongs inside a section'); table = { rows: [], header: [] }; } }
      else table.rows.push({ line, cells: cells(t) });
      continue;
    }
    table = null;
    const li = /^(\s*)([-*+•]|\d+[.)])\s+(.*)$/.exec(raw);
    if (li) {
      endPara(); open = null;
      const ordered = /\d/.test(li[2]), indent = li[1].replace(/\t/g, '  ').length;
      if (item && indent >= 2 && list) { item.sub.push(li[3].trim()); continue; }
      if (mode === 'sources') { const m = /\[([^\]]+)\]\(([^)\s]+)\)/.exec(li[3]) || /()(https?:\S+)/.exec(li[3]); if (m && kind === 'section') cur.links.push({ url: m[2], t: m[1] || m[2] }); else hint(name, line, 'a source is written [name](https://…)'); continue; }
      if (mode === 'quiz' && cur.quiz) { const p = point(li[3]); cur.quiz.opts.push({ text: [p.h, p.t].filter(Boolean).join(': '), right: !!p.right, line }); continue; }
      if (!list || list.ordered !== ordered) { list = block({ kind: 'list', line, ordered, items: [] }); if (!list) { hint(name, line, 'a list belongs inside a section (after a ## heading)'); list = { items: [], ordered }; } }
      item = { line, raw: li[3].trim(), sub: [] }; list.items.push(item);
      continue;
    }
    if (item && list && /^\s{2,}\S/.test(raw)) { item.raw += ' ' + t; continue; }   // a wrapped line of the item above
    const dv = /^([A-Za-z]{3,9})\s*[:：]\s*(.*)$/.exec(t), key = dv && DIRECTIVES[dv[1].toLowerCase()] ? dv[1].toLowerCase() : null;
    const img = /^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/.exec(t);
    if (key || img) { endPara(); open = null; list = null; item = null; mode = null; }
    if (img) { if (kind === 'section') cur.media.push({ src: img[2], alt: img[1], line }); else hint(name, line, 'a picture belongs inside a section'); continue; }
    if (key) {
      const v = dv[2].trim();
      if (kind !== 'section' && key !== 'kicker') { hint(name, line, '"' + dv[1] + ':" belongs inside a section'); continue; }
      if (key === 'layout') cur.pendingLayout = { line, words: v.split(/[\s,]+/).filter(Boolean) };
      else if (key === 'center' || key === 'centre') cur.center = v;
      else if (key === 'axes') cur.axes = { line, v };
      else if (key === 'note' || key === 'remember') cur.note = v;
      else if (key === 'kicker') cur.kicker = v;
      else if (key === 'motion') { const w = v.toLowerCase(); if (MX.SECTION[w]) cur.motion = w; else hint(name, line, 'there is no motion "' + v + '". Delete this line to let the layout choose, or write one of: ' + Object.keys(MX.SECTION).join(', ')); }
      else if (key === 'quiz') { if (cur.quiz) fix(name, line, 'one quiz per section: put this one in its own section'); else cur.quiz = { line, q: v, opts: [] }; mode = 'quiz'; }
      else if (key === 'why' || key === 'right' || key === 'wrong') { if (cur.quiz) { cur.quiz[key] = v; mode = 'quiz'; } else hint(name, line, '"' + dv[1] + ':" follows a "Quiz:" line'); }
      else if (key === 'source' || key === 'sources') { const m = /\[([^\]]+)\]\(([^)\s]+)\)/.exec(v); if (m) cur.links.push({ url: m[2], t: m[1] }); mode = 'sources'; }
      continue;
    }
    list = null; item = null; mode = null;
    if (!para.length) paraLine = line;
    para.push(t);
  }
  endBlocks();
  doc.slides.forEach((s) => { if (s.pendingLayout && s.blocks && s.blocks.length && !s.blocks[s.blocks.length - 1].layout) s.blocks[s.blocks.length - 1].layout = s.pendingLayout; });
  return doc;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// From a parsed section to the slide (structure) and its text.
const CHART_WORDS = { log: 1, whole: 1, pct: 1, xy: 1, sort: 1 };
const NUMERIC_TABLE = { heatmap: 1, stacked: 1, dumbbell: 1, scatter: 1, gantt: 1, line: 1, bars: 1, columns: 1, meters: 1, diverging: 1, areas: 1, segments: 1, waffle: 1, spectrum: 1 };
const len = (tp) => (tp.length ? tp.reduce((a, t) => a + String(t.t || '').length, 0) / tp.length : 0);

/** The points of one block (a list or a table): structure, text, the layout it asks for or the one that fits. */
function blockPoints(b, file, lead) {
  const ps = [], tp = [], out = { ps, tp, layout: null, chart: null, cols: null, series: null, auto: true };
  const want = b.layout && b.layout.words[0] ? b.layout.words[0].toLowerCase() : null;
  if (want) {
    if (LY.META[want]) { out.layout = want; out.auto = false; }
    else { const [d, guess] = nearest(want, LAYOUTS); hint(file, b.layout.line, 'there is no layout "' + want + '", so one was chosen for you. Delete this line' + (d <= 2 ? ', or write "' + guess + '"' : '') + '. The names: ' + LAYOUTS.join(', ')); }
    const ch = {}; b.layout.words.slice(1).forEach((w) => { const kv = /^(\w+)=(.+)$/.exec(w); if (kv) ch[kv[1]] = /^-?\d+(\.\d+)?$/.test(kv[2]) ? +kv[2] : kv[2]; else if (CHART_WORDS[w.toLowerCase()]) ch[w.toLowerCase()] = true; });
    if (Object.keys(ch).length) out.chart = ch;
  }
  if (b.kind === 'table') {
    const n = b.header.length - 1, numeric = out.layout && NUMERIC_TABLE[out.layout] && b.rows.every((r) => r.cells.slice(1).every((c) => RE_ONE.test(c)));
    if (n < 1) { fix(file, b.line, 'a table needs at least two columns: the item, then what is said about it'); return out; }
    b.rows.forEach((r) => {
      if (r.cells.length !== b.header.length) fix(file, r.line, 'this table row has ' + r.cells.length + ' cells, the heading row has ' + b.header.length);
      const rest = r.cells.slice(1, b.header.length), h = strip(r.cells[0] || '');
      const ico = /^(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*)\s*/u.exec(h), P = {}, T = { h: ico ? h.slice(ico[0].length) : h };
      if (ico) P.icon = ico[1];
      if (numeric) { const vs = rest.map((c) => toNum(RE_ONE.exec(c)[2])); P.v = vs.length === 1 ? vs[0] : vs; if (vs.length === 1) P.stat = rest[0]; }
      else if (n === 1) T.t = rest[0] || ''; else T.c = rest.map((c) => c || '');
      P.line = r.line; ps.push(P); tp.push(T);
    });
    if (numeric) { if (n > 1) out.series = b.header.slice(1); if (out.layout === 'heatmap') out.cols = b.header.slice(1); const u = RE_ONE.exec(b.rows[0].cells[1]); if (u && (u[3] || u[1])) out.chart = Object.assign({ unit: u[3] || undefined, prefix: u[1] || undefined }, out.chart); }
    else if (n > 1) { out.cols = b.header.slice(1); out.head = b.header.slice(0); }
    if (!out.layout) out.layout = n === 1 ? 'defs' : 'compare';
    if (out.layout === 'compare' && out.cols) out.cols = b.header.slice(0);   // a comparison table names every column, the first one too   // a table stays a table ("Layout: pairs" draws two columns as give → get)
    return out;
  }
  const pts = b.items.map((it) => { const p = it.pre ? { h: it.h, t: it.t } : point(it.raw); if (it.sub && it.sub.length) p.t = [p.t, it.sub.join(' · ')].filter(Boolean).join(' '); p.line = it.line; return p; });
  // The same headings again and again ("Type / Days / Proof", three times over): a table written as bullets. It is shown as the table it is.
  if (pts.length >= 4 && (!LY.META[want] || pts.length < LY.META[want].n[0] || pts.length > LY.META[want].n[1])) {   // also when a layout was asked for that does not take this many points
    const hs = pts.map((p) => String(p.h || '').toLowerCase()), per = hs.indexOf(hs[0], 1);
    if (per >= 2 && pts.length % per === 0 && new Set(hs.slice(0, per)).size === per && hs.every((h, i) => h && h === hs[i % per]) && pts.every((p) => (p.stat || p.t) && !p.task)) {
      const rows = []; for (let i = 0; i < pts.length; i += per) rows.push({ cells: pts.slice(i, i + per).map((p) => [p.stat, p.t].filter(Boolean).join(' ')), line: pts[i].line });
      hint(file, pts[0].line, 'this list repeats the same ' + per + ' headings ' + rows.length + ' times, so it is shown as a table. To write it as one, start with the row | ' + pts.slice(0, per).map((p) => p.h).join(' | ') + ' |');
      return blockPoints({ kind: 'table', header: pts.slice(0, per).map((p) => p.h), rows, line: b.line, layout: b.layout }, file, lead);
    }
  }
  const allV = pts.length > 1 && pts.every((p) => p.v !== undefined), pairs = allV && pts.every((p) => Array.isArray(p.v)), singles = allV && pts.every((p) => !Array.isArray(p.v));
  const same = (k) => pts.every((p) => (p[k] || '') === (pts[0][k] || ''));
  const plot = (pairs || singles) && same('unit') && same('prefix');
  pts.forEach((p) => {
    const P = { line: p.line }, T = { h: p.h };
    if (p.icon) P.icon = p.icon; if (p.tone) P.tone = p.tone; if (p.stat) P.stat = p.stat; if (plot) P.v = p.v;
    if (p.t) T.t = p.t; if (p.tag) T.tag = p.tag;
    if (!p.h) fix(file, p.line, 'this point is empty');
    else if (p.h.length > 90 && !p.t) hint(file, p.line, 'give this point a short heading: - **Heading**: the explanation');
    ps.push(P); tp.push(T);
  });
  if (plot && (pts[0].unit || pts[0].prefix)) out.chart = Object.assign({ unit: pts[0].unit || undefined, prefix: pts[0].prefix || undefined }, out.chart);
  if (out.layout) return out;
  const n = ps.length;
  if (pts.every((p) => p.task)) out.layout = 'checklist';
  else if (b.ordered && plot && singles) out.layout = 'columns';
  else if (b.ordered && !plot) out.layout = n < 3 ? 'numbered' : n <= 6 && len(tp) < 70 ? 'flow' : n <= 9 ? 'steps' : 'list';
  return out;   // anything else is picked from the shape of the data once the whole section is known
}

/** What a layout that was asked for misses in this list, in words (null = it fits). The same checks as fits() in deck-build.mjs. */
function lacks(name, ps, tps, s, en) {
  const m = LY.META[name], num = (x) => typeof x === 'number' && isFinite(x);
  if (!m) return null;
  if (ps.length < m.n[0] || ps.length > m.n[1]) return 'takes ' + (m.n[0] === m.n[1] ? m.n[0] : m.n[0] + ' to ' + m.n[1]) + ' points and this list has ' + ps.length;
  const need = { v: () => ps.every((p) => num(p.v) || (Array.isArray(p.v) && p.v.every(num))) || 'a number in every point', v2: () => ps.every((p) => Array.isArray(p.v) && p.v.length === 2 && p.v.every(num)) || 'two numbers in every point', vs: () => ps.every((p) => Array.isArray(p.v) && p.v.length >= 2 && p.v.every(num)) || 'a row of numbers in every point',
    stat: () => ps.every((p) => p.stat || num(p.v)) || 'a figure in every point', tone: () => ps.some((p) => p.tone) || 'points marked good or bad', at: () => ps.some((p) => p.at) || 'a position on the picture for the points', media: () => (s.media || []).length > 0 || 'a picture',
    tag: () => tps.every((t) => t && t.tag) || 'a tag on every point', c: () => tps.every((t) => t && Array.isArray(t.c) && t.c.length) || 'a table (rows with | cells |)', cols: () => Array.isArray(en.cols) || 'a table with a header row', axes: () => !!en.axes || 'two named axes', center: () => !!en.center || 'a centre' };
  const miss = (m.need || []).map((k) => (need[k] ? need[k]() : true)).filter((r) => r !== true);
  return miss.length ? 'needs ' + [...new Set(miss)].join(' and ') : null;
}

function practice(sec, file, labs, sim, n) {
  const p = sec.practice, r = relaxed(p.src);
  if (r.error) { fix(file, p.line + 1 + r.row, 'practice block: ' + r.error + (r.near ? ' (near: ' + r.near + ')' : '')); return null; }
  const raw = r.value;
  if (r.mended != null) hint(file, p.line + 1 + r.mended, 'practice block: the brackets { } [ ] did not pair around this line, so they were set by the indent of the lines. Look at the practice in the browser; if a screen misses a part, count the brackets of this line again');
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { fix(file, p.line, 'a practice block is one JSON object: { "title": …, "window": …, "screens": …, "steps": … }'); return null; }
  raw.id = /^[A-Za-z][\w-]*$/.test(String(raw.id || '')) ? raw.id : ((plain(raw.title || '') ? slug(raw.title).replace(/^[^a-z]+/, '') : '') || (sec.sid && !/^section(-\d+)?$/.test(sec.sid) ? sec.sid.replace(/^[^a-z]+/, '') + '-practice' : '') || slug(raw.title || '').replace(/^[^a-z]+/, '') || 'practice') + (labs.some((l) => l.id === slug(raw.title || '')) ? '-' + n : '');
  if (labs.some((l) => l.id === raw.id)) raw.id += '-' + n;
  const { def, errors, text } = DECL.normalize(raw);
  // Point at the line of the step or the label the message is about, not at the top of the block.
  const src = p.src.split('\n'), lineOfText = (needle) => { const k = needle ? src.findIndex((l) => l.includes(needle)) : -1; return k < 0 ? p.line : p.line + 1 + k; };
  const at = (e) => { const st = /^step (\d+)/.exec(e), step = st && Array.isArray(raw.steps) ? raw.steps[+st[1] - 1] : null, q = /"([^"]+)"/.exec(e); const keys = step ? [step.title, step.say, step.click, step.set, step.type, step.choose, step.run, step.ask].filter((x) => typeof x === 'string' && x) : []; for (const k of keys) { const n = lineOfText(JSON.stringify(k).slice(1, -1)); if (n !== p.line) return n; } return q ? lineOfText(q[1]) : p.line; };
  const notes = []; let played = []; try { played = DECL.play(def, notes); } catch (e) { played = []; }
  notes.forEach((e) => hint(file, at(e), 'practice "' + raw.id + '": ' + e));
  [...errors, ...played].forEach((e) => fix(file, at(e), 'practice "' + raw.id + '": ' + e));
  labs.push(raw); sim.labs[raw.id] = text;
  return { id: raw.id, def, text };
}
const QUIZ = { en: ['Correct.', 'Not quite. Try again.'], 'zh-Hant': ['答對了。', '不太對,再試一次。'], 'zh-Hans': ['答对了。', '不太对,再试一次。'], ja: ['正解です。', '惜しい。もう一度どうぞ。'], ko: ['정답입니다.', '아쉬워요. 다시 해 보세요.'], de: ['Richtig.', 'Nicht ganz. Versuchen Sie es noch einmal.'], fr: ['Correct.', 'Pas tout à fait. Réessayez.'], es: ['Correcto.', 'No del todo. Inténtalo de nuevo.'] };

/** Everything a language file says about one section, in the shape of deck/text.<lang>.json. `en` = the English build when this is a translation. */
function section(sec, file, lang, st) {
  const slide = { id: null, points: [] }, text = { title: sec.title }, built = sec.blocks.map((b) => blockPoints(b, file, sec.lead));
  if (sec.lead) text.lead = sec.lead;
  if (sec.note) text.note = sec.note;
  text.points = built.flatMap((b) => b.tp);
  slide.points = built.flatMap((b) => b.ps);
  text.cues = sec.cues.map((c) => c.text);
  // No narration, but a sentence under the heading: that sentence is read aloud, so the section is not silent, and the author is told.
  if (!text.cues.length) {
    const pt = sec.practice && /"title"\s*:\s*"((?:[^"\\]|\\.)+)"/.exec(sec.practice.src);
    const said = [[sec.lead, 'the sentence under its heading'], [sec.quiz && sec.quiz.q, 'the question of its quiz'], [pt && pt[1], 'the title of its practice'], [sec.title, 'its heading']].find((x) => x[0] && String(x[0]).trim() && String(x[0]).length <= 260);
    if (said) { text.cues = [String(said[0]).trim().split('**').join('')]; hint(file, sec.line, 'section "' + sec.title + '" has no narration, so ' + said[1] + ' is read aloud. Add a paragraph that starts with "> " and explains the section in one or two spoken sentences'); }
  }
  sec.cues.forEach((c) => { if (c.text.length > 260) fix(file, c.line, 'this narration paragraph has ' + c.text.length + ' characters. Split it into two paragraphs (each starts with ">", with an empty ">" line between them); 260 is the limit for a subtitle'); });
  const cols = built.filter((b) => b.cols); if (cols.length > 1) fix(file, sec.blocks[sec.blocks.indexOf(sec.blocks.filter((b) => b.kind === 'table')[1])].line, 'one table per section: put the second table in its own section');
  if (cols[0]) { text.cols = cols[0].cols; if (cols[0].head) Object.defineProperty(text, 'head', { value: cols[0].head }); }
  const series = built.find((b) => b.series); if (series) text.chart = { series: series.series };
  if (sec.center) text.center = sec.center;
  if (sec.axes) { const parts = sec.axes.v.split(/\s*[;/]\s*/).map((x) => x.split(/\s*\|\s*/).map((y) => y.trim()).filter(Boolean)); if (!parts[0] || parts[0].length !== 2) fix(file, sec.axes.line, 'write the two ends of each axis: Axes: low | high ; few | many'); else text.axes = Object.assign({ x: parts[0] }, parts[1] && parts[1].length === 2 ? { y: parts[1] } : {}); }
  if (sec.quiz) {
    const q = sec.quiz, right = q.opts.map((o, i) => (o.right ? i : -1)).filter((i) => i >= 0), d = QUIZ[lang] || QUIZ.en;
    if (q.opts.length < 2) fix(file, q.line, 'a quiz needs its answers on the next lines: "- [x] the right answer" and "- [ ] a wrong answer"');
    else if (right.length !== 1) fix(file, q.line, 'mark exactly one right answer with [x] (this quiz has ' + right.length + ')');
    slide.widget = { kind: 'quiz', correct: right[0] || 0 };
    text.w = { q: q.q, opts: q.opts.map((o) => o.text), ok: q.right || d[0], wrong: q.wrong || d[1] }; if (q.why) text.w.why = q.why;
  }
  return { slide, text, built };
}

// ---------------------------------------------------------------------------------------------------------------------------------
const en = parse(main);
const title = en.meta.title || en.title;
if (!title) fix('lesson.md', 1, 'the lesson has no title. Start the file with:\n---\ntitle: The name of the lesson\n---');
// The language of lesson.md is the first one in "languages:" (English when the line is missing). The writing system of the file is
// read as well, so a lesson written in Chinese, Japanese or Korean is built in that language even when the line forgets to say so.
const listed = [...new Set(String(en.meta.languages || en.meta.language || en.meta.langs || '').split(/[\s,]+/).filter(Boolean))];
const fam = (l) => (/^zh/.test(l) ? 'han' : l === 'ja' ? 'ja' : l === 'ko' ? 'ko' : 'latin');
const seen = (() => {
  const body = readFileSync(main, 'utf8').replace(/^﻿?\s*(```+|~~~+)[a-z]*[ \t]*\r?\n(?=---|#)/i, '').replace(/^﻿?---[\s\S]*?\n---/, '').replace(/```[\s\S]*?```/g, ''), n = (re) => (body.match(re) || []).length;
  const han = n(/[一-鿿]/g), kana = n(/[぀-ヿ]/g), hangul = n(/[가-힯]/g), cjk = han + kana + hangul;
  if (cjk < 12 || cjk < n(/[A-Za-z]/g) * 0.4) { const words = body.toLowerCase().match(/[a-z']+/g) || []; return { fam: 'latin', guess: 'en', english: words.filter((w) => /^(the|and|of|to|is|are|that|with|for|you)$/.test(w)).length >= words.length * 0.06 }; }
  if (hangul > han && hangul > kana) return { fam: 'ko', guess: 'ko' };
  if (kana >= cjk * 0.08) return { fam: 'ja', guess: 'ja' };
  const trad = n(/[這個們為說學會對時從還沒與於來國過發經點麼樣實問題應關動機體種現開進電話後請變讓選擇設檔視記錄確認網頁碼裡]/g), simp = n(/[这个们为说学会对时从还没与于来国过发经点么样实问题应关动机体种现开进电话后请变让选择设档视记录确认网页码里]/g);
  return { fam: 'han', guess: simp > trad ? 'zh-Hans' : 'zh-Hant' };
})();
let SRC = listed[0] || seen.guess;
if (listed.length && fam(listed[0]) !== seen.fam) SRC = listed.find((l) => fam(l) === seen.fam) || seen.guess;
else if (listed.length && listed[0] !== 'en' && seen.english) SRC = 'en';
const langs = [...new Set([SRC, ...listed])], fileOf = (lang) => (lang === SRC ? 'lesson.md' : 'lesson.' + lang + '.md');
if (SRC !== (listed[0] || 'en')) hint('lesson.md', 1, 'lesson.md is written in "' + SRC + '", so that is the first language of the site. Say so at the top of the file:  languages: ' + langs.join(', '));
langs.filter((l) => !existsSync(skill('templates', 'deck-ui', l + '.json'))).forEach((l) => hint('lesson.md', 1, 'the buttons and menus of the site ("Next", "Hint", "Settings") have no "' + l + '" text, so they stay in English in that language. They exist for: en, zh-Hant, zh-Hans, ja, ko, de, fr, es'));
if (!en.slides.some((s) => s.type === 'section')) fix('lesson.md', 1, 'no section found. A section starts with a heading line, e.g. "## What a strong password is", followed by a paragraph, "> narration" and "- bullets"');

const slides = [], T = { [SRC]: { site: { title: title || '', tagline: en.meta.tagline || '' }, sim: { labs: {} } } }, labs = [], lineOf = { [SRC]: {} }, ids = new Set(), index = [];
const uid = (want, fallback) => { let id = slug(want) || fallback; if (/^\d/.test(id)) id = 's-' + id; let k = 2, out = id; while (ids.has(out) || ['site', 'ui', 'wg', 'sim', 'cover'].includes(out)) out = id + '-' + k++; ids.add(out); return out; };
// Cover
slides.push({ id: 'cover', layout: 'cover', points: [] });
T[SRC].cover = Object.assign({ title: title || '' }, en.meta.tagline || en.cover.lead ? { lead: en.meta.tagline || en.cover.lead } : {}, en.meta.kicker ? { kicker: en.meta.kicker } : {}, { points: [], cues: [...(en.meta.tagline && en.cover.lead ? [en.cover.lead] : []), ...en.cover.cues.map((c) => c.text)] });
lineOf[SRC].cover = en.cover.line;
let chapNo = 0, prevLayout = null, practices = 0;
// A heading in letters an address cannot hold (Chinese, Japanese…) takes its address from the same heading of a translation in Latin letters, English first.
const names = (() => {
  const lang = ['en', ...langs].find((l) => l !== SRC && langs.includes(l) && fam(l) === 'latin' && existsSync(join(dir, 'lesson.' + l + '.md')));
  if (!lang) return [];
  const L = readFileSync(join(dir, 'lesson.' + lang + '.md'), 'utf8').replace(/^﻿/, '').split(/\r?\n/), { titleH1, chap, sec } = en.levels, out = [];
  let i = 0, fence = false;
  if (/^---\s*$/.test(L[0] || '')) { for (i = 1; i < L.length && !/^---\s*$/.test(L[i]); i++); i++; }
  for (; i < L.length; i++) {
    if (/^\s*(```|~~~)/.test(L[i])) fence = !fence;
    const m = !fence && /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(L[i]), lvl = m ? m[1].length : 0;
    if (m && !(titleH1 && lvl === 1) && (lvl === chap || lvl === sec || (lvl < sec && !chap))) out.push(m[2].replace(/\s*\{#[\w-]+\}\s*$/, ''));
  }
  return out.length === en.slides.length ? out : [];
})();
for (const s of en.slides) {
  const id = uid(s.id || (plain(s.title) ? s.title : names[en.slides.indexOf(s)] || s.title), s.type === 'chapter' ? 'chapter' : 'section');
  s.sid = id;
  lineOf[SRC][id] = s.line; index.push({ id, s });
  if (s.type === 'chapter') { slides.push({ id, layout: 'chapter', no: String(++chapNo).padStart(2, '0') }); T[SRC][id] = Object.assign({ title: s.title }, s.kicker ? { kicker: s.kicker } : {}, s.lead ? { lead: s.lead } : {}); continue; }
  const { slide, text, built } = section(s, 'lesson.md', SRC, {});
  slide.id = id;
  if (s.motion) slide.motion = s.motion;
  // A layout for every block: the one asked for, the one the kind of list calls for, or the one picked from the shape of the data.
  built.forEach((b) => {
    if (!b.ps.length) return;
    const pseudo = { id, points: b.ps, media: s.media, chart: b.chart || undefined }, ptext = { points: b.tp, cols: b.cols || undefined, center: text.center, axes: text.axes };
    const asked = b.layout && !b.auto ? b.layout : null, n = b.ps.length;
    if (!b.layout) { b.layout = n === 1 ? 'callout' : LY.pick(pseudo, ptext, prevLayout) || 'grid'; }
    // A layout that was asked for and does not fit the list is no reason to stop: one that fits is chosen, and the author is told.
    const lack = asked ? lacks(asked, b.ps, b.tp, pseudo, ptext) : null;
    if (lack) { hint('lesson.md', b.ps[0].line, 'layout "' + asked + '" ' + lack + ', so one that fits was chosen for you. Delete the "Layout:" line above this list'); b.layout = n === 1 ? 'callout' : LY.pick(pseudo, ptext, prevLayout) || 'grid'; b.auto = true; }
    // Whatever was chosen must fit the list; if it does not, a plain layout that takes this many points.
    const misfit = (k) => !LY.META[k] || lacks(k, b.ps, b.tp, pseudo, ptext);
    if (misfit(b.layout)) b.layout = (n === 1 ? ['callout'] : ['list', 'grid', 'defs', 'checklist']).find((k) => !misfit(k)) || b.layout;
    if (misfit(b.layout)) fix('lesson.md', b.ps[0].line, 'this list has ' + n + ' points, and no layout shows that many. Split it in two: end the list, write a sentence, and start a new list (at most 12 points in each)');
    prevLayout = b.layout;
    if (b.head) { b.cols = b.layout === 'compare' ? b.head : b.head.slice(1); text.cols = b.cols; }   // a comparison table names every column, the first one too
  });
  const used = built.filter((b) => b.ps.length);
  slide.points.forEach((p) => delete p.line);
  if (used.length === 1) { slide.layout = used[0].layout; if (used[0].chart) slide.chart = used[0].chart; }
  else if (used.length > 1) { let at = 0; slide.blocks = used.map((b) => { const o = { layout: b.layout, pts: b.ps.map(() => at++) }; if (b.chart) o.chart = b.chart; return o; }); }
  // Pictures and video: copied into the site.
  const media = [];
  for (const m of s.media) {
    if (/^(https?:)?\/\//.test(m.src)) { fix('lesson.md', m.line, 'the site works without the internet, so a picture must be a file: save it next to lesson.md and write ![text](file.png)'); continue; }
    const from = resolve(dir, m.src);
    if (!existsSync(from)) { fix('lesson.md', m.line, 'picture not found: ' + m.src + ' (the path starts at the folder of lesson.md)'); continue; }
    media.push({ from, file: 'assets/media/' + basename(from), kind: /\.(mp4|webm|mov|m4v)$/i.test(from) ? 'video' : 'image' });
  }
  if (media.length) { slide.media = media.map((m) => ({ file: m.file, kind: m.kind })); slide._copy = media; if (!slide.points.length) slide.layout = 'media'; }
  if (s.links.length) slide.links = s.links;
  if (s.practice) { const p = practice(s, 'lesson.md', labs, T[SRC].sim, ++practices); if (p) { slide.lab = p.id; s.lab = p; } }
  if (!text.cues.length) fix('lesson.md', s.line, 'section "' + s.title + '" has no narration. Add a paragraph that starts with "> " and explains the section in one or two spoken sentences');
  if (!slide.points.length && !slide.media && !slide.lab && !slide.widget) hint('lesson.md', s.line, 'section "' + s.title + '" shows only text. Add key points ("- **Heading**: explanation"), a table, a quiz or a practice');
  slides.push(slide); T[SRC][id] = text;
}

// ---- Translations: same lines, other words. Structure always comes from lesson.md.
const keep = [];
for (const lang of langs.filter((l) => l !== SRC)) {
  const f = 'lesson.' + lang + '.md', p = join(dir, f);
  if (!existsSync(p)) { fix(f, 0, 'the file is missing. Copy lesson.md to ' + f + ' and translate every sentence into ' + lang + '. Keep every line in its place; do not translate the words before a colon (Layout:, Note:, Quiz:, Why:) or anything inside a ```practice block except "title", "say", "ok", "ask", "answers", "wrong" and "note". (A site without ' + lang + '? Then take it out of "languages:" in lesson.md.)'); continue; }
  const d = parse(p, en.levels), out = (T[lang] = { site: { title: d.meta.title || d.title || title, tagline: d.meta.tagline || '' }, sim: { labs: {} } });
  lineOf[lang] = { cover: d.cover.line };
  out.cover = Object.assign({ title: out.site.title }, T[SRC].cover.lead ? { lead: d.meta.tagline || d.cover.lead || T[SRC].cover.lead } : {}, d.meta.kicker ? { kicker: d.meta.kicker } : {}, { points: [], cues: [...(d.meta.tagline && d.cover.lead ? [d.cover.lead] : []), ...d.cover.cues.map((c) => c.text)] });
  if (d.slides.length !== index.length) fix(f, 1, 'it has ' + d.slides.length + ' headings (chapters + sections), lesson.md has ' + index.length + '. Every heading of lesson.md must be here, in the same order');
  index.forEach(({ id, s }, k) => {
    const o = d.slides[k], E = T[SRC][id];
    if (!o) { out[id] = E; return; }
    lineOf[lang][id] = o.line;
    if (o.type !== s.type) { fix(f, o.line, 'this heading is a ' + o.type + ' but the heading in the same place of lesson.md (line ' + s.line + ', "' + s.title + '") is a ' + s.type + '. Use the same number of # signs'); out[id] = E; return; }
    if (s.type === 'chapter') { out[id] = Object.assign({ title: o.title }, E.kicker ? { kicker: o.kicker || E.kicker } : {}, E.lead ? { lead: o.lead || E.lead } : {}); return; }
    const before = problems.length, beforeA = advice.length, { text } = section(o, f, lang, {});
    advice.splice(beforeA, advice.length - beforeA, ...advice.slice(beforeA).filter((x) => !/there is no layout/.test(x.msg)));
    problems.splice(before, problems.length - before, ...problems.slice(before).filter((x) => !/there is no layout/.test(x.msg)));
    const same = (what, a, b) => { if (a !== b) fix(f, o.line, 'section "' + o.title + '" has ' + a + ' ' + what + ', lesson.md line ' + s.line + ' has ' + b + '. Translate line by line; do not add, merge or drop any'); return a === b; };
    const okP = same('points (bullets or table rows)', text.points.length, E.points.length), okC = same('narration paragraphs (>)', text.cues.length, E.cues.length);
    const t2 = { title: text.title };
    ['lead', 'note', 'center'].forEach((key) => { if (E[key]) { if (!text[key]) fix(f, o.line, 'section "' + o.title + '": the ' + (key === 'lead' ? 'first paragraph' : '"' + key[0].toUpperCase() + key.slice(1) + ':" line') + ' is missing (lesson.md has one)'); t2[key] = text[key] || E[key]; } });
    t2.points = E.points.map((ep, n) => { const tp = (okP && text.points[n]) || ep, q = { h: tp.h || ep.h }; if (ep.t) q.t = tp.t || ep.t; if (ep.tag) q.tag = tp.tag || ep.tag; if (ep.c) { q.c = ep.c.map((c, m) => (tp.c && tp.c[m]) || c); if (!tp.c || tp.c.length !== ep.c.length) fix(f, o.line, 'section "' + o.title + '": row ' + (n + 1) + ' of the table must have ' + (ep.c.length + 1) + ' cells'); } return q; });
    if (E.cols) { const tc = text.head && text.head.length - E.cols.length in { 0: 1, 1: 1 } ? text.head.slice(text.head.length - E.cols.length) : text.cols; t2.cols = tc && tc.length === E.cols.length ? tc : E.cols; if (!tc || tc.length !== E.cols.length) fix(f, o.line, 'section "' + o.title + '": the table needs the same columns as lesson.md (' + E.cols.join(' | ') + ')'); }
    if (E.axes) t2.axes = text.axes || E.axes;
    if (E.chart) t2.chart = text.chart && text.chart.series && text.chart.series.length === E.chart.series.length ? text.chart : E.chart;
    t2.cues = okC ? text.cues : E.cues;
    if (E.w) { const q = o.quiz; if (!q || q.opts.length !== E.w.opts.length) { fix(f, o.line, 'section "' + o.title + '": the quiz ("Quiz:" and its ' + E.w.opts.length + ' answers) is missing or has another number of answers'); t2.w = E.w; } else { t2.w = Object.assign({}, text.w); if (E.w.why && !t2.w.why) t2.w.why = E.w.why; } }
    if (s.lab) {
      const r = o.practice ? relaxed(o.practice.src) : null, tr = r && r.value && typeof r.value === 'object' ? r.value : null, base = s.lab.text;
      if (!o.practice) fix(f, o.line, 'section "' + o.title + '": the ```practice block is missing. Copy it from lesson.md and translate only "title", "say", "ok", "ask", "answers", "wrong" and "note"');
      else if (r.error) fix(f, o.practice.line + 1 + r.row, 'practice block: ' + r.error);
      const tx = { title: (tr && tr.title) || base.title, steps: {}, notes: {} }, trSteps = (tr && Array.isArray(tr.steps) && tr.steps) || [];
      if (tr && trSteps.length !== s.lab.def.steps.length) fix(f, o.practice.line, 'the practice has ' + trSteps.length + ' steps, lesson.md has ' + s.lab.def.steps.length);
      s.lab.def.steps.forEach((st, n) => {
        const b = base.steps[st.id], x = trSteps.length === s.lab.def.steps.length ? trSteps[n] || {} : {}, y = (tx.steps[st.id] = { title: String(x.title || x.step || b.title), desc: st.kind === 'ask' ? [x.say || x.desc, x.ask === true ? '' : x.ask].filter(Boolean).join(' ') || b.desc : String(x.say || x.desc || b.desc), ok: String(x.ok || b.ok) });
        if (b.wrong) y.wrong = String(x.wrong || b.wrong);
        if (st.kind === 'ask') { const ans = (Array.isArray(x.answers) ? x.answers : []).map((a) => String(a).replace(/^\s*\*\s*/, '')); st.answers.forEach((a, m) => { y['a' + (m + 1)] = ans.length === st.answers.length ? ans[m] : a; }); if (tr && ans.length !== st.answers.length) fix(f, o.practice.line, 'practice step ' + (n + 1) + ': keep the same ' + st.answers.length + ' answers in the same order'); }
      });
      const notes = tr ? DECL.normalize(Object.assign({}, tr, { id: s.lab.id })).text.notes : {};
      Object.keys(base.notes).forEach((k) => { tx.notes[k] = notes[k] || base.notes[k]; });
      out.sim.labs[s.lab.id] = tx;
    }
    out[id] = t2;
    // Words left exactly as in English: fine for a name or a number, a slip for a sentence.
    const flat = (x, path, into) => { if (typeof x === 'string') into[path] = x; else if (x && typeof x === 'object') Object.keys(x).forEach((key) => flat(x[key], path ? path + '.' + key : key, into)); return into; };
    const a = flat(E, id, {}), b2 = flat(t2, id, {});
    Object.keys(a).forEach((key) => { if (a[key] && a[key] === b2[key]) { keep.push(key); if (okP && okC && ((a[key].length >= 30 && /[a-z]{3,}\s+[a-z]{3,}\s+[a-z]{3,}/i.test(a[key])) || /[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]{8,}/.test(a[key]))) fix(f, o.line, 'section "' + o.title + '": this is not translated yet (it is the same as in lesson.md): "' + a[key].slice(0, 70) + (a[key].length > 70 ? '…' : '') + '"'); } });
  });
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The site: create or refresh, write the sources, build.
const run = (script, args) => { const r = spawnSync(process.execPath, [skill('scripts', script), ...args], { encoding: 'utf8' }); let json = null; const out = (r.stdout || '').trim() || (r.stderr || '').trim(); try { json = JSON.parse(out.slice(out.indexOf('{'))); } catch (e) { /* not JSON */ } return { code: r.status, out, json }; };
let built = null, sitePath = join(site, 'index.html');
const stop = !title || !en.slides.some((s) => s.type === 'section');
if (!stop) {
  const slidesPath = join(site, 'deck', 'slides.json');
  if (existsSync(slidesPath) && !/"from"\s*:\s*"lesson\.md"/.test(readFileSync(slidesPath, 'utf8'))) { say('STOPPED: ' + site + ' holds a site that was not made from lesson.md (its deck/ was written by hand). Nothing was changed.\nBuild into another folder: add  --site <new folder>'); process.exit(1); }
  const r = existsSync(sitePath)
    ? run('scaffold.mjs', [site, '--update', '--langs', langs.join(','), '--source', SRC])
    : run('scaffold.mjs', [site, '--title', title, '--langs', langs.join(','), '--source', SRC, '--deck', ...(en.meta.author ? ['--author', en.meta.author] : [])]);
  if (r.code !== 0) fix('lesson.md', 1, (r.json && r.json.error ? r.json.error : r.out).replace(/unknown language code\(s\)/, 'unknown language in "languages:"'));
  else {
    const siteJs = join(site, 'assets', 'js', 'content', 'site.js'), src = readFileSync(siteJs, 'utf8'), next = src.replace(/(\btitle:\s*)'(?:[^'\\]|\\.)*'/, (m, a) => a + "'" + title.replace(/[\\']/g, '\\$&') + "'");
    if (next !== src) writeFileSync(siteJs, next);
    mkdirSync(join(site, 'deck'), { recursive: true });
    for (const s of slides) { for (const m of s._copy || []) { mkdirSync(join(site, 'assets', 'media'), { recursive: true }); copyFileSync(m.from, join(site, m.file)); } delete s._copy; }
    writeFileSync(slidesPath, JSON.stringify({ title, from: 'lesson.md', keepEnglish: [...new Set(keep)], slides }, null, 1) + '\n');
    for (const lang of langs) writeFileSync(join(site, 'deck', 'text.' + lang + '.json'), JSON.stringify(T[lang] || T[SRC], null, 1) + '\n');
    const simDir = join(site, 'assets', 'js', 'sim');
    writeFileSync(join(simDir, 'labs.js'), '/* GENERATED by scripts/lesson.mjs from the ```practice blocks of lesson.md. Edit lesson.md, not this file. */\n' + labs.map((l) => 'PF.sim.declare(' + JSON.stringify(l, null, 1) + ');\n').join(''));
    const demo = join(simDir, 'apps-demo.js'), tplDemo = skill('templates', 'starter', 'assets', 'js', 'sim', 'apps-demo.js');
    if (existsSync(demo) && readFileSync(demo, 'utf8').replace(/\r\n/g, '\n') === readFileSync(tplDemo, 'utf8').replace(/\r\n/g, '\n')) writeFileSync(demo, '/* The practice screens of this site are declared in labs.js (from lesson.md). */\n');
    built = run('deck-build.mjs', [site, '--layouts']);
    // front matter  tour: on  adds the guided narrated tour (modules/tour); it is installed again after every build because index.html is refreshed
    if (/^(on|yes|true|1)$/i.test(String(en.meta.tour || '').trim())) { const m = run('add-module.mjs', ['tour', site]); if (m.code !== 0) fix('lesson.md', 1, 'the guided tour could not be added: ' + m.out.slice(0, 300)); }
    const rep = built.json;
    if (!rep) fix('lesson.md', 1, 'the site could not be built: ' + built.out.slice(0, 300));
    else {
      if (rep.status === 'error') fix('lesson.md', 1, rep.error);
      const at = (lang, msg) => { const m = /^([\w-]+)(?: cue \d+)?: /.exec(msg), id = m && lineOf[lang] && lineOf[lang][m[1]] !== undefined ? m[1] : null; return { file: fileOf(lang), line: id ? lineOf[lang][id] : 0, msg: id ? msg.slice(m[0].length) : msg }; };
      const known = (x) => problems.some((p) => p.file === x.file && p.line === x.line) || /no narration cues|characters \(keep a subtitle/.test(x.msg);
      Object.entries(rep.langs || {}).forEach(([lang, list]) => { if (Array.isArray(list)) list.map((m) => at(lang, m)).filter((x) => !known(x)).forEach((x) => fix(x.file, x.line, x.msg)); });
      (rep.layout || []).map((m) => at(SRC, m)).forEach((x) => fix(x.file, x.line, x.msg + '. Delete the "Layout:" line to let one be chosen for you'));
      (rep.missingMedia || []).forEach((m) => fix('lesson.md', 0, 'file not found: ' + m));
      (rep.layoutAdvice || []).filter((m) => !/names no layout/.test(m)).map((m) => at(SRC, m)).forEach((x) => hint(x.file, x.line, x.msg));
      Object.values(rep.wording || {}).flat().forEach((m) => { const w = /^(\S+) ([\w-]+): (.*)$/s.exec(String(m)), lang = w && langs.includes(w[1]) ? w[1] : null, x = lang ? { file: fileOf(lang), line: (lineOf[lang] || {})[w[2]] || 0, msg: w[3] } : at(SRC, String(m).slice(0, 220)); hint(x.file, x.line, x.msg.replace(/the lead repeats the first explanation \((\d+)%\): rewrite the lead or leave it out/, 'the sentence under the title says the same as the first narration paragraph ($1% the same). Reword one of the two, or delete the sentence under the title')); });
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------
const order = (a, b) => (a.file === b.file ? a.line - b.line : a.file === 'lesson.md' ? -1 : b.file === 'lesson.md' ? 1 : a.file < b.file ? -1 : 1);
problems.sort(order); advice.sort(order);
const uniq = (list) => list.filter((x, i) => list.findIndex((y) => y.file === x.file && y.line === x.line && y.msg === x.msg) === i);
const P = uniq(problems), A = uniq(advice);
const layouts = {}; slides.forEach((s) => (s.blocks ? s.blocks.map((b) => b.layout) : s.layout && !['cover', 'chapter', 'media'].includes(s.layout) ? [s.layout] : []).forEach((n) => { layouts[n] = (layouts[n] || 0) + 1; }));
const summary = { chapters: slides.filter((s) => s.layout === 'chapter').length, sections: en.slides.filter((s) => s.type === 'section').length, practices: labs.length, quizzes: slides.filter((s) => s.widget).length, languages: langs, layouts };
if (JSON_OUT) { say(JSON.stringify({ status: P.length ? 'fix' : 'ok', site: stop ? null : site, open: stop ? null : sitePath, ...summary, fix: P, advice: A }, null, 1)); process.exit(P.length ? 1 : 0); }
const where = (x) => x.file + (x.line ? ' line ' + x.line : '') + ': ';
say('lesson: ' + summary.chapters + ' chapters, ' + summary.sections + ' sections, ' + summary.practices + ' practice screens, ' + summary.quizzes + ' quizzes · languages: ' + langs.join(', '));
say('layouts chosen: ' + (Object.entries(layouts).map(([n, c]) => n + (c > 1 ? ' ×' + c : '')).join(', ') || 'none'));
if (A.length) { say('\nADVICE (the site works without these):'); A.forEach((x) => say(' - ' + where(x) + x.msg)); }
if (P.length) {
  say('\nRESULT: ' + P.length + ' thing' + (P.length > 1 ? 's' : '') + ' to fix');
  P.forEach((x, i) => say(' ' + (i + 1) + '. ' + where(x) + x.msg));
  say('\nFix them in the file named on each line, then run the same command again. Repeat until nothing is left to fix.');
  process.exit(1);
}
say('\nRESULT: OK\nThe site is ready: ' + sitePath + '\n' + (labs.length ? 'Every practice was played from start to end. ' : '') + 'For a last check in a browser, open index.html?qa (it must report 0 findings).');
