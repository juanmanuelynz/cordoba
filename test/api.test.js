/* Prueba el servidor contra una base de verdad: DATABASE_URL=... APP_PIN=... npm test */
import assert from 'node:assert/strict'; process.env.PORT ||= '3111';
const { server } = await import('./server.js'); const { db } = await import('../lib/db.js'); const B = 'http://localhost:' + process.env.PORT;
const H = { 'Content-Type': 'application/json', 'X-Viaje': '1' }; let ck = '';
const post = (p, b, h = {}) => fetch(B + p, { method: 'POST', headers: { ...H, cookie: ck, ...h }, body: JSON.stringify(b) });
const get = v => fetch(`${B}/api/sync?v=${v || ''}`, { headers: { cookie: ck } });
assert.equal((await get()).status, 401); assert.equal((await post('/api/sync', { ops: [] })).status, 401);
await post('/api/login', { pin: 'x' }); await db().query('truncate docs, login_tries');
assert.equal((await post('/api/login', { pin: 'mal' })).status, 401);
const ok = await post('/api/login', { pin: process.env.APP_PIN }); assert.equal(ok.status, 200); assert.match(ok.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Lax/); ck = ok.headers.get('set-cookie').split(';')[0];
let r = await (await post('/api/sync', { ops: [{ n: 'items', id: 'a', op: 'set', data: { text: 'Lona', done: false } }, { n: 'items', id: 'a', op: 'update', data: { done: true } }, { n: 'items', id: 'no-existe', op: 'update', data: { done: true } }, { n: 'otra', id: 'b', op: 'set', data: {} }] })).json();
assert.deepEqual(r.docs, [['items', 'a', { text: 'Lona', done: true }]]); assert.equal(r.bad, 1);
assert.equal((await (await get(r.v)).json()).same, true);
const v = r.v; r = await (await post('/api/sync', { ops: [{ n: 'items', id: 'a', op: 'delete' }] })).json(); assert.notEqual(r.v, v); assert.equal(r.docs.length, 0);
assert.equal((await post('/api/sync', { ops: [] }, { 'X-Viaje': '' })).status, 400);
for (const n of ['places', 'spend']) { r = await (await post('/api/sync', { ops: [{ n, id: 'z', op: 'set', data: { a: 1 } }] })).json(); assert.equal(r.bad, 0); assert.deepEqual(r.docs, [[n, 'z', { a: 1 }]]); await post('/api/sync', { ops: [{ n, id: 'z', op: 'delete' }] }); }
/* imágenes: entran y salen solo con la sesión */
const img = Buffer.from('ffd8ffe000104a46', 'hex').toString('base64'), saved = ck;
r = await post('/api/file', { id: 'x', mime: 'image/jpeg', b64: img }); assert.equal(r.status, 200); assert.match((await r.json()).v, /^[0-9a-f]{16}$/);
r = await fetch(B + '/api/file?id=x', { headers: { cookie: ck } }); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/jpeg'); assert.match(r.headers.get('cache-control'), /no-store/);
assert.equal(Buffer.from(await r.arrayBuffer()).toString('base64'), img);
assert.equal((await post('/api/file', { id: 'x', mime: 'text/html', b64: img })).status, 400); assert.equal((await post('/api/file', { id: 'x', mime: 'image/png', b64: img }, { 'X-Viaje': '' })).status, 400);
assert.equal((await fetch(B + '/api/file?id=nada', { headers: { cookie: ck } })).status, 404);
for (const c of ['', 'viaje=9999999999999.abc']) { ck = c; assert.equal((await fetch(B + '/api/file?id=x', { headers: { cookie: c } })).status, 401); assert.equal((await post('/api/file', { id: 'x', mime: 'image/jpeg', b64: img })).status, 401); }
ck = saved; await db().query("delete from files where id = 'x'");
const good = ck; ck = good.slice(0, -2) + 'xx'; assert.equal((await get()).status, 401); ck = 'viaje=9999999999999.abc'; assert.equal((await get()).status, 401);
const tries = await Promise.all(Array.from({ length: 14 }, () => post('/api/login', { pin: 'mal' }).then(x => x.status))); assert.ok(tries.includes(429)); assert.equal((await post('/api/login', { pin: process.env.APP_PIN })).status, 429);
await db().query('truncate docs, login_tries'); console.log('todo bien'); server.close(); process.exit(0);
