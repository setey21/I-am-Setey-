import bcrypt from 'bcryptjs'
import { createPortfolioPool } from './db.js'

const fullName = process.argv.find((value, index) => process.argv[index - 1] === '--name')
const email = process.argv.find((value, index) => process.argv[index - 1] === '--email')
const password = process.env.SBH_ADMIN_PASSWORD

if (!fullName || !email || !password) {
  throw new Error(
    'Usage: SBH_ADMIN_PASSWORD="..." npm run db:create-admin -- --name "Setey Brhaney Haftie" --email "you@example.com"',
  )
}
if (password.length < 20) throw new Error('SBH_ADMIN_PASSWORD must contain at least 20 characters.')

const normalizedEmail = email.trim().toLowerCase()
const pool = createPortfolioPool()

try {
  const passwordHash = await bcrypt.hash(password, 12)
  const result = await pool.query(
    `INSERT INTO admin_users (full_name, email, password_hash, status, password_changed_at)
     VALUES ($1, $2, $3, 'active', now())
     ON CONFLICT (email) DO UPDATE
     SET full_name = EXCLUDED.full_name,
         password_hash = EXCLUDED.password_hash,
         status = 'active',
         password_changed_at = now(),
         updated_at = now()
     RETURNING id, email`,
    [fullName, normalizedEmail, passwordHash],
  )
  console.log(`Created or updated active portfolio administrator: ${result.rows[0].email}`)
  console.log('Remove SBH_ADMIN_PASSWORD from the environment after this command completes.')
} finally {
  await pool.end()
}
