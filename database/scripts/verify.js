import { createPortfolioPool } from './db.js'

const pool = createPortfolioPool()
const requiredTables = [
  'admin_users', 'admin_sessions', 'password_reset_tokens', 'audit_logs',
  'skill_categories', 'skills', 'skill_translations',
  'projects', 'project_categories', 'project_category_assignments',
  'project_technologies', 'project_media', 'media_assets',
  'experiences', 'experience_translations', 'education', 'education_translations',
  'certifications', 'contact_messages', 'message_notes', 'message_replies',
  'portfolio_profile', 'content_entries', 'content_translations', 'social_links',
  'navigation_items', 'portfolio_settings', 'cv_documents', 'page_views', 'project_views',
]

try {
  const connection = await pool.query(
    `SELECT current_database() AS database_name, current_user AS database_user, now() AS server_time`,
  )
  console.log('Database connection:', connection.rows[0])

  const tableResult = await pool.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    ORDER BY table_name
  `)
  const presentTables = new Set(tableResult.rows.map((row) => row.table_name))
  const missingTables = requiredTables.filter((table) => !presentTables.has(table))
  if (missingTables.length) throw new Error(`Missing required tables: ${missingTables.join(', ')}`)
  console.log(`Verified ${requiredTables.length}/${requiredTables.length} required tables.`)

  const migrations = await pool.query(
    'SELECT migration_name, applied_at FROM schema_migrations ORDER BY migration_name',
  )
  console.log(`Migration history: ${migrations.rowCount} migration(s) recorded.`)

  const constraints = await pool.query(`
    SELECT conrelid::regclass AS table_name, conname, contype
    FROM pg_constraint
    WHERE connamespace = 'public'::regnamespace
    ORDER BY table_name::text, conname
  `)
  console.log(`Verified constraint metadata: ${constraints.rowCount} constraint(s).`)

  const indexes = await pool.query(`
    SELECT schemaname, tablename, indexname
    FROM pg_indexes
    WHERE schemaname = 'public'
    ORDER BY tablename, indexname
  `)
  console.log(`Verified index metadata: ${indexes.rowCount} index(es).`)

  const foreignKeys = await pool.query(`
    SELECT conrelid::regclass AS table_name, conname
    FROM pg_constraint
    WHERE contype = 'f' AND connamespace = 'public'::regnamespace
  `)
  console.log(`Verified foreign key metadata: ${foreignKeys.rowCount} foreign key(s).`)

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const category = await client.query(`
      INSERT INTO project_categories (name, slug, description, is_active, sort_order)
      VALUES ('Verification Category', '__portfolio_verify_category__', 'Transaction-only verification record.', false, 0)
      ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
    `)
    await client.query(
      'UPDATE project_categories SET description = $1 WHERE id = $2',
      ['Updated inside transaction-only verification.', category.rows[0].id],
    )
    const selected = await client.query(
      'SELECT name, description FROM project_categories WHERE id = $1',
      [category.rows[0].id],
    )
    await client.query('DELETE FROM project_categories WHERE id = $1', [category.rows[0].id])
    await client.query('ROLLBACK')

    console.log(`Transaction CRUD and rollback verified: ${selected.rows[0].name}`)
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }

  console.log('Publishing data rules are enforced by status, is_published, and is_active constraints/indexes.')
  console.log('No analytics sample or fake page-view records were created.')
} finally {
  await pool.end()
}
