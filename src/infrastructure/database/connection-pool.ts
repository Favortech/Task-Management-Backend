import sql from 'mssql';
import type { DatabaseConfig } from '../config/env';

export async function createPool(
  db: DatabaseConfig,
  database: string = db.database,
): Promise<sql.ConnectionPool> {
  const pool =
    db.authType === 'windows' ? createWindowsAuthPool(db, database) : createSqlAuthPool(db, database);

  pool.on('error', (error: unknown) => {
    console.error('Unexpected SQL Server pool error:', error);
  });

  return pool.connect();
}

const poolSettings = { max: 10, min: 0, idleTimeoutMillis: 30_000 };

function createSqlAuthPool(db: DatabaseConfig, database: string): sql.ConnectionPool {
  return new sql.ConnectionPool({
    server: db.server,
    port: db.instanceName ? undefined : db.port,
    database,
    user: db.user,
    password: db.password,
    options: {
      instanceName: db.instanceName,
      encrypt: db.encrypt,
      trustServerCertificate: db.trustServerCertificate,
    },
    pool: poolSettings,
  });
}

function createWindowsAuthPool(db: DatabaseConfig, database: string): sql.ConnectionPool {
  // Windows-only native driver, so it is only loaded when Windows auth is used.
  const windowsSql = require('mssql/msnodesqlv8') as typeof import('mssql/msnodesqlv8');

  const server = db.instanceName ? `${db.server}\\${db.instanceName}` : db.server;

  const connectionString = [
    `Driver=${odbcValue(db.odbcDriver)}`,
    `Server=${odbcValue(server)}`,
    `Database=${odbcValue(database)}`,
    'Trusted_Connection=yes',
    `Encrypt=${db.encrypt ? 'yes' : 'no'}`,
    `TrustServerCertificate=${db.trustServerCertificate ? 'yes' : 'no'}`,
  ].join(';');

  const config: sql.config & { connectionString: string } = {
    connectionString,
    server: db.server,
    database,
    pool: poolSettings,
  };

  return new windowsSql.ConnectionPool(config) as unknown as sql.ConnectionPool;
}

function odbcValue(value: string): string {
  return `{${value.replace(/}/g, '}}')}}`;
}
