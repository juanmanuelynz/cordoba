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
const good = ck; ck = good.slice(0, -2) + 'xx'; assert.equal((await get()).status, 401); ck = 'viaje=9999999999999.abc'; assert.equal((await get()).status, 401);
const tries = await Promise.all(Array.from({ length: 14 }, () => post('/api/login', { pin: 'mal' }).then(x => x.status))); assert.ok(tries.includes(429)); assert.equal((await post('/api/login', { pin: process.env.APP_PIN })).status, 429);
await db().query('truncate docs, login_tries'); console.log('todo bien'); server.close(); process.exit(0);
