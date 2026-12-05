#!/usr/bin/env node
// Repo lint for the NOVA skills. Zero dependencies, Node 18+. Usage: node scripts/lint.mjs   (npm test)
// Checks: frontmatter, N-O-V-A backronym, code fences, table column counts, referenced files exist,
// [NEXT] pointers name real skills, the shared Sensitivity Heuristic is identical, README lists every skill.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SK = path.join(ROOT, 'skills');
const names = fs.readdirSync(SK, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
const problems = [];
const bad = (where, msg) => problems.push(`${where}: ${msg}`);
const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const sizes = {};

for (const s of names) {
  const file = path.join(SK, s, 'SKILL.md');
  if (!fs.existsSync(file)) { bad(s, 'SKILL.md missing'); continue; }
  const txt = read(file);
  sizes[s] = Buffer.byteLength(txt);
  const fm = txt.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fm) { bad(s, 'frontmatter missing'); continue; }
  if ((fm[1].match(/^name: (.+)$/m) || [])[1]?.trim() !== s) bad(s, 'frontmatter name does not match the folder');
  const desc = (fm[1].split(/^description: \|\n/m)[1] || '').trim();
  if (!desc) bad(s, 'description missing');
  const exp = (desc.match(/^\S+ \(([^)]+)\)/) || [])[1];
  if (!exp) bad(s, 'description must open with "<name> (<four-word expansion>)"');
  else if (exp.split(/\s+/).map((w) => w[0]).join('') !== 'NOVA' || exp.split(/\s+/).length !== 4) bad(s, `expansion "${exp}" must be four words spelling N-O-V-A`);
  if (!new RegExp(`^# NOVA-${s.slice(5).toUpperCase()} — ${exp ? exp.replace(/[()]/g, '\$&') : ''}`, 'm').test(txt)) bad(s, 'H1 must be "# NOVA-<NAME> — <expansion>" and match the description');
  // fences must pair up
  if (txt.split('\n').filter((l) => /^\s*```/.test(l)).length % 2) bad(s, 'odd number of code fences');
  // every table row has the header's column count
  let cols = 0, inFence = false;
  txt.split('\n').forEach((l, i) => {
    if (/^\s*```/.test(l)) inFence = !inFence;
    if (inFence || !/^\s*\|.*\|\s*$/.test(l)) { cols = 0; return; }
    const n = l.replace(/\\|/g, '').replace(/`[^`]*`/g, '').split('|').length - 2;
    if (!cols) cols = n; else if (n !== cols) bad(s, `table row at line ${i + 1} has ${n} columns, header has ${cols}`);
  });
  // files the skill points at must exist (also for references/ and scripts/ cross-links)
  for (const m of txt.matchAll(/(?<!")`((?:scripts|references|templates|modules)\/[\w./-]+)`/g))
    if (!fs.existsSync(path.join(SK, s, m[1]))) bad(s, `references missing file ${m[1]}`);
  // [NEXT] pointers and any nova-* mention must be a real skill
  for (const m of txt.matchAll(/\bnova-([a-z]+)\b/g)) if (m[1] !== "xxx" && !names.includes(`nova-${m[1]}`)) bad(s, `mentions unknown skill nova-${m[1]}`);
  // standalone: a skill's own scripts/references must not require another skill's files
  for (const m of txt.matchAll(/skills\/(nova-[a-z]+)\/(?:scripts|references)/g)) if (m[1] !== s) bad(s, `depends on another skill's files: ${m[0]}`);
  // reference files: fences balanced, no dangling cross-skill dependency
  const refDir = path.join(SK, s, 'references');
  if (fs.existsSync(refDir)) for (const f of fs.readdirSync(refDir).filter((x) => x.endsWith('.md'))) {
    const r = read(path.join(refDir, f));
    if (r.split('\n').filter((l) => /^\s*```/.test(l)).length % 2) bad(`${s}/references/${f}`, 'odd number of code fences');
  }
}

// Sensitivity Heuristic: one shared definition, identical in the three skills that carry it
const heur = (t) => { const m = t.match(/contains a pattern like ([^(]+)\(/) || t.match(/matches patterns like:([\s\S]*?)or any field/); return m ? [...m[1].matchAll(/`([a-z_]+)`/g)].map((x) => x[1]).sort().join() : ''; };
const h = ['nova-probe', 'nova-prism', 'nova-refinery'].map((s) => [s, heur(read(path.join(SK, s, 'SKILL.md')))]);
for (const [s, v] of h) if (!v) bad(s, 'Sensitivity Heuristic pattern list not found');
if (new Set(h.map((x) => x[1])).size > 1) bad('heuristic', 'pattern list differs between nova-probe, nova-prism and nova-refinery');

// docs: every skill appears in both READMEs; version lives only in package.json
const pkg = JSON.parse(read(path.join(ROOT, 'package.json')));
for (const f of ['README.md', 'README.zh-TW.md']) {
  const t = read(path.join(ROOT, f));
  for (const s of names) if (!t.includes('`' + s + '`')) bad(f, `does not list ${s}`);
  if (!new RegExp(`all ${names.length}\b|${names.length}\s*(?:個|specialized|general-purpose)`, 'i').test(t) && !t.includes(String(names.length))) bad(f, `skill count ${names.length} not stated`);
  if (/\bv?\d+\.\d+\.\d+\b/.test(t.replace(/Python 3\.\d|Node\.js \d+|Node \d+/g, '')) && t.includes(pkg.version)) bad(f, 'hard-codes the package version; keep it only in package.json');
}
if (!/^\d+\.\d+\.\d+$/.test(pkg.version)) bad('package.json', 'version is not semver');

const total = Object.values(sizes).reduce((a, b) => a + b, 0);
if (problems.length) { console.error(problems.map((p) => '✗ ' + p).join('\n')); console.error(`\n${problems.length} problem(s)`); process.exit(1); }
console.log(`OK · ${names.length} skills · SKILL.md total ${(total / 1024).toFixed(1)} KB · v${pkg.version}`);
