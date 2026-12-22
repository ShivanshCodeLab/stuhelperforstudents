// Database, password hashing and shared helpers.
import { mkdirSync } from 'node:fs';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PUBLIC = path.join(ROOT, 'public');
export const DATA = path.join(ROOT, 'data');
export const PORT = Number(process.env.PORT) || 3000;
export const ADMIN_EMAIL = 'admin@stuhelper.local';

mkdirSync(DATA, { recursive: true });
export const db = new DatabaseSync(path.join(DATA, 'stuhelper.db'));
db.exec(`
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, phone TEXT UNIQUE, pass TEXT NOT NULL, admin INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, tbl TEXT NOT NULL, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS user_data(user_id TEXT, key TEXT, value TEXT, updated_at TEXT, PRIMARY KEY(user_id, key));
`);
export const one = (sql, ...a) => db.prepare(sql).get(...a);
export const all = (sql, ...a) => db.prepare(sql).all(...a);
export const run = (sql, ...a) => db.prepare(sql).run(...a);

export const hash = (pw, salt = randomBytes(16).toString('hex')) =>
  salt + ':' + scryptSync(pw, salt, 64).toString('hex');
export const verify = (pw, stored) => timingSafeEqual(Buffer.from(hash(pw, stored.split(':')[0])), Buffer.from(stored));
export const clean = (v, max = 500) =>
  String(v ?? '')
    .trim()
    .slice(0, max);
export const lower = (v) => clean(v, 200).toLowerCase();
export const phone10 = (v) =>
  String(v ?? '')
    .replace(/\D/g, '')
    .slice(-10);
export const fail = (status, error) => {
  throw Object.assign(new Error(error), { status });
};

export const student = (u) => ({ id: u.id, email: u.email, phone: u.phone, ...JSON.parse(u.data) });
export const list = (t) =>
  all('SELECT * FROM records WHERE tbl = ? ORDER BY rowid DESC', t).map((r) => ({ id: r.id, ...JSON.parse(r.data) }));
export const add = (t, data) => {
  const row = { ...data, created_at: new Date().toISOString() };
  const id = randomUUID();
  run('INSERT INTO records VALUES(?,?,?)', id, t, JSON.stringify(row));
  return { id, ...row };
};
export const log = (actor, action) => add('audit_log', { actor, action });

export const FIELDS = {
  notices: ['title', 'body', 'audience', 'priority'],
  assignments: ['title', 'subject', 'due', 'priority', 'minutes', 'details', 'audience'],
  syllabus: ['subject', 'chapter', 'priority', 'target', 'audience'],
  library_books: ['title', 'author', 'semester', 'resource_url', 'file_name'],
};
