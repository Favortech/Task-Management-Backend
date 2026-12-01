import { existsSync } from 'node:fs';
import { z } from 'zod';

const booleanFromString = z
  .enum(['true', 'false'], { error: 'Expected "true" or "false"' })
  .transform((value) => value === 'true');

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),

    DB_AUTH_TYPE: z.enum(['windows', 'sql']).default('sql'),
    DB_SERVER: z.string().trim().min(1, 'DB_SERVER is required'),
    DB_PORT: z.coerce.number().int().positive().default(1433),
    DB_INSTANCE: optionalString,
    DB_NAME: z.string().trim().min(1, 'DB_NAME is required'),
    DB_USER: optionalString,
    DB_PASSWORD: optionalString,
    DB_ENCRYPT: booleanFromString.default(false),
    DB_TRUST_SERVER_CERTIFICATE: booleanFromString.default(true),
    DB_ODBC_DRIVER: z.string().trim().default('ODBC Driver 18 for SQL Server'),
    DB_AUTO_SETUP: booleanFromString.default(true),
  })
  .superRefine((vars, ctx) => {
    if (vars.DB_AUTH_TYPE === 'sql') {
      if (!vars.DB_USER) {
        ctx.addIssue({ code: 'custom', path: ['DB_USER'], message: 'DB_USER is required when DB_AUTH_TYPE=sql' });
      }
      if (!vars.DB_PASSWORD) {
        ctx.addIssue({ code: 'custom', path: ['DB_PASSWORD'], message: 'DB_PASSWORD is required when DB_AUTH_TYPE=sql' });
      }
    }
  });

export interface DatabaseConfig {
  authType: 'windows' | 'sql';
  server: string;
  port: number;
  instanceName?: string;
  database: string;
  user?: string;
  password?: string;
  encrypt: boolean;
  trustServerCertificate: boolean;
  odbcDriver: string;
  autoSetup: boolean;
}

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  corsOrigins: string[];
  db: DatabaseConfig;
}

export function loadEnvFile(path = '.env'): void {
  if (existsSync(path)) {
    process.loadEnvFile(path);
  }
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const result = envSchema.safeParse(env);

  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }

  const vars = result.data;

  return {
    nodeEnv: vars.NODE_ENV,
    port: vars.PORT,
    corsOrigins: vars.CORS_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    db: {
      authType: vars.DB_AUTH_TYPE,
      server: vars.DB_SERVER,
      port: vars.DB_PORT,
      instanceName: vars.DB_INSTANCE,
      database: vars.DB_NAME,
      user: vars.DB_USER,
      password: vars.DB_PASSWORD,
      encrypt: vars.DB_ENCRYPT,
      trustServerCertificate: vars.DB_TRUST_SERVER_CERTIFICATE,
      odbcDriver: vars.DB_ODBC_DRIVER,
      autoSetup: vars.DB_AUTO_SETUP,
    },
  };
}
