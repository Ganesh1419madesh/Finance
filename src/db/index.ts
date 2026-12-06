import { readFileSync } from 'node:fs';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const connectionString = process.env.DATABASE_URL;
    if (connectionString) {
      const databaseUrl = new URL(connectionString);
      const caPath = process.env.DATABASE_SSL_CA_PATH;
      for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) {
        databaseUrl.searchParams.delete(key);
      }

      global._postgresPool = new Pool({
        connectionString: databaseUrl.toString(),
        ssl: {
          ...(caPath ? { ca: readFileSync(caPath, 'utf8') } : {}),
          rejectUnauthorized: true,
        },
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    } else {
      const requiredSettings = [
        'SQL_HOST',
        'SQL_USER',
        'SQL_PASSWORD',
        'SQL_DB_NAME',
      ];
      const missingSettings = requiredSettings.filter(
        (key) => !process.env[key]
      );
      if (missingSettings.length > 0) {
        throw new Error(
          `Database configuration missing. Set DATABASE_URL or configure: ${missingSettings.join(', ')}.`
        );
      }

      global._postgresPool = new Pool({
        host: process.env.SQL_HOST,
        user: process.env.SQL_USER,
        password: process.env.SQL_PASSWORD,
        database: process.env.SQL_DB_NAME,
        max: 10,
        connectionTimeoutMillis: 15000,
      });
    }

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });
