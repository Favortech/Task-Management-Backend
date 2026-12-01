import { loadConfig, loadEnvFile } from '../infrastructure/config/env';
import { createPool } from '../infrastructure/database/connection-pool';
import { MssqlTaskRepository } from '../infrastructure/database/mssql-task-repository';
import { ensureDatabaseExists, ensureSchema } from '../infrastructure/database/schema-setup';
import { consoleLogger } from '../infrastructure/logging/console-logger';
import { createApp } from '../presentation/http/app';
import { createTaskUseCases } from './container';

async function main(): Promise<void> {
  const logger = consoleLogger;

  loadEnvFile();
  const config = loadConfig();

  if (config.db.autoSetup) {
    await ensureDatabaseExists(config.db);
  }

  const pool = await createPool(config.db);
  logger.info(`Connected to SQL Server database "${config.db.database}"`);

  if (config.db.autoSetup) {
    await ensureSchema(pool, { seed: true });
    logger.info('Database schema is up to date');
  }

  const app = createApp({
    taskUseCases: createTaskUseCases(new MssqlTaskRepository(pool)),
    logger,
    corsOrigins: config.corsOrigins,
    logRequests: config.nodeEnv !== 'test',
  });

  // Express 5 passes startup errors (e.g. EADDRINUSE) to this callback.
  const server = app.listen(config.port, (error?: Error) => {
    if (error) {
      logger.error(`Could not start the API on port ${config.port}:`, error.message);
      void pool.close();
      process.exit(1);
    }
    logger.info(`API listening on http://localhost:${config.port}`);
  });

  const shutdown = (signal: NodeJS.Signals) => {
    logger.info(`${signal} received, shutting down...`);

    server.close(async () => {
      await pool.close();
      process.exit(0);
    });

    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

main().catch((error: unknown) => {
  console.error('Failed to start the server:', error);
  process.exit(1);
});
