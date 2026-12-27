/* Neon carga DATABASE_URL; si al conectarla le pusieron un prefijo, también la encuentra. */
export const DB_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL
  || Object.entries(process.env).find(([k]) => /_(DATABASE|POSTGRES)_URL$/.test(k))?.[1];
