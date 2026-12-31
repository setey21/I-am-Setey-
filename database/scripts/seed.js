import { createPortfolioPool } from './db.js'

const pool = createPortfolioPool()

try {
  await pool.query('BEGIN')

  await pool.query(`
    INSERT INTO portfolio_profile
      (full_name, professional_title, short_bio, detailed_bio, location, email)
    SELECT *
    FROM (VALUES (
        'Setey Brhaney Haftie',
        'Full-Stack Web & Mobile Developer',
        'Computer Science graduate and Full-Stack Web & Mobile Developer.',
        'Background in full-stack web and mobile development, database systems, networking, and IT infrastructure.',
        'Gondar, Amhara, Ethiopia',
        'seteybrhaney8@gmail.com'
      )) AS seed(full_name, professional_title, short_bio, detailed_bio, location, email)
    WHERE NOT EXISTS (SELECT 1 FROM portfolio_profile)
  `)

  await pool.query(`
    INSERT INTO skill_categories (name, slug, description, sort_order, is_active)
    VALUES
      ('Frontend', 'frontend', 'Interface development with modern web technologies.', 10, true),
      ('Backend', 'backend', 'Server-side development and API integration.', 20, true),
      ('Mobile', 'mobile', 'Cross-platform mobile application development.', 30, true),
      ('Database', 'database', 'SQL, database operations, design, backup, and optimization.', 40, true),
      ('IT & Infrastructure', 'it-infrastructure', 'Systems, networking, user administration, and infrastructure.', 50, true),
      ('Tools', 'tools', 'Development, version control, and deployment workflows.', 60, true)
    ON CONFLICT (slug) DO NOTHING
  `)

  await pool.query(`
    INSERT INTO skills (category_id, name, slug, description, sort_order, is_published, is_active)
    SELECT c.id, s.name, s.slug, s.description, s.sort_order, true, true
    FROM (
      VALUES
        ('frontend','HTML5','html5','HTML5 markup.',10),
        ('frontend','CSS3','css3','CSS3 styling and responsive layouts.',20),
        ('frontend','JavaScript','javascript','JavaScript application development.',30),
        ('frontend','React.js','react-js','React interface development.',40),
        ('backend','Node.js','node-js','Server-side JavaScript development.',10),
        ('backend','Express.js','express-js','REST API development with Express.js.',20),
        ('mobile','React Native','react-native','Cross-platform mobile application development.',10),
        ('mobile','Expo','expo','React Native tooling and deployment.',20),
        ('database','PostgreSQL','postgresql','PostgreSQL database design and operations.',10),
        ('database','Oracle SQL','oracle-sql','Oracle SQL database operations.',20),
        ('it-infrastructure','Windows Server','windows-server','Windows Server administration.',10),
        ('it-infrastructure','Ubuntu Linux','ubuntu-linux','Linux system administration.',20),
        ('it-infrastructure','Active Directory','active-directory','Directory and user administration.',30),
        ('tools','Git','git','Source control and version management.',10),
        ('tools','GitHub','github','Repository and collaboration workflows.',20),
        ('tools','Vercel','vercel','Web application deployment.',30)
    ) AS s(category_slug,name,slug,description,sort_order)
    JOIN skill_categories c ON c.slug = s.category_slug
    ON CONFLICT (slug) DO NOTHING
  `)

  await pool.query(`
    INSERT INTO skill_translations (skill_id, language_code, display_name, description)
    SELECT s.id, 'en', s.name, s.description
    FROM skills s
    WHERE s.is_published = true
    ON CONFLICT (skill_id, language_code) DO UPDATE
    SET display_name = EXCLUDED.display_name,
        description = EXCLUDED.description
  `)

  await pool.query(`
    INSERT INTO experiences
      (organization, position, employment_type, location, description, start_date, end_date, is_current, is_published, sort_order)
    SELECT *
    FROM (VALUES
      ('University of Gondar Data Center'::varchar, 'IT, Network & Database Administration Intern'::varchar, 'Internship'::varchar, 'Gondar, Ethiopia'::varchar,
       'Worked in Windows Server and Ubuntu Linux environments while supporting infrastructure, users, and database operations.'::text,
       '2025-07-01'::date, '2025-09-30'::date, false, true, 10),
      ('Erkab Skills Training Organization'::varchar, 'Full-Stack Web & Mobile Development Trainee'::varchar, 'Professional training'::varchar, 'Ethiopia'::varchar,
       'Completed training covering React.js, React Native, Node.js, Express.js, PostgreSQL, authentication concepts, Git, GitHub, and deployment workflows.'::text,
       '2026-01-01'::date, NULL::date, false, true, 20)
    ) AS seed(organization, position, employment_type, location, description, start_date, end_date, is_current, is_published, sort_order)
    WHERE NOT EXISTS (
      SELECT 1 FROM experiences existing
      WHERE existing.organization = seed.organization AND existing.position = seed.position
    )
  `)

  await pool.query(`
    INSERT INTO education
      (institution, qualification, field_of_study, location, start_date, end_date, is_current, is_published, sort_order)
    SELECT *
    FROM (VALUES
      ('University of Gondar, Ethiopia'::varchar, 'B.Sc. in Computer Science'::varchar, 'Computer Science'::varchar, 'Gondar, Ethiopia'::varchar,
       NULL::text, '2022-01-01'::date, '2026-06-30'::date, false, true, 10)
    ) AS seed(institution, qualification, field_of_study, location, description, start_date, end_date, is_current, is_published, sort_order)
    WHERE NOT EXISTS (
      SELECT 1 FROM education existing
      WHERE existing.institution = seed.institution AND existing.qualification = seed.qualification
    )
  `)

  await pool.query(`
    INSERT INTO certifications
      (name, issuing_organization, issue_date, description, is_published, sort_order)
    SELECT *
    FROM (VALUES
      ('Full-Stack Web & Mobile App Development'::varchar, 'Erkab Skills Training Organization'::varchar, NULL::date,
       'Professional development training in full-stack web and mobile application development.'::text, true, 10),
      ('Employability & Entrepreneurship Skills'::varchar, 'CEED, University of Gondar'::varchar, '2026-06-01'::date,
       'Employability and entrepreneurship skills training.'::text, true, 20),
      ('English Language Proficiency'::varchar, 'Office of the Registrar, University of Gondar'::varchar, '2026-01-01'::date,
       'English language proficiency credential.'::text, true, 30)
    ) AS seed(name, issuing_organization, issue_date, description, is_published, sort_order)
    WHERE NOT EXISTS (
      SELECT 1 FROM certifications existing
      WHERE existing.name = seed.name AND existing.issuing_organization = seed.issuing_organization
    )
  `)

  await pool.query(`
    INSERT INTO project_categories (name, slug, description, is_active, sort_order)
    VALUES
      ('Enterprise Applications','enterprise-applications','Enterprise and business management applications.',true,10),
      ('Full-Stack Development','full-stack-development','Projects using frontend, backend, and database technologies.',true,20),
      ('Web Development','web-development','Web interfaces and applications.',true,30),
      ('Database Systems','database-systems','Database-oriented projects and systems.',true,40),
      ('Mobile Development','mobile-development','Cross-platform mobile applications.',true,50)
    ON CONFLICT (slug) DO NOTHING
  `)

  await pool.query(`
    INSERT INTO projects
      (title, slug, short_description, full_description, project_type, repository_url, live_demo_url,
       status, is_featured, sort_order, published_at)
    VALUES
      (
        'NEXORA Smart Business & Inventory Management System',
        'nexora',
        'A multi-company ERP platform for business administration, inventory, sales, reporting, and role-based operations.',
        'An enterprise-oriented platform organized around platform administration and company-level business operations.',
        'Enterprise Application',
        'https://github.com/setey21/Nexora-setey',
        'https://nexora-setey.vercel.app',
        'published', true, 10, now()
      ),
      (
        'TaskFlow Project & Task Management',
        'taskflow',
        'A project and task platform with JWT authentication and PostgreSQL-backed REST APIs.',
        'A project management implementation with backend authorization and project membership workflows.',
        'Full-Stack Application',
        'https://github.com/setey21/taskflow-backend',
        'https://workflow-frontend-weld.vercel.app',
        'published', false, 20, now()
      )
    ON CONFLICT (slug) DO UPDATE
    SET title = EXCLUDED.title,
        short_description = EXCLUDED.short_description,
        full_description = EXCLUDED.full_description,
        repository_url = EXCLUDED.repository_url,
        live_demo_url = EXCLUDED.live_demo_url,
        status = EXCLUDED.status,
        is_featured = EXCLUDED.is_featured,
        sort_order = EXCLUDED.sort_order,
        published_at = EXCLUDED.published_at,
        updated_at = now()
  `)

  await pool.query(`
    INSERT INTO project_category_assignments (project_id, category_id)
    SELECT p.id, c.id
    FROM projects p
    JOIN project_categories c ON
      (p.slug = 'nexora' AND c.slug = 'enterprise-applications')
      OR (p.slug = 'taskflow' AND c.slug = 'full-stack-development')
    ON CONFLICT DO NOTHING
  `)

  await pool.query('COMMIT')
  console.log('Verified portfolio seed completed.')
} catch (error) {
  await pool.query('ROLLBACK')
  throw error
} finally {
  await pool.end()
}
