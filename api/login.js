import { db, setup } from '../lib/db.js';
import { pinOk, cookie, noCookie, fromApp, fail } from '../lib/auth.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (!fromApp(req)) return res.status(400).json({ error: 'pedido' });
    if (req.method === 'DELETE') { res.setHeader('Set-Cookie', noCookie); return res.status(200).json({ ok: true }); }
    if (req.method !== 'POST') return res.status(405).json({ error: 'metodo' });
    if (!process.env.APP_PIN) return res.status(503).json({ error: 'sin_pin' });
    await setup();
    /* x-real-ip lo pone Vercel. Tope por conexión y tope general, para que no se pueda adivinar el PIN. */
    const ip = String(req.headers['x-real-ip'] || 'local');
    await db().query("delete from login_tries where at < now() - interval '1 hour'");
    /* se anota el intento antes de mirar el PIN: así varios a la vez no esquivan el tope */
    await db().query('insert into login_tries (ip) values ($1)', [ip]);
    const { rows: [n] } = await db().query('select count(*) filter (where ip = $1)::int as mine, count(*)::int as total from login_tries', [ip]);
    if (n.mine > 10 || n.total > 60) return res.status(429).json({ error: 'muchos' });
    if (!pinOk(req.body?.pin ?? '')) return res.status(401).json({ error: 'pin' });
    await db().query('delete from login_tries where ip = $1', [ip]);
    res.setHeader('Set-Cookie', cookie());
    res.status(200).json({ ok: true });
  } catch (e) { fail(res, e); }
}
