/**
 * Persistencia simple en un archivo JSON (escritura atómica: tmp + rename).
 * Suficiente para una carnicería (miles de registros). Para crecer: cambiar
 * por Postgres sin tocar server.js (misma interfaz).
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const EMPTY = () => ({ users: [], tokens: [], records: {}, seq: 0 });

export class JsonStore {
  /** @param {string | null} file  null = solo memoria (pruebas) */
  constructor(file) {
    this.file = file;
    this.data = EMPTY();
    if (file) {
      try {
        this.data = { ...EMPTY(), ...JSON.parse(readFileSync(file, 'utf8')) };
      } catch (err) {
        if (err.code !== 'ENOENT') throw err;
      }
    }
  }

  save() {
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.data), { mode: 0o600 });
    renameSync(tmp, this.file);
  }

  // ---- usuarios ----
  findUser(username) {
    return this.data.users.find((u) => u.username === username) ?? null;
  }
  upsertUser(user) {
    this.data.users = this.data.users.filter((u) => u.username !== user.username).concat(user);
    this.save();
  }

  // ---- tokens (se guarda solo el hash SHA-256) ----
  addToken(t) {
    const now = Date.now();
    this.data.tokens = this.data.tokens.filter((x) => x.expiresAt > now).concat(t);
    this.save();
  }
  findToken(hash) {
    const t = this.data.tokens.find((x) => x.hash === hash);
    return t && t.expiresAt > Date.now() ? t : null;
  }
  removeToken(hash) {
    this.data.tokens = this.data.tokens.filter((x) => x.hash !== hash);
    this.save();
  }

  // ---- registros sincronizados: key = "entity:id" → { seq, entity, id, data } ----
  getRecord(key) {
    return this.data.records[key] ?? null;
  }
  putRecords(list) {
    for (const r of list) {
      this.data.seq += 1;
      this.data.records[`${r.entity}:${r.id}`] = { ...r, seq: this.data.seq };
    }
    if (list.length) this.save();
  }
  recordsSince(since, entities, limit) {
    const all = Object.values(this.data.records)
      .filter((r) => r.seq > since && entities.includes(r.entity))
      .sort((a, b) => a.seq - b.seq);
    return { page: all.slice(0, limit), hasMore: all.length > limit };
  }
}
