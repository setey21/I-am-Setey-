import dotenv from 'dotenv'
import pg from 'pg'

dotenv.config({ path: '.env.local' })
dotenv.config()

export function createPortfolioPool() {
  const connectionString = process.env.PORTFOLIO_DATABASE_URL
  if (!connectionString) {
    throw new Error(
      'PORTFOLIO_DATABASE_URL is not configured. Set it to the dedicated SBH portfolio Neon database only.',
    )
  }
  let databaseTarget = ''
  try {
    const url = new URL(connectionString)
    databaseTarget = `${url.hostname}/${url.pathname}`
  } catch {
    throw new Error('PORTFOLIO_DATABASE_URL must be a valid PostgreSQL connection URL.')
  }
  if (/nexora/i.test(databaseTarget)) {
    throw new Error('Refusing a database URL whose host or database name appears to reference NEXORA.')
  }

  return new pg.Pool({
    connectionString,
    ssl: connectionString.includes('sslmode=require') ? { rejectUnauthorized: false } : undefined,
    max: 5,
  })
}
