import { db, setup } from '../lib/db.js';
import { signedIn, fromApp, fail } from '../lib/auth.js';

const COLS = new Set(['meta', 'legs', 'stays', 'stops', 'items', 'asks', 'money', 'todos', 'notes', 'car', 'places', 'spend']);
const plain = d => d && typeof d === 'object' && !Array.isArray(d);

/* La versión suma los números de cada documento: cambia con cualquier alta, cambio o baja. */
const VERSION = "select count(*)::text || '-' || coalesce(sum(seq), 0)::text || '-' || coalesce(max(seq), 0)::text as v from docs";

/** GET ?v= devuelve todo si cambió algo; POST aplica una lista de cambios en orden y devuelve lo mismo. */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (!signedIn(req)) return res.status(401).json({ error: 'entrar' });
    await setup();
    let bad = 0;
    if (req.method === 'POST') {
      if (!fromApp(req)) return res.status(400).json({ error: 'pedido' });
      const ops = req.body?.ops;
      if (!Array.isArray(ops) || ops.length > 200) return res.status(400).json({ error: 'cambios' });
      const c = await db().connect();
      try {
        await c.query('begin');
        for (const o of ops) {
          const ok = COLS.has(o?.n) && /^[\w-]{1,60}$/.test(o.id) && (o.op === 'delete' || (plain(o.data) && JSON.stringify(o.data).length < 20000));
          if (!ok) { bad++; continue; }
          if (o.op === 'set') await c.query(`insert into docs (col, id, data, seq) values ($1, $2, $3, nextval('docs_seq'))
            on conflict (col, id) do update set data = excluded.data, seq = excluded.seq`, [o.n, o.id, o.data]);
          else if (o.op === 'update') await c.query("update docs set data = data || $3::jsonb, seq = nextval('docs_seq') where col = $1 and id = $2", [o.n, o.id, o.data]);
          else if (o.op === 'delete') await c.query('delete from docs where col = $1 and id = $2', [o.n, o.id]);
          else bad++;
        }
        await c.query('commit');
      } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
    } else if (req.method !== 'GET') return res.status(405).json({ error: 'metodo' });

    const { rows: [{ v }] } = await db().query(VERSION);
    const known = req.method === 'GET' ? req.query?.v : null;
    if (known === v) return res.status(200).json({ v, same: true });
    const { rows } = await db().query(`select (${VERSION}) as v, coalesce(json_agg(json_build_array(col, id, data)), '[]'::json) as docs from docs`);
    res.status(200).json({ v: rows[0].v, docs: rows[0].docs, bad });
  } catch (e) { fail(res, e); }
}
