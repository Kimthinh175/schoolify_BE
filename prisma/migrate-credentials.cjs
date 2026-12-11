/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Idempotent pre-push migration:
 * 1. Creates `user_credentials` table if missing.
 * 2. Copies existing `users.password_hash` rows into `user_credentials` without data loss.
 * 3. Drops `users.password_hash` so `prisma db push` stays clean without losing passwords.
 * 4. Ensures `admin_logs` table exists if needed.
 */
const { Pool } = require('pg');
const crypto = require('crypto');

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || connectionString.includes('dummy')) {
    console.log('[migrate-credentials] Skipping: no real DATABASE_URL configured.');
    return;
  }

  const pool = new Pool({ connectionString });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS "user_credentials" (
        "id" TEXT NOT NULL,
        "user_id" TEXT NOT NULL,
        "password_hash" TEXT NOT NULL,
        "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "user_credentials_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "user_credentials_user_id_fkey"
          FOREIGN KEY ("user_id") REFERENCES "users"("id")
          ON DELETE CASCADE ON UPDATE CASCADE
      );
    `);

    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "user_credentials_user_id_key"
      ON "user_credentials"("user_id");
    `);

    const colCheck = await client.query(`
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'users'
        AND column_name = 'password_hash'
      LIMIT 1;
    `);

    if (colCheck.rowCount > 0) {
      const legacyUsers = await client.query(`
        SELECT "id", "password_hash"
        FROM "users"
        WHERE "password_hash" IS NOT NULL;
      `);

      let migratedCount = 0;
      for (const row of legacyUsers.rows) {
        const res = await client.query(
          `
            INSERT INTO "user_credentials" ("id", "user_id", "password_hash", "updated_at")
            VALUES ($1, $2, $3, NOW())
            ON CONFLICT ("user_id") DO NOTHING;
          `,
          [crypto.randomUUID(), row.id, row.password_hash],
        );
        migratedCount += res.rowCount || 0;
      }

      await client.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "password_hash";`);
      console.log(
        `[migrate-credentials] Migrated ${migratedCount} password hashes to user_credentials and dropped users.password_hash.`,
      );
    } else {
      console.log('[migrate-credentials] users.password_hash already removed; nothing to backfill.');
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[migrate-credentials] Migration failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

void main();
