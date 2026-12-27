/* Servidor para probar en la computadora: imita las funciones de Vercel. Necesita DATABASE_URL y APP_PIN. */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const cfg = JSON.parse(fs.readFileSync('vercel.json')), T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const api = { login: (await import('../api/login.js')).default, sync: (await import('../api/sync.js')).default, file: (await import('../api/file.js')).default };
export const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); for (const h of cfg.headers[0].headers) res.setHeader(h.key, h.value);
  res.status = c => { res.statusCode = c; return res; }; res.json = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  if (u.pathname.startsWith('/api/')) {
    let b = ''; for await (const c of req) b += c; try { req.body = b ? JSON.parse(b) : undefined; } catch { return res.status(400).json({}); }
    req.query = Object.fromEntries(u.searchParams); return api[u.pathname.slice(5)]?.(req, res) ?? res.status(404).end();
  }
  const f = path.join('public', path.normalize(u.pathname === '/' ? '/index.html' : u.pathname));
  if (!fs.existsSync(f)) return res.status(404).end(); res.setHeader('Content-Type', T[f.split('.').pop()] || 'text/plain'); res.end(fs.readFileSync(f));
}).listen(process.env.PORT || 3000);
