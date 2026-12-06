// Author mode for this site: double-click author.cmd (or run `node author.mjs`). Needs Node.js 18+.
// Serves this folder on 127.0.0.1 and opens admin.html. Changes made there are written straight into this folder,
// so index.html (same folder, same files) shows them. Delete admin.html, author.cmd and author.mjs before handing the site over.
import http from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)));
const PORT = Number(process.env.PORT) || 8765;
const WRITABLE = ['assets/js/content/', 'assets/audio/'];           // the only places the editor may write
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.vtt': 'text/vtt', '.woff2': 'font/woff2' };
const siteId = () => (readFileSync(join(ROOT, 'assets/js/content/site.js'), 'utf8').match(/\bid:\s*'([^']+)'/) || [])[1] || '';
const inside = (rel) => { const p = resolve(ROOT, rel); return p.startsWith(ROOT + sep) ? p : null; };

const srv = http.createServer((req, res) => {
  const end = (code, body, type) => { res.writeHead(code, { 'content-type': type || 'text/plain', 'cache-control': 'no-store' }); res.end(body); };
  // Only this machine, only this origin: blocks other web pages (and DNS-rebinding tricks) from writing here.
  const host = req.headers.host || '';
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return end(403, 'forbidden');
  if (req.headers.origin && req.headers.origin !== 'http://' + host) return end(403, 'forbidden');
  const url = new URL(req.url, 'http://' + host), path = decodeURIComponent(url.pathname);
  if (path === '/__site') return end(200, JSON.stringify({ id: siteId() }), 'application/json');
  if (path.startsWith('/__save/')) {
    const rel = path.slice(8), abs = inside(rel);
    if (!abs || !WRITABLE.some((w) => rel.startsWith(w)) || rel.includes('..')) return end(403, 'not a writable path');
    if (req.method === 'DELETE') { try { rmSync(abs, { force: true }); } catch (e) { return end(500, e.message); } return end(200, 'ok'); }
    if (req.method !== 'PUT') return end(405, 'PUT or DELETE');
    const parts = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > 300e6) { req.destroy(); } else parts.push(c); });
    req.on('end', () => { try { mkdirSync(dirname(abs), { recursive: true }); writeFileSync(abs, Buffer.concat(parts)); end(200, 'ok'); } catch (e) { end(500, e.message); } });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return end(405, 'GET');
  let abs = inside(path === '/' ? 'admin.html' : path.slice(1));
  if (abs && existsSync(abs) && statSync(abs).isDirectory()) abs = join(abs, 'index.html');
  if (!abs || !existsSync(abs)) return end(404, 'not found');
  res.writeHead(200, { 'content-type': TYPES[extname(abs).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(abs));
});
srv.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? 'Port ' + PORT + ' is in use. Close the other author window, or run with PORT=<another number>.' : e.message); process.exit(1); });
srv.listen(PORT, '127.0.0.1', () => {
  const url = 'http://127.0.0.1:' + PORT + '/admin.html';
  console.log('Author mode: ' + url + '\nChanges are saved into ' + ROOT + '\nClose this window to stop.');
  if (!process.env.NO_OPEN) { const [c, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]; try { spawn(c, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch (e) { /* open the address by hand */ } }
});
