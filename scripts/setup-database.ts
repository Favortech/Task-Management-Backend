import { loadConfig, loadEnvFile } from '../src/infrastructure/config/env';
import { createPool } from '../src/infrastructure/database/connection-pool';
import { ensureDatabaseExists, ensureSchema } from '../src/infrastructure/database/schema-setup';

async function main(): Promise<void> {
  loadEnvFile();
  const config = loadConfig();
  const seed = !process.argv.includes('--no-seed');

  console.info(`Setting up database "${config.db.database}" on ${config.db.server}...`);

  await ensureDatabaseExists(config.db);
  console.info('  ✓ database exists');

  const pool = await createPool(config.db);
  try {
    await ensureSchema(pool, { seed });
    console.info(seed ? '  ✓ table and sample data ready' : '  ✓ table ready');
  } finally {
    await pool.close();
  }

  console.info('Done.');
}

main().catch((error: unknown) => {
  console.error('Database setup failed:', error);
  process.exit(1);
});
