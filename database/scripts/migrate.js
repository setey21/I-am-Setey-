import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createPortfolioPool } from './db.js'

const migrationsDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')
const pool = createPortfolioPool()

try {
  await pool.query('CREATE EXTENSION IF NOT EXISTS pgcrypto')
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      migration_name text PRIMARY KEY,
      checksum text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `)

  const files = (await fs.readdir(migrationsDirectory))
    .filter((file) => /^\d{3}_.*\.sql$/.test(file))
    .sort()

  for (const file of files) {
    const sql = await fs.readFile(path.join(migrationsDirectory, file), 'utf8')
    const checksum = crypto.createHash('sha256').update(sql).digest('hex')
    const existing = await pool.query(
      'SELECT checksum FROM schema_migrations WHERE migration_name = $1',
      [file],
    )

    if (existing.rowCount > 0) {
      if (existing.rows[0].checksum !== checksum) {
        throw new Error(`Checksum mismatch for applied migration ${file}. Do not edit applied migrations; add a new migration.`)
      }
      continue
    }

    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(sql)
      await client.query(
        'INSERT INTO schema_migrations (migration_name, checksum) VALUES ($1, $2)',
        [file, checksum],
      )
      await client.query('COMMIT')
      console.log(`Applied ${file}`)
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  console.log(`Portfolio migrations complete: ${files.length} migration file(s) checked.`)
} finally {
  await pool.end()
}
