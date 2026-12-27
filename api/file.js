import { createHash } from 'node:crypto';
import { db, setup } from '../lib/db.js';
import { signedIn, fromApp, fail } from '../lib/auth.js';

/** Imágenes de papeles (por ejemplo, el comprobante del seguro). Viven en la base y solo salen con la sesión del PIN. */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    if (!signedIn(req)) return res.status(401).json({ error: 'entrar' });
    await setup();
    if (req.method === 'POST') {
      const { id, mime, b64 } = req.body || {};
      if (!fromApp(req) || !/^[\w-]{1,60}$/.test(id) || !/^image\/(jpeg|png|webp)$/.test(mime) || typeof b64 !== 'string' || b64.length > 4e6)
        return res.status(400).json({ error: 'imagen' });
      const body = Buffer.from(b64, 'base64'), v = createHash('sha256').update(body).digest('hex').slice(0, 16);
      await db().query('insert into files (id, mime, body, v) values ($1, $2, $3, $4) on conflict (id) do update set mime = excluded.mime, body = excluded.body, v = excluded.v', [id, mime, body, v]);
      return res.status(200).json({ id, v });
    }
    if (req.method !== 'GET') return res.status(405).json({ error: 'metodo' });
    const { rows: [f] } = await db().query('select mime, body from files where id = $1', [String(req.query?.id || '')]);
    if (!f) return res.status(404).json({ error: 'no_esta' });
    res.setHeader('Content-Type', f.mime);
    res.status(200).end(f.body);
  } catch (e) { fail(res, e); }
}
