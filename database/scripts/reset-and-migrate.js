import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createPortfolioPool } from './db.js'

const confirmation = process.env.SBH_CONFIRM_RESET
if (confirmation !== 'YES_RESET_DEDICATED_PORTFOLIO_DB') {
  throw new Error(
    'Reset refused. Set SBH_CONFIRM_RESET=YES_RESET_DEDICATED_PORTFOLIO_DB only for the dedicated empty portfolio database.',
  )
}

const migrationsDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')
const pool = createPortfolioPool()

try {
  await pool.query('DROP SCHEMA public CASCADE')
  await pool.query('CREATE SCHEMA public')

  const files = (await fs.readdir(migrationsDirectory))
    .filter((file) => /^\d{3}_.*\.sql$/.test(file))
    .sort()

  for (const file of files) {
    const sql = await fs.readFile(path.join(migrationsDirectory, file), 'utf8')
    const checksum = crypto.createHash('sha256').update(sql).digest('hex')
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

  console.log(`Dedicated portfolio database rebuilt with ${files.length} migration file(s).`)
} finally {
  await pool.end()
}
