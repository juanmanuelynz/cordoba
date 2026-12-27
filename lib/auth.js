import { createHmac, timingSafeEqual, createHash } from 'node:crypto';
import { DB_URL } from './env.js';

const DAYS = 180, NAME = 'viaje';
const hash = s => createHash('sha256').update(String(s)).digest();
export const pinOk = pin => !!process.env.APP_PIN && timingSafeEqual(hash(pin), hash(process.env.APP_PIN));

/* La firma sale del PIN y de la dirección de la base, que solo conoce el servidor.
   Si cambia el PIN, todos tienen que volver a entrar. */
const sign = v => createHmac('sha256', `${process.env.APP_PIN}|${DB_URL}`).update(v).digest('base64url');

export function cookie() {
  const until = String(Date.now() + DAYS * 864e5);
  return `${NAME}=${until}.${sign(until)}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
}
export const noCookie = `${NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

export function signedIn(req) {
  if (!process.env.APP_PIN) return false;
  const raw = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(NAME + '='))?.slice(NAME.length + 1);
  const [until, mac] = (raw || '').split('.');
  if (!until || !mac || !(Number(until) > Date.now())) return false;
  const a = Buffer.from(mac), b = Buffer.from(sign(until));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Los pedidos que cambian algo tienen que venir de la propia app. */
export const fromApp = req => req.headers['x-viaje'] === '1' && /^application\/json/.test(req.headers['content-type'] || '');

export function fail(res, e) {
  if (!e.status) console.error(e);
  res.status(e.status || 500).json({ error: e.code && e.status ? e.code : 'error' });
}
