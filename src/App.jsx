import { useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight, ArrowUp, Award, BriefcaseBusiness, Check, ChevronRight, Code2,
  Download, ExternalLink, GraduationCap, Mail, MapPin, Menu, Moon, Phone, Sun, X,
} from 'lucide-react'
import {
  certifications, experience, navItems, personalInfo, projects, skills,
} from './data/content'
import { translations } from './data/translations'
import AdminDashboard from './AdminDashboard'

const copyrightYear = new Date().getFullYear()
const fadeUpVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: 'easeOut' } },
}
const reducedRevealVariants = {
  hidden: { opacity: 1, y: 0, scale: 1 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0 } },
}
const staggerVariants = {
  hidden: { opacity: 1 },
  visible: { opacity: 1, transition: { staggerChildren: 0.12, delayChildren: 0.04 } },
}
const reducedStaggerVariants = {
  hidden: { opacity: 1 },
  visible: { opacity: 1, transition: { staggerChildren: 0 } },
}
const sectionVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.75, ease: 'easeOut', staggerChildren: 0.08 },
  },
}
const reducedSectionVariants = {
  hidden: { opacity: 1, y: 0 },
  visible: { opacity: 1, y: 0, transition: { duration: 0, staggerChildren: 0 } },
}
const navEntranceVariants = {
  hidden: { opacity: 0, y: -14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
}
const navLinkVariants = {
  hidden: { opacity: 0, y: -8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } },
}
const heroNameVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: 'easeOut' } },
}
const profileVariants = {
  hidden: { opacity: 0, scale: 0.85 },
  visible: { opacity: 1, scale: 1, transition: { duration: 1.2, ease: 'easeOut' } },
}
const iconVariants = {
  hidden: { opacity: 0, scale: 0.78 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.45, ease: 'easeOut' } },
}
const timelineLineVariants = {
  hidden: { scaleY: 0 },
  visible: { scaleY: 1, transition: { duration: 0.85, ease: 'easeOut' } },
}
const projectCardVariants = {
  hidden: { opacity: 0, y: 18 },
  visible: (index) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: 'easeOut', delay: index * 0.12 },
  }),
  exit: { opacity: 0, y: 8, transition: { duration: 0.2, ease: 'easeIn' } },
}
const projectIllustrations = {
  'Web Development': '/images/illustrations/project-web.svg',
  'Mobile Development': '/images/illustrations/project-mobile.svg',
  'Database Systems': '/images/illustrations/project-data.svg',
}

function SectionTitle({ eyebrow, title, description, variants }) {
  return (
    <motion.header className="section-heading" variants={variants}>
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {description && <p className="section-description">{description}</p>}
    </motion.header>
  )
}

function AnimatedSection({ id, className = '', children, reducedMotion }) {
  return (
    <motion.section
      className={`section ${className}`.trim()}
      id={id}
      variants={reducedMotion ? reducedSectionVariants : sectionVariants}
      initial={reducedMotion ? false : 'hidden'}
      animate={reducedMotion ? 'visible' : undefined}
      whileInView={reducedMotion ? undefined : 'visible'}
      viewport={{ once: true, amount: 0.08 }}
    >
      {children}
    </motion.section>
  )
}

function NavigationLinks({ activeSection, scrollTo, reducedMotion, instance, t }) {
  const revealVariants = reducedMotion ? reducedRevealVariants : navLinkVariants
  const linkStaggerVariants = reducedMotion ? reducedStaggerVariants : staggerVariants

  return (
    <motion.div className="nav-links" variants={linkStaggerVariants} initial={reducedMotion ? false : 'hidden'} animate="visible">
      {navItems.map(([, id]) => (
        <motion.button
          key={id}
          type="button"
          className={activeSection === id ? 'active' : ''}
          aria-current={activeSection === id ? 'location' : undefined}
          variants={revealVariants}
          whileHover={reducedMotion ? undefined : { y: -1 }}
          whileTap={reducedMotion ? undefined : { scale: 0.98 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          onClick={() => scrollTo(id)}
        >
          {t.navigation[id]}
          {activeSection === id && <motion.span className="nav-active-indicator" layoutId={`active-nav-${instance}`} transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 36 }} />}
        </motion.button>
      ))}
    </motion.div>
  )
}

