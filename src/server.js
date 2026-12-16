import { createServer } from 'node:http';
import { openDb } from './db.js';
import { loadConfig } from './config.js';
import { createApp } from './app.js';
import { seed } from './seed.js';

const config = loadConfig();
const db = openDb(config.dbPath);
if (config.demo) seed(db);
createServer(createApp({ db, config })).listen(config.port, () => {
  console.log(`Pasaporte sostenible en ${config.baseUrl}${config.demo ? '  (modo demostración: admin = demo-admin, puestos = puesto-N)' : ''}`);
});
