import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { hash, opaqueId, requireThat } from "./common.mjs";

const sessionAge = 30 * 86400_000;

export class ClinicStore {
  constructor(dir) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const keyFile = join(dir, "session.key");
    if (!existsSync(keyFile)) writeFileSync(keyFile, randomBytes(32), { mode: 0o600, flag: "wx" });
    this.key = readFileSync(keyFile);
    this.db = new DatabaseSync(join(dir, "clinic.sqlite"));
    this.db.exec(
      "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;" +
      "CREATE TABLE IF NOT EXISTS secrets (name TEXT PRIMARY KEY, value BLOB NOT NULL);" +
      "CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, expires INTEGER, value TEXT NOT NULL);" +
      "CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, owner TEXT NOT NULL, created INTEGER, status TEXT NOT NULL, data TEXT NOT NULL);" +
      "CREATE INDEX IF NOT EXISTS history ON jobs(owner,created);" +
      "CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY AUTOINCREMENT, job TEXT, data TEXT NOT NULL);" +
      "CREATE INDEX IF NOT EXISTS progress ON events(job,seq);"
    );
    this.db.prepare("DELETE FROM sessions WHERE expires < ?").run(Date.now());
  }

  secret(name) {
    const row = this.db.prepare("SELECT value FROM secrets WHERE name=?").get(name);
    if (!row) return null;
    const data = row.value;
    const decipher = createDecipheriv("aes-256-gcm", this.key, data.subarray(0, 12));
    decipher.setAAD(Buffer.from(name));
    decipher.setAuthTag(data.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString());
  }

  setSecret(name, data) {
    if (data == null) return this.db.prepare("DELETE FROM secrets WHERE name=?").run(name);
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, nonce);
    cipher.setAAD(Buffer.from(name));
    const body = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()]);
    this.db.prepare("INSERT OR REPLACE INTO secrets VALUES (?,?)")
      .run(name, Buffer.concat([nonce, cipher.getAuthTag(), body]));
  }

  session(token) {
    const row = token && this.db.prepare("SELECT value FROM sessions WHERE digest=? AND expires>?").get(hash(token), Date.now());
    return row ? JSON.parse(row.value) : null;
  }

  createSession(user) {
    const token = opaqueId();
    const session = {
      digest: hash(token), owner: user ? "github:" + user.id : "guest:" + opaqueId(),
      user: user || null, expires: Date.now() + sessionAge, csrf: opaqueId()
    };
    this.saveSession(session);
    return { token, session };
  }

  saveSession(session) {
    this.db.prepare("INSERT OR REPLACE INTO sessions VALUES (?, ?, ?)")
      .run(session.digest, session.expires, JSON.stringify(session));
  }

  destroySession(session) {
    this.db.prepare("DELETE FROM sessions WHERE digest=?").run(session.digest);
  }

  transfer(from, to) {
    if (from.startsWith("guest:")) this.db.prepare("UPDATE jobs SET owner=? WHERE owner=?").run(to, from);
  }

  save(job) {
    const { owner, ...data } = job;
    this.db.prepare("INSERT INTO jobs VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET status=excluded.status,data=excluded.data")
      .run(job.id, owner, job.created, job.status, JSON.stringify(data));
  }

  job(id, owner) {
    const row = this.db.prepare("SELECT owner,data FROM jobs WHERE id=?").get(id);
    requireThat(row && (!owner || row.owner === owner), "Shift not found.", 404);
    return { ...JSON.parse(row.data), owner: row.owner };
  }

  jobs(owner) {
    const rows = owner
      ? this.db.prepare("SELECT owner,data FROM jobs WHERE owner=? ORDER BY created DESC LIMIT 100").all(owner)
      : this.db.prepare("SELECT owner,data FROM jobs WHERE status IN ('scheduled','running','queued') ORDER BY created").all();
    return rows.map(row => ({ ...JSON.parse(row.data), owner: row.owner }));
  }

  recentJobs(sinceMs) {
    const rows = this.db.prepare("SELECT owner,data FROM jobs WHERE created >= ? ORDER BY created DESC").all(sinceMs);
    return rows.map(row => ({ ...JSON.parse(row.data), owner: row.owner }));
  }

  append(id, stage, detail) {
    const event = { at: Date.now(), stage, ...detail };
    const inserted = this.db.prepare("INSERT INTO events(job,data) VALUES (?,?)").run(id, JSON.stringify(event));
    return { ...event, seq: inserted.lastInsertRowid };
  }

  events(id, after = 0) {
    return this.db.prepare("SELECT seq,data FROM events WHERE job=? AND seq>? ORDER BY seq DESC LIMIT 600")
      .all(id, after).reverse().map(row => ({ seq: row.seq, ...JSON.parse(row.data) }));
  }

  close() { this.db.close(); }
}
