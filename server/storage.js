import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export class SchoolSqliteStorage {
  constructor(dataDir) {
    this.dataDir = dataDir;
    fs.mkdirSync(dataDir, { recursive: true });
    this.sqlitePath = path.join(dataDir, 'school.db');
    this.legacyJsonPath = path.join(dataDir, 'db.json');

    this.conn = new Database(this.sqlitePath);
    try {
      fs.chmodSync(this.sqlitePath, 0o600);
    } catch {
      // ignore on platforms without chmod
    }
    this.conn.pragma('journal_mode = WAL');
    this.conn.pragma('synchronous = NORMAL');
    this.conn.pragma('busy_timeout = 5000');

    this.conn.exec(`
      CREATE TABLE IF NOT EXISTS state_buckets (
        key TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        actor_id TEXT,
        actor_name TEXT,
        actor_role TEXT,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT,
        summary TEXT NOT NULL,
        meta TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs (timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs (entity_type);
      CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs (actor_id);
    `);

    this._upsertBucketStmt = this.conn.prepare(
      `INSERT INTO state_buckets (key, payload, updated_at)
       VALUES (@key, @payload, @updated_at)
       ON CONFLICT(key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`
    );

    this._insertAuditStmt = this.conn.prepare(
      `INSERT INTO audit_logs (id, timestamp, actor_id, actor_name, actor_role, action, entity_type, entity_id, summary, meta)
       VALUES (@id, @timestamp, @actor_id, @actor_name, @actor_role, @action, @entity_type, @entity_id, @summary, @meta)`
    );

    this._saveAllTx = this.conn.transaction((stateObj) => {
      const now = new Date().toISOString();
      for (const [key, value] of Object.entries(stateObj)) {
        if (value === undefined) continue;
        this._upsertBucketStmt.run({
          key,
          payload: JSON.stringify(value),
          updated_at: now,
        });
      }
    });
  }

  hasState() {
    const row = this.conn.prepare('SELECT COUNT(*) AS cnt FROM state_buckets').get();
    return Boolean(row && row.cnt > 0);
  }

  loadState() {
    if (this.hasState()) {
      const rows = this.conn.prepare('SELECT key, payload FROM state_buckets').all();
      const result = {};
      for (const row of rows) {
        try {
          result[row.key] = JSON.parse(row.payload);
        } catch (err) {
          console.error(`[SQLite] Bucket parse hatası (${row.key}):`, err);
        }
      }
      return { source: 'sqlite', data: result };
    }

    // Automatic one-time migration from legacy db.json (zero data loss)
    if (fs.existsSync(this.legacyJsonPath)) {
      let parsed;
      try {
        parsed = JSON.parse(fs.readFileSync(this.legacyJsonPath, 'utf8'));
      } catch (err) {
        const backupPath = `${this.legacyJsonPath}.corrupt.${Date.now()}`;
        try {
          fs.copyFileSync(this.legacyJsonPath, backupPath);
        } catch {
          // best effort
        }
        console.error(
          `[FATAL] db.json okunamadı/bozuk! Yedek kaydedildi: ${backupPath}. Boş DB üzerine yazılmadı.`,
          err
        );
        process.exit(1);
      }

      this.saveState(parsed);
      const migratedBackup = path.join(this.dataDir, 'db.json.migrated-backup');
      if (!fs.existsSync(migratedBackup)) {
        try {
          fs.copyFileSync(this.legacyJsonPath, migratedBackup);
        } catch {
          // best effort
        }
      }
      this.logAudit({
        actorId: 'system',
        actorName: 'Sistem (SQLite Motoru)',
        actorRole: 'system',
        action: 'MIGRATE',
        entityType: 'database',
        entityId: 'school.db',
        summary: 'Mevcut db.json verileri güvenli şekilde SQLite (WAL) veritabanına aktarıldı.',
        meta: { users: (parsed.users || []).length, revision: parsed.revision || 1 },
      });
      return { source: 'migrated_json', data: parsed };
    }

    return { source: 'fresh', data: null };
  }

  saveState(stateObj) {
    this._saveAllTx(stateObj);
  }

  logAudit({
    actorId = null,
    actorName = 'Sistem',
    actorRole = 'system',
    action = 'UPDATE',
    entityType = 'system',
    entityId = null,
    summary = '',
    meta = null,
  }) {
    try {
      const id = `aud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      this._insertAuditStmt.run({
        id,
        timestamp: new Date().toISOString(),
        actor_id: actorId ? String(actorId) : null,
        actor_name: String(actorName || 'Sistem').slice(0, 140),
        actor_role: String(actorRole || 'system').slice(0, 40),
        action: String(action || 'UPDATE').slice(0, 40),
        entity_type: String(entityType || 'system').slice(0, 60),
        entity_id: entityId ? String(entityId).slice(0, 120) : null,
        summary: String(summary || '').slice(0, 500),
        meta: meta ? JSON.stringify(meta).slice(0, 2000) : null,
      });

      // Keep audit table fast and bounded (retain last 20,000 events)
      const countRow = this.conn.prepare('SELECT COUNT(*) AS cnt FROM audit_logs').get();
      if (countRow && countRow.cnt > 22000) {
        this.conn.exec(`
          DELETE FROM audit_logs
          WHERE id IN (
            SELECT id FROM audit_logs ORDER BY timestamp DESC LIMIT -1 OFFSET 20000
          )
        `);
      }
    } catch (err) {
      console.warn('[AuditLog] Yazma uyarısı:', err?.message);
    }
  }

  queryAuditLogs({ limit = 150, entityType = '', action = '', search = '' } = {}) {
    const safeLimit = Math.min(500, Math.max(10, Number(limit) || 150));
    const where = [];
    const params = { limit: safeLimit };

    if (entityType && entityType !== 'all') {
      where.push('entity_type = @entityType');
      params.entityType = String(entityType);
    }
    if (action && action !== 'all') {
      where.push('action = @action');
      params.action = String(action);
    }
    if (search && String(search).trim()) {
      where.push('(summary LIKE @q OR actor_name LIKE @q OR entity_type LIKE @q)');
      params.q = `%${String(search).trim()}%`;
    }

    const sql = `
      SELECT id, timestamp, actor_id AS actorId, actor_name AS actorName, actor_role AS actorRole,
             action, entity_type AS entityType, entity_id AS entityId, summary, meta
      FROM audit_logs
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY timestamp DESC
      LIMIT @limit
    `;

    return this.conn
      .prepare(sql)
      .all(params)
      .map((row) => ({
        ...row,
        meta: row.meta ? (() => { try { return JSON.parse(row.meta); } catch { return undefined; } })() : undefined,
      }));
  }

  getStats() {
    let sizeBytes = 0;
    try {
      sizeBytes = fs.statSync(this.sqlitePath).size;
      const walPath = `${this.sqlitePath}-wal`;
      if (fs.existsSync(walPath)) sizeBytes += fs.statSync(walPath).size;
    } catch {
      // ignore
    }
    const bucketRow = this.conn.prepare('SELECT COUNT(*) AS cnt FROM state_buckets').get();
    const auditRow = this.conn.prepare('SELECT COUNT(*) AS cnt FROM audit_logs').get();
    const journalMode = this.conn.pragma('journal_mode', { simple: true });
    return {
      engine: 'SQLite (better-sqlite3)',
      journalMode: String(journalMode || 'wal').toUpperCase(),
      filePath: 'server/data/school.db',
      sizeBytes,
      bucketCount: bucketRow?.cnt || 0,
      auditLogCount: auditRow?.cnt || 0,
    };
  }
}
