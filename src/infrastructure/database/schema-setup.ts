import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type sql from 'mssql';
import type { DatabaseConfig } from '../config/env';
import { createPool } from './connection-pool';

const DATABASE_DIR = path.resolve(__dirname, '..', '..', '..', 'database');

// "GO" is an SSMS/sqlcmd batch separator, not T-SQL, so the driver needs it split out.
function splitBatches(script: string): string[] {
  return script
    .split(/^\s*GO\s*;?\s*$/im)
    .map((batch) => batch.trim())
    .filter(Boolean);
}

export async function runSqlFile(pool: sql.ConnectionPool, fileName: string): Promise<void> {
  const script = await readFile(path.join(DATABASE_DIR, fileName), 'utf8');

  for (const batch of splitBatches(script)) {
    await pool.request().batch(batch);
  }
}

export async function ensureDatabaseExists(db: DatabaseConfig): Promise<void> {
  const master = await createPool(db, 'master');

  try {
    await master
      .request()
      .input('name', db.database)
      .batch(`
        IF DB_ID(@name) IS NULL
        BEGIN
          -- CREATE DATABASE can't take a parameter directly, so we build the
          -- statement. QUOTENAME wraps the name in [brackets] safely, which
          -- also handles names with spaces like [Task Management].
          DECLARE @sql NVARCHAR(400) = N'CREATE DATABASE ' + QUOTENAME(@name);
          EXEC (@sql);
        END
      `);
  } finally {
    await master.close();
  }
}

export async function ensureSchema(pool: sql.ConnectionPool, { seed }: { seed: boolean }): Promise<void> {
  await runSqlFile(pool, 'schema.sql');

  if (seed) {
    await runSqlFile(pool, 'seed.sql');
  }
}
