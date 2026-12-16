import { randomBytes } from 'node:crypto';

export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  if (production && (!env.SECRET || !env.ADMIN_PASSWORD)) {
    throw new Error('En producción son obligatorias las variables SECRET y ADMIN_PASSWORD');
  }
  return {
    production,
    port: Number(env.PORT || 3000),
    dbPath: env.DB_PATH || 'data/pasaporte.db',
    baseUrl: (env.BASE_URL || `http://localhost:${env.PORT || 3000}`).replace(/\/$/, ''),
    secret: env.SECRET || randomBytes(32).toString('hex'),
    adminPassword: env.ADMIN_PASSWORD || 'demo-admin',
    demo: !production,
  };
}
