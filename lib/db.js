import pg from 'pg';

import { DB_URL as url } from './env.js';
let pool, ready;

export function db() {
  if (!url) throw Object.assign(new Error('Falta DATABASE_URL'), { status: 503, code: 'sin_base' });
  pool ??= new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 });
  return pool;
}

/** Crea las tablas la primera vez. Se puede correr siempre. */
export function setup() {
  ready ??= db().query(`
    create table if not exists docs (
      col text not null, id text not null, data jsonb not null default '{}',
      seq bigint not null, primary key (col, id));
    create sequence if not exists docs_seq;
    create table if not exists files (id text primary key, mime text not null, body bytea not null, v text not null);
    create table if not exists login_tries (ip text not null, at timestamptz not null default now());
    create index if not exists login_tries_at on login_tries (at);
  `).catch(e => { ready = null; throw e; });
  return ready;
}