function NavigationActions({ theme, setTheme, language, setLanguage, cvDownloadUrl, reducedMotion, variants, t }) {
  return (
    <motion.div className="nav-actions" variants={variants}>
      <label className="language-switch" aria-label={t.language.label}>
        <select value={language} onChange={(event) => setLanguage(event.target.value)}>
          <option value="en">{t.language.english}</option>
          <option value="am">{t.language.amharic}</option>
          <option value="ti">{t.language.tigrinya}</option>
        </select>
      </label>
      <motion.button
        className="icon-button"
        type="button"
        aria-label={theme === 'dark' ? t.theme.switchToLight : t.theme.switchToDark}
        whileHover={reducedMotion ? undefined : { scale: 1.04 }}
        whileTap={reducedMotion ? undefined : { scale: 0.96 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        onClick={() => setTheme((value) => value === 'dark' ? 'light' : 'dark')}
      >
        {theme === 'dark' ? <Sun /> : <Moon />}
      </motion.button>
      <motion.a
        className="button button-small"
        href={cvDownloadUrl}
        download
        whileHover={reducedMotion ? undefined : { y: -2 }}
        whileTap={reducedMotion ? undefined : { scale: 0.98 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
      >
        <Download /> {t.education.download}
      </motion.a>
    </motion.div>
  )
}

function Portfolio() {
  const reducedMotionPreference = useReducedMotion()
  const reducedMotion = reducedMotionPreference === true
  const revealVariants = reducedMotion ? reducedRevealVariants : fadeUpVariants
  const listStaggerVariants = reducedMotion ? reducedStaggerVariants : staggerVariants
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem('theme')
    const savedPreferenceVersion = localStorage.getItem('theme-preference-version')
    return savedTheme === 'dark' || (savedTheme === 'light' && savedPreferenceVersion === '2')
      ? savedTheme
      : 'dark'
  })
  const [language, setLanguage] = useState(() => {
    const savedLanguage = localStorage.getItem('language')
    return savedLanguage === 'am' || savedLanguage === 'ti' ? savedLanguage : 'en'
  })
  const [cvDownloadUrl, setCvDownloadUrl] = useState('/Setey-Brhaney-Haftie-CV.pdf')
  const [cvLoadError, setCvLoadError] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState('home')
  const [projectFilter, setProjectFilter] = useState('All')
  const [showTop, setShowTop] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [formError, setFormError] = useState('')
  const [formStatus, setFormStatus] = useState('')
  const [contactTrap, setContactTrap] = useState('')
  const [sendingContact, setSendingContact] = useState(false)
  const t = translations[language] || translations.en

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
    localStorage.setItem('theme-preference-version', '2')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#101E30' : '#FFFFFF')
  }, [theme])

  useEffect(() => {
    localStorage.setItem('language', language)
    document.documentElement.lang = language === 'am' ? 'am' : language === 'ti' ? 'ti' : 'en'
    document.title = t.pageTitle
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.pageDescription)
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', t.pageTitle)
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', t.pageDescription)
  }, [language, t])

  useEffect(() => {
    let cancelled = false
    fetch('/api/cv', { cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('Could not check the current CV.')
        return response.json()
      })
      .then((result) => {
        if (!cancelled && result?.downloadUrl) setCvDownloadUrl(result.downloadUrl)
      })
      .catch(() => {
        if (!cancelled) setCvLoadError(true)
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const onScroll = () => {
      setShowTop(window.scrollY > 700)
      let current = 'home'
      for (const [, id] of navItems) {
        const section = document.getElementById(id)
        if (section && section.getBoundingClientRect().top <= 160) current = id
      }
      setActiveSection(current)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' })
    setMenuOpen(false)
  }

  const submitContact = async (event) => {
    event.preventDefault()
    if (!form.name.trim() || !form.email.trim() || !form.subject.trim() || !form.message.trim()) {
      setFormStatus('')
      setFormError(t.contact.errors.required)
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setFormStatus('')
      setFormError(t.contact.errors.invalidEmail)
      return
    }
    setFormError('')
    setFormStatus('')
    setSendingContact(true)
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, website: contactTrap }),
      })
      if (!(response.headers.get('content-type') || '').includes('application/json')) {
        throw new Error(t.contact.errors.serviceUnavailable)
      }
      try {
        await response.json()
      } catch {
        throw new Error(t.contact.errors.invalidResponse)
      }
      if (!response.ok) {
        const errorMessage = response.status === 503
          ? t.contact.errors.serviceUnavailable
          : response.status === 502
            ? t.contact.errors.deliveryFailed
            : response.status === 400
              ? t.contact.errors.invalidRequest
              : response.status === 403
                ? t.contact.errors.requestRejected
                : t.contact.errors.sendFailed
        throw new Error(errorMessage)
      }
      setForm({ name: '', email: '', subject: '', message: '' })
      setContactTrap('')
      setFormStatus(t.contact.errors.success)
    } catch (error) {
      setFormError(error instanceof TypeError
        ? t.contact.errors.connection
        : error instanceof Error ? error.message : t.contact.errors.sendFailed)
    } finally {
      setSendingContact(false)
    }
  }

  const filteredProjects = projectFilter === 'All'
    ? projects
    : projects.filter((project) => project.category === projectFilter)

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <a className="skip-link" href="#main">{t.accessibility.skipToContent}</a>
        <motion.nav
          className="navbar"
          aria-label={t.accessibility.primaryNavigation}
          variants={navEntranceVariants}
          initial={reducedMotion ? false : 'hidden'}
          animate="visible"
        >
          <motion.button
            className="brand"
            type="button"
            aria-label={t.accessibility.goHome}
            variants={reducedMotion ? reducedRevealVariants : navLinkVariants}
            whileHover={reducedMotion ? undefined : { y: -1 }}
            whileTap={reducedMotion ? undefined : { scale: 0.97 }}
            onClick={() => scrollTo('home')}
          >
            SBH<span>.</span>
          </motion.button>
          <motion.button
            className="menu-toggle"
            type="button"
            aria-label={menuOpen ? t.accessibility.closeMenu : t.accessibility.openMenu}
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            whileTap={reducedMotion ? undefined : { scale: 0.95 }}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={menuOpen ? 'close' : 'open'}
                className="menu-icon"
                initial={reducedMotion ? false : { opacity: 0, rotate: -20, scale: 0.85 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={reducedMotion ? undefined : { opacity: 0, rotate: 20, scale: 0.85 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                {menuOpen ? <X /> : <Menu />}
              </motion.span>
            </AnimatePresence>
          </motion.button>
          <div className="desktop-nav-content">
            <NavigationLinks activeSection={activeSection} scrollTo={scrollTo} reducedMotion={reducedMotion} instance="desktop" t={t} />
            <NavigationActions
              theme={theme}
              setTheme={setTheme}
              language={language}
              setLanguage={setLanguage}
              cvDownloadUrl={cvDownloadUrl}
              reducedMotion={reducedMotion}
              variants={reducedMotion ? reducedRevealVariants : fadeUpVariants}
              t={t}
            />
          </div>
          <div className="mobile-nav-position" id="primary-navigation">
            <AnimatePresence initial={false}>
              {menuOpen && (
                <motion.div
                  key="mobile-navigation"
                  className="mobile-nav-content"
                  initial={reducedMotion ? false : { opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: 'easeOut' }}
                >
                  <NavigationLinks activeSection={activeSection} scrollTo={scrollTo} reducedMotion={reducedMotion} instance="mobile" t={t} />
                  <NavigationActions
                    theme={theme}
                    setTheme={setTheme}
                    language={language}
                    setLanguage={setLanguage}
                    cvDownloadUrl={cvDownloadUrl}
                    reducedMotion={reducedMotion}
                    variants={reducedMotion ? reducedRevealVariants : fadeUpVariants}
                    t={t}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.nav>

      <main id="main">
        <AnimatedSection id="home" className="hero" reducedMotion={reducedMotion}>
          <motion.div className="hero-copy" variants={listStaggerVariants}>
            <motion.p className="eyebrow" variants={revealVariants}>{t.hero.hello}</motion.p>
            <motion.h1 variants={reducedMotion ? reducedRevealVariants : heroNameVariants}>{t.identity.name}</motion.h1>
            <motion.p className="hero-role" variants={revealVariants}>{t.identity.title}</motion.p>
            <motion.p className="hero-lead" variants={revealVariants}>{t.hero.lead}</motion.p>
            <motion.div className="hero-meta" variants={listStaggerVariants}>
              <motion.span variants={revealVariants}><MapPin /> {t.identity.location}</motion.span>
              <motion.span variants={revealVariants}><BriefcaseBusiness /> {t.education.degree}</motion.span>
            </motion.div>
            <motion.div className="button-row" variants={listStaggerVariants}>
              <motion.button className="button" type="button" variants={revealVariants} whileHover={reducedMotion ? undefined : { y: -3, scale: 1.02 }} whileTap={reducedMotion ? undefined : { scale: 0.97 }} transition={{ duration: 0.25, ease: 'easeOut' }} onClick={() => scrollTo('projects')}>{t.hero.projects} <ArrowRight /></motion.button>
              <motion.a className="button button-secondary" href={cvDownloadUrl} download variants={revealVariants} whileHover={reducedMotion ? undefined : { y: -3, scale: 1.02 }} whileTap={reducedMotion ? undefined : { scale: 0.97 }} transition={{ duration: 0.25, ease: 'easeOut' }}><Download /> {t.hero.download}</motion.a>
              <motion.button className="text-button" type="button" variants={revealVariants} whileHover={reducedMotion ? undefined : { x: 3 }} whileTap={reducedMotion ? undefined : { scale: 0.97 }} transition={{ duration: 0.25, ease: 'easeOut' }} onClick={() => scrollTo('contact')}>{t.hero.contact} <ChevronRight /></motion.button>
            </motion.div>
          </motion.div>
          <motion.div className="hero-visual" aria-label={t.accessibility.portraitAlt} variants={revealVariants}>
            <motion.div
              className="orbit orbit-one"
              aria-hidden="true"
              animate={reducedMotion ? undefined : { rotate: 360 }}
              transition={reducedMotion ? undefined : { duration: 20, repeat: Infinity, ease: 'linear' }}
            />
            <div className="orbit orbit-two" aria-hidden="true"></div>
            <motion.div className="profile-card" variants={reducedMotion ? reducedRevealVariants : profileVariants} whileHover={reducedMotion ? undefined : { scale: 1.02 }} transition={{ duration: 0.4, ease: 'easeOut' }}>
              <motion.div className="code-chip chip-top" animate={reducedMotion ? undefined : { y: [0, -5, 0] }} transition={reducedMotion ? undefined : { duration: 5, repeat: Infinity, ease: 'easeInOut' }}>{t.hero.developerBadge}</motion.div>
              <motion.img
                className="profile-photo"
                src="/images/setey.jpg"
                alt={t.accessibility.portraitAlt}
                width="720"
                height="1080"
                fetchPriority="high"
                whileHover={reducedMotion ? undefined : { scale: 1.035 }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
              />
              <motion.div className="code-chip chip-bottom" animate={reducedMotion ? undefined : { y: [0, 5, 0] }} transition={reducedMotion ? undefined : { duration: 5.5, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}>React.js + SQL</motion.div>
            </motion.div>
          </motion.div>
        </AnimatedSection>

        <AnimatedSection id="about" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.about.eyebrow} title={t.about.title} variants={revealVariants} />
          <motion.div className="about-grid" variants={listStaggerVariants}>
            <motion.div className="about-copy" variants={listStaggerVariants}>
              {t.about.paragraphs.map((paragraph, index) => (
                <motion.p key={index} variants={revealVariants}>
                  {paragraph.replace('{graduation}', t.education.graduation)}
                </motion.p>
              ))}
            </motion.div>
            <motion.div className="about-highlights" variants={listStaggerVariants}>
              <motion.div className="stats-grid" variants={listStaggerVariants}>
                {t.about.stats.map(({ value, label }) => (
                  <motion.article className="stat-card" key={label} variants={revealVariants} whileHover={reducedMotion ? undefined : { y: -3 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
                    <strong>{value}</strong>
                    <span>{label}</span>
                  </motion.article>
                ))}
              </motion.div>
            </motion.div>
          </motion.div>
        </AnimatedSection>

        <AnimatedSection id="skills" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.skills.eyebrow} title={t.skills.title} variants={revealVariants} />
          <motion.div className="card-grid skills-grid" variants={listStaggerVariants}>
            {skills.map((skill) => (
              <motion.article className="card skill-card" key={skill.category} variants={revealVariants} whileHover={reducedMotion ? undefined : { y: -4 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
                <motion.div className="card-icon" variants={reducedMotion ? reducedRevealVariants : iconVariants}><Code2 /></motion.div><h3>{t.skills.categories[skill.category]}</h3><p>{t.skills.descriptions[skill.category]}</p>
                <div className="tag-list">{skill.items.map((item) => <span key={item}>{item}</span>)}</div>
              </motion.article>
            ))}
          </motion.div>
        </AnimatedSection>

        <AnimatedSection id="experience" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.experience.eyebrow} title={t.experience.title} variants={revealVariants} />
          <motion.div className="timeline" variants={listStaggerVariants}>
            <motion.div className="timeline-line" aria-hidden="true" variants={reducedMotion ? reducedRevealVariants : timelineLineVariants} />
            {experience.map((item, index) => {
              const localizedExperience = t.experience.entries[index]
              return (
              <motion.article className="timeline-item" key={item.role} variants={revealVariants}>
                <motion.div className="timeline-marker" variants={reducedMotion ? reducedRevealVariants : iconVariants}></motion.div>
                <motion.div className="card experience-card" whileHover={reducedMotion ? undefined : { y: -3 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
                  <p className="experience-type">{localizedExperience.type}</p><h3>{localizedExperience.role}</h3>
                  <p className="experience-org">{localizedExperience.organization}</p><p className="experience-date">{localizedExperience.date}</p>
                  <p>{localizedExperience.description}</p>
                  <ul>{localizedExperience.points.map((point) => <li key={point}><Check /> <span>{point}</span></li>)}</ul>
                </motion.div>
              </motion.article>
              )
            })}
          </motion.div>
        </AnimatedSection>

        <AnimatedSection id="projects" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.projects.eyebrow} title={t.projects.title} description={t.projects.description} variants={revealVariants} />
          <motion.div className="filter-list" aria-label={t.accessibility.filterProjects} variants={revealVariants}>
            {['All', 'Web Development', 'Mobile Development', 'Database Systems'].map((filter) => (
              <motion.button type="button" key={filter} aria-pressed={projectFilter === filter} className={projectFilter === filter ? 'active' : ''} variants={revealVariants} whileHover={reducedMotion ? undefined : { y: -2 }} whileTap={reducedMotion ? undefined : { scale: 0.97 }} transition={{ duration: 0.25, ease: 'easeOut' }} onClick={() => setProjectFilter(filter)}>{filter === 'All' ? t.projects.all : t.projects.categories[filter]}</motion.button>
            ))}
          </motion.div>
          <motion.div className="card-grid project-grid" variants={listStaggerVariants}>
            <AnimatePresence mode="popLayout" initial={false}>
              {filteredProjects.map((project, index) => {
                const localizedProject = t.projects.items[projects.indexOf(project)]
                return (
                <motion.article
                  className="card project-card"
                  key={project.title}
                  layout={!reducedMotion}
                  variants={reducedMotion ? reducedRevealVariants : projectCardVariants}
                  custom={index}
                  initial={reducedMotion ? false : 'hidden'}
                  animate="visible"
                  exit={reducedMotion ? undefined : 'exit'}
                  whileHover={reducedMotion ? undefined : { y: -4 }}
                  transition={{ duration: reducedMotion ? 0 : 0.25, ease: 'easeOut', layout: { duration: 0.3 } }}
                >
                  <div className="project-visual">
                    <motion.img
                      src={projectIllustrations[project.category] || projectIllustrations['Web Development']}
                      alt={localizedProject.imageAlt.replace('{title}', localizedProject.title)}
                      loading="lazy"
                      whileHover={reducedMotion ? undefined : { scale: 1.04 }}
                      transition={{ duration: 0.4, ease: 'easeOut' }}
                    />
                    <span>{t.projects.categories[project.category]}</span>
                  </div>
                  <div className="project-body">
                    <p className="project-category">{t.projects.categories[project.category]}</p><h3>{localizedProject.title}</h3><p>{localizedProject.description}</p>
                    <p className="project-stack-label">{t.projects.relatedSkills}</p>
                    <div className="tag-list" aria-label={`${t.projects.relatedSkills}: ${localizedProject.title}`}>{project.stack.map((item) => <span key={item}>{item}</span>)}</div>
                    {project.placeholder && <p className="placeholder-note">{t.projects.verifiedNote}</p>}
                  </div>
                </motion.article>
                )
              })}
            </AnimatePresence>
          </motion.div>
        </AnimatedSection>

        <AnimatedSection id="education" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.education.eyebrow} title={t.education.title} variants={revealVariants} />
          <motion.div className="education-grid" variants={listStaggerVariants}>
            <motion.article className="card education-card" variants={revealVariants} whileHover={reducedMotion ? undefined : { y: -3 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
              <motion.div className="education-icon" variants={reducedMotion ? reducedRevealVariants : iconVariants}><GraduationCap /></motion.div>
              <div>
                <p className="education-label">{t.education.degreeLabel}</p>
                <h3>{t.education.degree}</h3>
                <p>{t.education.university}</p>
                <dl>
                  <div><dt>{t.education.graduationLabel}</dt><dd>{t.education.graduation}</dd></div>
                </dl>
              </div>
            </motion.article>
            <motion.div className="cv-actions" variants={revealVariants}>
              <div>
                <p className="cv-label">{t.education.cvHeading}</p>
                <strong>{t.education.cvTitle}</strong>
                <p className="cv-note">{t.education.cvDescription}</p>
                {cvLoadError && <p className="cv-note" role="status">{t.education.unavailable}</p>}
              </div>
              <motion.a className="button" href={cvDownloadUrl} download whileHover={reducedMotion ? undefined : { y: -2 }} whileTap={reducedMotion ? undefined : { scale: 0.98 }} transition={{ duration: 0.25, ease: 'easeOut' }}><Download /> {t.education.download}</motion.a>
            </motion.div>
          </motion.div>
        </AnimatedSection>

        <AnimatedSection id="certifications" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.certifications.eyebrow} title={t.certifications.title} variants={revealVariants} />
          <motion.div className="card-grid certification-grid" variants={listStaggerVariants}>
            {certifications.map((certificate, index) => {
              const localizedCertificate = t.certifications.items[index]
              return (
              <motion.article className="card certificate-card" key={certificate.title} variants={revealVariants} whileHover={reducedMotion ? undefined : { y: -4 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
                <motion.div className="certificate-icon" variants={reducedMotion ? reducedRevealVariants : iconVariants}><Award /></motion.div><p className="certificate-year">{localizedCertificate.year}</p><h3>{localizedCertificate.title}</h3><p>{localizedCertificate.organization}</p>
              </motion.article>
              )
            })}
          </motion.div>
        </AnimatedSection>

        <AnimatedSection id="contact" className="contact-section" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.contact.eyebrow} title={t.contact.title} variants={revealVariants} />
          <motion.p className="contact-intro" variants={revealVariants}>{t.contact.intro}</motion.p>
          <motion.div className="contact-grid" variants={listStaggerVariants}>
            <motion.div className="contact-details" variants={listStaggerVariants}>
              <motion.a href={`mailto:${personalInfo.email}`} variants={revealVariants} whileHover={reducedMotion ? undefined : { x: 4 }} transition={{ duration: 0.25, ease: 'easeOut' }}><motion.span variants={reducedMotion ? reducedRevealVariants : iconVariants}><Mail /></motion.span><div><small>{t.contact.labels.email}</small><strong>{personalInfo.email}</strong></div></motion.a>
              {personalInfo.phones.map((phone) => <motion.a href={`tel:${phone.replace(/\s/g, '')}`} key={phone} variants={revealVariants} whileHover={reducedMotion ? undefined : { x: 4 }} transition={{ duration: 0.25, ease: 'easeOut' }}><motion.span variants={reducedMotion ? reducedRevealVariants : iconVariants}><Phone /></motion.span><div><small>{t.contact.labels.phone}</small><strong>{phone}</strong></div></motion.a>)}
              <motion.div className="contact-detail" variants={revealVariants}><motion.span variants={reducedMotion ? reducedRevealVariants : iconVariants}><MapPin /></motion.span><div><small>{t.contact.labels.location}</small><strong>{t.identity.location}</strong></div></motion.div>
              {personalInfo.github.map((github) => <motion.a href={github} target="_blank" rel="noreferrer" key={github} variants={revealVariants} whileHover={reducedMotion ? undefined : { x: 4 }} transition={{ duration: 0.25, ease: 'easeOut' }}><motion.span variants={reducedMotion ? reducedRevealVariants : iconVariants}><ExternalLink /></motion.span><div><small>{t.contact.labels.github}</small><strong>{github.replace('https://', '')}</strong></div></motion.a>)}
              <motion.a href={personalInfo.portfolio} target="_blank" rel="noreferrer" variants={revealVariants} whileHover={reducedMotion ? undefined : { x: 4 }} transition={{ duration: 0.25, ease: 'easeOut' }}><motion.span variants={reducedMotion ? reducedRevealVariants : iconVariants}><ExternalLink /></motion.span><div><small>{t.contact.labels.portfolio}</small><strong>{personalInfo.portfolio.replace(/^https?:\/\//, '')}</strong></div></motion.a>
            </motion.div>
            <motion.form className="contact-form" variants={revealVariants} onSubmit={submitContact} noValidate aria-busy={sendingContact}>
              <label className="contact-trap" aria-hidden="true">{t.accessibility.leaveFieldEmpty}<input tabIndex={-1} autoComplete="off" value={contactTrap} onChange={(event) => setContactTrap(event.target.value)} /></label>
              <div className="form-row">
                <label htmlFor="contact-name">{t.contact.form.fullName}<input id="contact-name" name="name" autoComplete="name" required value={form.name} onChange={(event) => { setForm({ ...form, name: event.target.value }); setFormError(''); setFormStatus('') }} placeholder={t.contact.form.namePlaceholder} /></label>
                <label htmlFor="contact-email">{t.contact.form.email}<input id="contact-email" name="email" type="email" autoComplete="email" required value={form.email} onChange={(event) => { setForm({ ...form, email: event.target.value }); setFormError(''); setFormStatus('') }} placeholder={t.contact.form.emailPlaceholder} /></label>
              </div>
              <label htmlFor="contact-subject">{t.contact.form.subject}<input id="contact-subject" name="subject" required value={form.subject} onChange={(event) => { setForm({ ...form, subject: event.target.value }); setFormError(''); setFormStatus('') }} placeholder={t.contact.form.subjectPlaceholder} /></label>
              <label htmlFor="contact-message">{t.contact.form.message}<textarea id="contact-message" name="message" required value={form.message} onChange={(event) => { setForm({ ...form, message: event.target.value }); setFormError(''); setFormStatus('') }} placeholder={t.contact.form.messagePlaceholder} rows="6" /></label>
              {formError && <p className="form-error" role="alert">{formError}</p>}
              {formStatus && <p className="form-success" role="status">{formStatus}</p>}
              <motion.button className="button" type="submit" disabled={sendingContact} whileHover={reducedMotion || sendingContact ? undefined : { y: -2 }} whileTap={reducedMotion || sendingContact ? undefined : { scale: 0.98 }} transition={{ duration: 0.25, ease: 'easeOut' }}>{sendingContact ? t.contact.form.sending : t.contact.form.send} <Mail /></motion.button>
            </motion.form>
          </motion.div>
        </AnimatedSection>
      </main>

      <motion.footer
        variants={reducedMotion ? reducedSectionVariants : sectionVariants}
        initial={reducedMotion ? false : 'hidden'}
        animate={reducedMotion ? 'visible' : undefined}
        whileInView={reducedMotion ? undefined : 'visible'}
        viewport={{ once: true, amount: 0.15 }}
      >
        <motion.div className="footer-main" variants={listStaggerVariants}>
          <motion.div variants={revealVariants}><motion.button className="brand footer-brand" type="button" whileHover={reducedMotion ? undefined : { y: -1 }} onClick={() => scrollTo('home')}>SBH<span>.</span></motion.button><p>{t.identity.title}<br />| {t.identity.roleLine}</p></motion.div>
          <motion.div variants={revealVariants}><h3>{t.footer.quickNavigation}</h3><div className="footer-links">{navItems.map(([, id]) => <motion.button type="button" key={id} whileHover={reducedMotion ? undefined : { x: 3 }} onClick={() => scrollTo(id)}>{t.navigation[id]}</motion.button>)}</div></motion.div>
          <motion.div variants={revealVariants}><h3>{t.footer.profiles}</h3>{personalInfo.github.map((github) => <motion.a href={github} target="_blank" rel="noreferrer" key={github} whileHover={reducedMotion ? undefined : { x: 3 }}><ExternalLink /> {t.contact.labels.github}</motion.a>)}<motion.a href={personalInfo.portfolio} target="_blank" rel="noreferrer" whileHover={reducedMotion ? undefined : { x: 3 }}><ExternalLink /> {t.contact.labels.portfolio}</motion.a><motion.a href={`mailto:${personalInfo.email}`} whileHover={reducedMotion ? undefined : { x: 3 }}><Mail /> {t.contact.labels.email}</motion.a></motion.div>
        </motion.div>
        <motion.div className="footer-bottom" variants={revealVariants}><p>{t.footer.copyright.replace('{year}', copyrightYear)}</p></motion.div>
      </motion.footer>

      <AnimatePresence>
        {showTop && (
          <motion.button className="back-to-top" type="button" aria-label={t.accessibility.backToTop} initial={reducedMotion ? false : { opacity: 0, scale: 0.85, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={reducedMotion ? undefined : { opacity: 0, scale: 0.85, y: 8 }} whileHover={reducedMotion ? undefined : { y: -3 }} whileTap={reducedMotion ? undefined : { scale: 0.94 }} transition={{ duration: 0.25, ease: 'easeOut' }} onClick={() => scrollTo('home')}><ArrowUp /></motion.button>
        )}
      </AnimatePresence>
      </div>
    </MotionConfig>
  )
}

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  return path === '/admin' ? <AdminDashboard /> : <Portfolio />
}
