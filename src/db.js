import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// Único punto que conoce el motor de base de datos: si se cambia SQLite, se toca solo este archivo.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS puestos (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  mercado TEXT NOT NULL,
  codigo_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS socios (
  id INTEGER PRIMARY KEY,
  numero TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  email TEXT UNIQUE,
  token_acceso TEXT NOT NULL UNIQUE,
  alta_asistida INTEGER NOT NULL DEFAULT 0,
  creado TEXT NOT NULL,
  consentimiento_fecha TEXT NOT NULL,
  activo INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS boletin (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  token_baja TEXT NOT NULL UNIQUE,
  alta_fecha TEXT NOT NULL,
  baja_fecha TEXT
);
CREATE TABLE IF NOT EXISTS ofertas (
  id INTEGER PRIMARY KEY,
  puesto_id INTEGER NOT NULL REFERENCES puestos(id),
  titulo TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  condiciones TEXT NOT NULL,
  desde TEXT NOT NULL,
  hasta TEXT NOT NULL,
  activa INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS canjes (
  id INTEGER PRIMARY KEY,
  oferta_id INTEGER NOT NULL REFERENCES ofertas(id),
  socio_id INTEGER NOT NULL REFERENCES socios(id),
  puesto_id INTEGER NOT NULL REFERENCES puestos(id),
  fecha TEXT NOT NULL,
  UNIQUE (oferta_id, socio_id)
);
CREATE TABLE IF NOT EXISTS actividades (
  id INTEGER PRIMARY KEY,
  titulo TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  lugar TEXT NOT NULL,
  fecha TEXT NOT NULL,
  como_participar TEXT NOT NULL,
  activa INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS indicadores (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  valor TEXT NOT NULL,
  fuente TEXT NOT NULL,
  periodo TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('observado','estimado')),
  publicado INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS envios_boletin (
  id INTEGER PRIMARY KEY,
  asunto TEXT NOT NULL,
  cuerpo TEXT NOT NULL,
  destinatarios INTEGER NOT NULL,
  fecha TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS correos_simulados (
  id INTEGER PRIMARY KEY,
  para TEXT NOT NULL,
  asunto TEXT NOT NULL,
  enlace TEXT NOT NULL,
  fecha TEXT NOT NULL
);
-- Registro de acciones: base para puntos y sellos en la fase 3.
CREATE TABLE IF NOT EXISTS eventos (
  id INTEGER PRIMARY KEY,
  tipo TEXT NOT NULL,
  socio_id INTEGER,
  referencia TEXT,
  fecha TEXT NOT NULL
);
`;

export function openDb(path = ':memory:') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  return db;
}

export const now = () => new Date().toISOString();

/** Fecha de hoy (YYYY-MM-DD) en horario de Madrid. */
export function today(date = new Date()) {
  return date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
}
