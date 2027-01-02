import { Suspense, lazy, useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight, ArrowUp, Award, BriefcaseBusiness, Check, ChevronRight, Code2,
  Download, ExternalLink, Eye, GraduationCap, Mail, MapPin, Menu, Moon, Phone, Quote,
  Sun, X,
} from 'lucide-react'
import {
  certifications, experience, navItems, personalInfo, skills,
} from './data/content'
import { projects as realProjects } from './data/projects'
import CertificateImage from './components/CertificateImage'
import ServicesPage from './pages/ServicesPage'
import BlogPage from './pages/BlogPage'
import BlogArticlePage from './pages/BlogArticlePage'
import ResumePage from './pages/ResumePage'
import PrivacyPage from './pages/PrivacyPage'
import NotFoundPage from './pages/NotFoundPage'
import DynamicProjectPage from './pages/DynamicProjectPage'
import CertificationDetail from './pages/CertificationDetail'
import { publicApi } from './api/publicApi'
import { publishedContentOrFallback } from './utils/publicContent'
import { withPortfolioFallback } from './utils/profileLinks'
import { formatYearRange } from './utils/dateRange'
import { filterSkillGroups, groupPublishedSkills } from './utils/skillGroups'
import ProjectMediaImage from './components/ProjectMediaImage'
import ProjectPreviewDialog from './components/ProjectPreviewDialog'
import { applyTheme, getInitialTheme, persistTheme } from './utils/theme'
import { MOTION_DURATION, MOTION_EASING, motionTransition } from './utils/motionTokens'
import { LanguageProvider, LanguageSelector } from './i18n/LanguageContext'
import { useLanguage } from './i18n/language'

const AdminDashboard = lazy(() => import('./AdminDashboard'))
const AdminPasswordRecovery = lazy(() => import('./AdminPasswordRecovery'))
const copyrightYear = new Date().getFullYear()
const ERKAB_WEBSITE_URL = 'https://erkab-website.vercel.app/'
const fadeUpVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: motionTransition(false, 'enter', 'enter') },
}
const reducedRevealVariants = {
  hidden: { opacity: 1, y: 0, scale: 1 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0 } },
}
const staggerVariants = {
  hidden: { opacity: 1 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05, delayChildren: 0.02 } },
}
const reducedStaggerVariants = {
  hidden: { opacity: 1 },
  visible: { opacity: 1, transition: { staggerChildren: 0 } },
}
const sectionVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { ...motionTransition(false, 'enter', 'enter'), staggerChildren: 0.05 },
  },
}
const reducedSectionVariants = {
  hidden: { opacity: 1, y: 0 },
  visible: { opacity: 1, y: 0, transition: { duration: 0, staggerChildren: 0 } },
}
const navEntranceVariants = {
  hidden: { opacity: 0, y: -10 },
  visible: { opacity: 1, y: 0, transition: motionTransition(false, 'enter', 'enter') },
}
const navLinkVariants = {
  hidden: { opacity: 0, y: -8 },
  visible: { opacity: 1, y: 0, transition: motionTransition(false, 'standard', 'enter') },
}
const heroNameVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: motionTransition(false, 'enter', 'enter') },
}
const profileVariants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: { opacity: 1, scale: 1, transition: motionTransition(false, 'ambient', 'enter') },
}
const iconVariants = {
  hidden: { opacity: 0, scale: 0.92 },
  visible: { opacity: 1, scale: 1, transition: motionTransition(false, 'standard', 'enter') },
}
const timelineLineVariants = {
  hidden: { scaleY: 0 },
  visible: { scaleY: 1, transition: motionTransition(false, 'enter', 'enter') },
}
const projectCardVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: (index) => ({
    opacity: 1,
    y: 0,
    transition: { ...motionTransition(false, 'ambient', 'enter'), delay: Math.min(index, 4) * 0.045 },
  }),
  exit: { opacity: 0, y: 8, transition: motionTransition(false, 'exit', 'exit') },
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
      {description && <p className="section-description prose-copy">{description}</p>}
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

function NavigationActions({ theme, onToggleTheme, language, setLanguage, cvDownloadUrl, reducedMotion, variants, t }) {
  return (
    <motion.div className="nav-actions" variants={variants}>
      <LanguageSelector language={language} setLanguage={setLanguage} labels={t.language} />
      <motion.button
        className="icon-button"
        type="button"
        aria-label={theme === 'dark' ? t.theme.switchToLight : t.theme.switchToDark}
        aria-pressed={theme === 'dark'}
        whileHover={reducedMotion ? undefined : { scale: 1.04 }}
        whileTap={reducedMotion ? undefined : { scale: 0.96 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        onClick={onToggleTheme}
      >
        {theme === 'dark' ? <Sun /> : <Moon />}
      </motion.button>
      {cvDownloadUrl && (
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
      )}
    </motion.div>
  )
}

function Portfolio() {
  const fallbackCvDownloadUrl = '/images/seteysetey22%20(1).pdf'
  const reducedMotionPreference = useReducedMotion()
  const reducedMotion = reducedMotionPreference === true
  const revealVariants = reducedMotion ? reducedRevealVariants : fadeUpVariants
  const listStaggerVariants = reducedMotion ? reducedStaggerVariants : staggerVariants
  const [theme, setTheme] = useState(getInitialTheme)
  const { language, setLanguage, t } = useLanguage()
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState('home')
  const [projectFilter, setProjectFilter] = useState('All')
  const [projectSearch, setProjectSearch] = useState('')
  const [projectPreview, setProjectPreview] = useState(null)
  const [skillSearch, setSkillSearch] = useState('')
  const [liveProfile, setLiveProfile] = useState(null)
  const [liveSkills, setLiveSkills] = useState([])
  const [liveProjects, setLiveProjects] = useState([])
  const [liveVideos, setLiveVideos] = useState([])
  const [liveEducation, setLiveEducation] = useState([])
  const [liveExperience, setLiveExperience] = useState([])
  const [liveCertifications, setLiveCertifications] = useState([])
  const [liveTestimonials, setLiveTestimonials] = useState([])
  const [liveSocialLinks, setLiveSocialLinks] = useState([])
  const [liveResume, setLiveResume] = useState(null)
  const [loadedPublicContent, setLoadedPublicContent] = useState({ language: null, resources: {} })
  const [showTop, setShowTop] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [formError, setFormError] = useState('')
  const [formStatus, setFormStatus] = useState('')
  const [contactTrap, setContactTrap] = useState('')
  const [sendingContact, setSendingContact] = useState(false)
  const publicContentLoaded = loadedPublicContent.language === language
    ? loadedPublicContent.resources
    : {}
  const cvDownloadUrl = publicContentLoaded.resume
    ? liveResume?.public_url || ''
    : fallbackCvDownloadUrl

  function toggleTheme() {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    applyTheme(nextTheme)
    persistTheme(nextTheme)
    setTheme(nextTheme)
  }

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined
    const channel = new BroadcastChannel('sbh-portfolio-content')
    channel.onmessage = (event) => {
      if (event.data?.type === 'published-content-updated') window.location.reload()
    }
    return () => channel.close()
  }, [])

  useEffect(() => {
    document.title = t.pageTitle
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.pageDescription)
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', t.pageTitle)
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', t.pageDescription)
  }, [language, t])

  useEffect(() => {
    let cancelled = false
    const resources = [
      { key: 'profile', load: () => publicApi.profile(language), apply: (value) => setLiveProfile(value.item) },
      { key: 'skills', load: () => publicApi.skills({ language }), apply: (value) => setLiveSkills(value.items || []) },
      { key: 'projects', load: () => publicApi.projects({ language }), apply: (value) => setLiveProjects(value.items || []) },
      { key: 'videos', load: () => publicApi.videos(language), apply: (value) => setLiveVideos(value.items || []) },
      { key: 'education', load: () => publicApi.education(language), apply: (value) => setLiveEducation(value.items || []) },
      { key: 'experience', load: () => publicApi.experience(language), apply: (value) => setLiveExperience(value.items || []) },
      { key: 'certifications', load: () => publicApi.certifications(language), apply: (value) => setLiveCertifications(value.items || []) },
      { key: 'testimonials', load: () => publicApi.testimonials(language), apply: (value) => setLiveTestimonials(value.items || []) },
      { key: 'socialLinks', load: () => publicApi.socialLinks(), apply: (value) => setLiveSocialLinks(value.items || []) },
      { key: 'resume', load: () => publicApi.resume(language), apply: (value) => setLiveResume(value.item || null) },
    ]
    Promise.allSettled(resources.map(({ load }) => load())).then((results) => {
      if (cancelled) return
      const loadedResources = {}
      results.forEach((result, index) => {
        if (result.status !== 'fulfilled') return
        resources[index].apply(result.value)
        loadedResources[resources[index].key] = true
      })
      setLoadedPublicContent({ language, resources: loadedResources })
    })
    return () => { cancelled = true }
  }, [language])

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
      await publicApi.contact({ ...form, website: contactTrap })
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

  const liveProjectSource = liveProjects.map((project) => {
    const category = project.categories?.[0]?.name
    return {
      id: project.id,
      slug: project.slug,
      title: project.title,
      category: typeof category === 'string'
        ? category
        : category?.[language] || category?.en || Object.values(category || {})[0] || t.projects.genericCategory,
      description: project.short_description || project.full_description || '',
      coverImage: project.cover_url || '',
      stack: (project.technologies || []).map((technology) => typeof technology === 'string' ? technology : technology.name).filter(Boolean),
      github: project.source_code_url,
      live: project.live_url,
      featured: project.is_featured,
      details: `/projects/${encodeURIComponent(project.slug)}`,
      record: project,
    }
  })
  const localizedFallbackProjects = realProjects.map((project) => ({
    ...project,
    ...t.projects.fallbackProjects[project.id],
  }))
  const projectSource = publishedContentOrFallback(
    publicContentLoaded.projects,
    liveProjectSource,
    localizedFallbackProjects,
  )
  const filteredProjects = projectSource.filter((project) => {
    const categoryMatches = projectFilter === 'All' || project.category === projectFilter
    const query = projectSearch.trim().toLowerCase()
    const searchMatches = !query || [
      project.title,
      project.description,
      project.category,
      ...(project.stack || []),
    ].some((value) => String(value).toLowerCase().includes(query))
    return categoryMatches && searchMatches
  })

  const projectCategories = ['All', ...new Set(projectSource.map((project) => project.category))]
  const filteredSkills = skills.filter((skill) => {
    const query = skillSearch.trim().toLowerCase()
    return !query || [
      skill.category,
      skill.description,
      ...skill.items,
    ].some((value) => String(value).toLowerCase().includes(query))
  })

  const skillGroups = publishedContentOrFallback(
    publicContentLoaded.skills,
    groupPublishedSkills(liveSkills),
    filteredSkills,
  )
  const displayedSkillGroups = filterSkillGroups(skillGroups, skillSearch)
  const experienceItems = publishedContentOrFallback(
    publicContentLoaded.experience,
    liveExperience,
    experience,
  )
  const certificationItems = publishedContentOrFallback(
    publicContentLoaded.certifications,
    liveCertifications,
    certifications,
  )
  const educationItems = publishedContentOrFallback(
    publicContentLoaded.education,
    liveEducation,
    [],
  )
  const socialLinks = publishedContentOrFallback(
    publicContentLoaded.socialLinks,
    liveSocialLinks,
    personalInfo.github.map((url) => ({ url, label: 'GitHub' })),
  ).filter((link) => link.url)
  const profileLinks = withPortfolioFallback(socialLinks, personalInfo.portfolio, t.contact.labels.portfolio)
  const contactEmail = publicContentLoaded.profile
    ? liveProfile?.contact_email || ''
    : personalInfo.email
  const contactPhones = publicContentLoaded.profile
    ? liveProfile?.contact_phone ? [liveProfile.contact_phone] : []
    : personalInfo.phones
  const biography = publicContentLoaded.profile
    ? liveProfile?.biography ? [liveProfile.biography] : []
    : t.about.paragraphs.map((paragraph) => paragraph.replace('{graduation}', t.education.graduation))

  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ duration: MOTION_DURATION.standard, ease: MOTION_EASING.standard }}
    >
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
              onToggleTheme={toggleTheme}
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
                    onToggleTheme={toggleTheme}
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
            <motion.h1 variants={reducedMotion ? reducedRevealVariants : heroNameVariants}>{publicContentLoaded.profile ? liveProfile?.full_name || '' : t.identity.name}</motion.h1>
            <motion.p className="hero-role" variants={revealVariants}>{publicContentLoaded.profile ? liveProfile?.headline || '' : t.identity.title}</motion.p>
            <motion.p className="hero-lead prose-copy" variants={revealVariants}>{t.hero.lead}</motion.p>
            <motion.div className="hero-meta" variants={listStaggerVariants}>
              {(publicContentLoaded.profile ? liveProfile?.location : t.identity.location) && <motion.span variants={revealVariants}><MapPin /> {publicContentLoaded.profile ? liveProfile.location : t.identity.location}</motion.span>}
              {(educationItems[0]?.qualification || !publicContentLoaded.education) && <motion.span variants={revealVariants}><BriefcaseBusiness /> {educationItems[0]?.qualification || t.education.degree}</motion.span>}
            </motion.div>
            <motion.div className="button-row" variants={listStaggerVariants}>
              <motion.button className="button" type="button" variants={revealVariants} whileHover={reducedMotion ? undefined : { y: -3, scale: 1.02 }} whileTap={reducedMotion ? undefined : { scale: 0.97 }} transition={{ duration: 0.25, ease: 'easeOut' }} onClick={() => scrollTo('projects')}>{t.hero.projects} <ArrowRight /></motion.button>
              {cvDownloadUrl && <motion.a className="button button-secondary" href={cvDownloadUrl} download variants={revealVariants} whileHover={reducedMotion ? undefined : { y: -3, scale: 1.02 }} whileTap={reducedMotion ? undefined : { scale: 0.97 }} transition={{ duration: 0.25, ease: 'easeOut' }}><Download /> {t.hero.download}</motion.a>}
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
            <motion.div className="profile-card" variants={reducedMotion ? reducedRevealVariants : profileVariants} whileHover={reducedMotion ? undefined : { scale: 1.02 }} transition={motionTransition(reducedMotion, 'standard')}>
              <motion.div className="code-chip chip-top" animate={reducedMotion ? undefined : { y: [0, -5, 0] }} transition={reducedMotion ? undefined : { duration: 5, repeat: Infinity, ease: 'easeInOut' }}>{t.hero.developerBadge}</motion.div>
              <motion.img
                className="profile-photo"
                src={(publicContentLoaded.profile ? liveProfile?.profile_image_url : '') || '/images/setey.jpg'}
                alt={t.accessibility.portraitAlt}
                width="720"
                height="1080"
                fetchPriority="high"
                whileHover={reducedMotion ? undefined : { scale: 1.035 }}
                transition={motionTransition(reducedMotion, 'standard')}
              />
              <motion.div className="code-chip chip-bottom" animate={reducedMotion ? undefined : { y: [0, 5, 0] }} transition={reducedMotion ? undefined : { duration: 5.5, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}>React.js + SQL</motion.div>
            </motion.div>
          </motion.div>
        </AnimatedSection>

        <AnimatedSection id="about" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.about.eyebrow} title={t.about.title} variants={revealVariants} />
          <motion.div className="about-grid" variants={listStaggerVariants}>
            <motion.div className="about-copy" variants={listStaggerVariants}>
              {biography.map((paragraph, index) => (
                <motion.p className="prose-copy" key={index} variants={revealVariants}>
                  {paragraph}
                </motion.p>
              ))}
              {publicContentLoaded.profile && biography.length === 0 && <p className="public-empty-state">{t.about.biographyUnavailable}</p>}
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
              <motion.div className="about-languages" variants={revealVariants}>
                <p className="languages-label">{t.about.languagesTitle}</p>
                <div className="tag-list">
                  {t.about.languages.map((language) => <span key={language}>{language}</span>)}
                </div>
              </motion.div>
            </motion.div>
          </motion.div>
        </AnimatedSection>

        <AnimatedSection id="skills" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.skills.eyebrow} title={t.skills.title} variants={revealVariants} />
          <label className="content-search">
            <span>{t.skills.searchLabel}</span>
            <input type="search" value={skillSearch} onChange={(event) => setSkillSearch(event.target.value)} placeholder={t.skills.searchPlaceholder} />
          </label>
          <motion.div className="card-grid skills-grid" variants={listStaggerVariants}>
            {displayedSkillGroups.map((skill) => (
              <motion.article className="card skill-card" key={skill.category} variants={revealVariants} whileHover={reducedMotion ? undefined : { y: -4 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
                <motion.div className="card-icon" variants={reducedMotion ? reducedRevealVariants : iconVariants}><Code2 /></motion.div><h3>{t.skills.categories[skill.category] || skill.category}</h3><p className="prose-copy-sm">{t.skills.descriptions[skill.category] || skill.description}</p>
                <div className="tag-list">{skill.items.map((item) => (
                  <span key={typeof item === 'string' ? item : item.id}>{typeof item === 'string' ? item : item.name}</span>
                ))}</div>
              </motion.article>
            ))}
            {displayedSkillGroups.length === 0 && <p className="public-empty-state">{skillSearch.trim() ? t.skills.noResults : t.skills.empty}</p>}
          </motion.div>
        </AnimatedSection>

        <AnimatedSection id="experience" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.experience.eyebrow} title={t.experience.title} variants={revealVariants} />
          <motion.div className="timeline" variants={listStaggerVariants}>
            <motion.div className="timeline-line" aria-hidden="true" variants={reducedMotion ? reducedRevealVariants : timelineLineVariants} />
            {experienceItems.map((item, index) => {
              const localizedExperience = publicContentLoaded.experience ? {
                type: t.experience.types[item.employment_type] || item.employment_type || t.experience.eyebrow,
                role: item.position,
                organization: item.organization,
                date: formatYearRange(item.start_date, item.end_date),
                description: item.description,
                points: [],
              } : t.experience.entries[index]
              return (
              <motion.article className="timeline-item" key={item.role || item.position || item.id} variants={revealVariants}>
                <motion.div className="timeline-marker" variants={reducedMotion ? reducedRevealVariants : iconVariants}></motion.div>
                <motion.div className="card experience-card" whileHover={reducedMotion ? undefined : { y: -3 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
                  <p className="experience-type">{localizedExperience.type}</p><h3>{localizedExperience.role}</h3>
                  <p className="experience-org">
                    {item.organization === 'Erkab Skills Training Organization'
                      ? <a href={ERKAB_WEBSITE_URL} target="_blank" rel="noopener noreferrer">{localizedExperience.organization} <ExternalLink aria-hidden="true" /></a>
                      : localizedExperience.organization}
                  </p><p className="experience-date">{localizedExperience.date}</p>
                  <p className="prose-copy-sm">{localizedExperience.description}</p>
                  <ul>{localizedExperience.points.map((point) => <li key={point}><Check /> <span>{point}</span></li>)}</ul>
                </motion.div>
              </motion.article>
              )
            })}
            {publicContentLoaded.experience && experienceItems.length === 0 && <p className="public-empty-state">{t.experience.empty}</p>}
          </motion.div>
        </AnimatedSection>

        <AnimatedSection id="projects" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.projects.eyebrow} title={t.projects.title} description={t.projects.description} variants={revealVariants} />
          <label className="content-search">
            <span>{t.projects.searchLabel}</span>
            <input type="search" value={projectSearch} onChange={(event) => setProjectSearch(event.target.value)} placeholder={t.projects.searchPlaceholder} />
          </label>
          <motion.div className="filter-list" aria-label={t.accessibility.filterProjects} variants={revealVariants}>
            {projectCategories.map((filter) => (
              <motion.button type="button" key={filter} aria-pressed={projectFilter === filter} className={projectFilter === filter ? 'active' : ''} variants={revealVariants} whileHover={reducedMotion ? undefined : { y: -2 }} whileTap={reducedMotion ? undefined : { scale: 0.97 }} transition={{ duration: 0.25, ease: 'easeOut' }} onClick={() => setProjectFilter(filter)}>{filter === 'All' ? t.projects.all : t.projects.categories[filter] || filter}</motion.button>
            ))}
          </motion.div>
          <motion.div className="card-grid project-grid" variants={listStaggerVariants}>
            <AnimatePresence mode="popLayout" initial={false}>
              {filteredProjects.map((project, index) => {
                return (
                <motion.article
                  className={`card project-card${project.featured ? ' project-featured' : ''}`}
                  key={project.id}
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
                    <ProjectMediaImage
                      className="project-card-image"
                      src={project.coverImage || projectIllustrations[project.category] || projectIllustrations['Web Development']}
                      alt={`${project.title}: ${project.category}`}
                      fallbackLabel={t.projects.imageUnavailable}
                    />
                    {project.featured && <span className="featured-label">{t.projects.flagship}</span>}
                    <span>{t.projects.categories[project.category] || project.category}</span>
                  </div>
                  <div className="project-body">
                    <p className="project-category">{t.projects.categories[project.category] || project.category}</p><h3>{project.title}</h3><p className="prose-copy-sm">{project.description}</p>
                    <p className="project-stack-label">{t.projects.relatedSkills}</p>
                    <div className="tag-list" aria-label={`${t.projects.relatedSkills}: ${project.title}`}>{project.stack.map((item) => <span key={item}>{item}</span>)}</div>
                    <div className="project-actions">
                      <button
                        className="project-action"
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => setProjectPreview(project)}
                      >
                        {t.projects.quickPreview} <Eye aria-hidden="true" />
                      </button>
                      {project.details && <a className="project-action primary" href={project.details}>{t.projects.viewDetails} <ArrowRight /></a>}
                      {project.live && <a className="project-action" href={project.live} target="_blank" rel="noreferrer">{t.projects.liveDemo} <ExternalLink /></a>}
                      {project.github && <a className="project-action" href={project.github} target="_blank" rel="noreferrer"><ExternalLink /> {t.contact.labels.github}</a>}
                    </div>
                  </div>
                </motion.article>
                )
              })}
            </AnimatePresence>
          </motion.div>
          {publicContentLoaded.projects && filteredProjects.length === 0 && <p className="public-empty-state">{t.projects.noResults}</p>}
        </AnimatedSection>

        {publicContentLoaded.videos && liveVideos.length > 0 && <AnimatedSection id="videos" reducedMotion={reducedMotion}>
          <SectionTitle
            eyebrow={t.videos.eyebrow}
            title={t.videos.title}
            description={t.videos.description}
            variants={revealVariants}
          />
          <div className="portfolio-video-grid">
            {liveVideos.map((video) => (
              <article className="card portfolio-video-card" key={video.id}>
                <video
                  controls
                  playsInline
                  preload="metadata"
                  poster={video.poster_url || undefined}
                  aria-label={video.title || video.original_name || t.videos.title}
                >
                  {video.webm_url && <source src={video.webm_url} type="video/webm" />}
                  <source src={video.public_url} type={video.mime_type || 'video/mp4'} />
                  {t.videos.unsupported}
                </video>
                <div className="portfolio-video-details">
                  <h3>{video.title || (video.original_name || t.videos.title).replace(/\.[^.]+$/, '')}</h3>
                  {video.description && <p className="prose-copy-sm">{video.description}</p>}
                  {video.created_at && <time dateTime={video.created_at}>{new Intl.DateTimeFormat(language, {
                    dateStyle: 'long',
                  }).format(new Date(video.created_at))}</time>}
                </div>
              </article>
            ))}
          </div>
        </AnimatedSection>}

        <AnimatedSection id="education" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.education.eyebrow} title={t.education.title} variants={revealVariants} />
          <motion.div className="education-grid" variants={listStaggerVariants}>
            {publicContentLoaded.education
              ? educationItems.map((education) => (
                <motion.article className="card education-card" key={education.id} variants={revealVariants} whileHover={reducedMotion ? undefined : { y: -3 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
                  <motion.div className="education-icon" variants={reducedMotion ? reducedRevealVariants : iconVariants}><GraduationCap /></motion.div>
                  <div>
                    <p className="education-label">{t.education.degreeLabel}</p>
                    <h3>{education.qualification}</h3>
                    <p>{education.institution}</p>
                    {education.field_of_study && <p>{education.field_of_study}</p>}
                    {(education.start_date || education.end_date) && <p>{formatYearRange(education.start_date, education.end_date)}</p>}
                    {education.description && <p className="prose-copy-sm">{education.description}</p>}
                  </div>
                </motion.article>
              ))
              : <motion.article className="card education-card" variants={revealVariants} whileHover={reducedMotion ? undefined : { y: -3 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
                <motion.div className="education-icon" variants={reducedMotion ? reducedRevealVariants : iconVariants}><GraduationCap /></motion.div>
                <div>
                  <p className="education-label">{t.education.degreeLabel}</p>
                  <h3>{t.education.degree}</h3>
                  <p>{t.education.university}</p>
                  <dl>
                    <div><dt>{t.education.graduationLabel}</dt><dd>{t.education.graduation}</dd></div>
                  </dl>
                </div>
              </motion.article>}
            {publicContentLoaded.education && educationItems.length === 0 && <p className="public-empty-state">{t.education.empty}</p>}
            {cvDownloadUrl && <motion.div className="cv-actions" variants={revealVariants}>
              <div>
                <p className="cv-label">{t.education.cvHeading}</p>
                <strong>{liveResume?.title || t.education.cvTitle}</strong>
                <p className="cv-note prose-copy-sm">{t.education.cvDescription}</p>
              </div>
              <motion.a className="button" href={cvDownloadUrl} download whileHover={reducedMotion ? undefined : { y: -2 }} whileTap={reducedMotion ? undefined : { scale: 0.98 }} transition={{ duration: 0.25, ease: 'easeOut' }}><Download /> {t.education.download}</motion.a>
            </motion.div>}
          </motion.div>
        </AnimatedSection>

        <AnimatedSection id="certifications" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.certifications.eyebrow} title={t.certifications.title} variants={revealVariants} />
          <motion.div className="card-grid certification-grid" variants={listStaggerVariants}>
            {certificationItems.map((certificate, index) => {
              const localizedCertificate = publicContentLoaded.certifications ? {
                title: certificate.name,
                organization: certificate.issuing_organization,
                category: certificate.category,
                imageAltText: certificate.image_alt_text,
                year: certificate.issue_date
                  ? new Intl.DateTimeFormat(language, { year: 'numeric', timeZone: 'UTC' })
                    .format(new Date(`${String(certificate.issue_date).slice(0, 10)}T00:00:00Z`))
                  : '',
              } : t.certifications.items[index]
              return (
              <motion.article className="card certificate-card" key={certificate.slug || certificate.title || certificate.name} variants={revealVariants} whileHover={reducedMotion ? undefined : { y: -4 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
                {publicContentLoaded.certifications && certificate.image_url
                  ? <CertificateImage className="certificate-preview-image" src={certificate.image_url} alt={localizedCertificate.imageAltText || `${localizedCertificate.title} certificate`} />
                  : <motion.div className="certificate-icon" variants={reducedMotion ? reducedRevealVariants : iconVariants}><Award /></motion.div>}
                <p className="certificate-year">{localizedCertificate.year}</p>
                <h3>{localizedCertificate.title}</h3>
                <p>{localizedCertificate.organization}</p>
                {localizedCertificate.category && <p className="certificate-year">{localizedCertificate.category}</p>}
                {publicContentLoaded.certifications && certificate.slug
                  && <a className="project-action primary" href={`/certifications/${encodeURIComponent(certificate.slug)}`}>{t.certifications.view} <ArrowRight /></a>}
                {publicContentLoaded.certifications && certificate.credential_url
                  && <a className="project-action" href={certificate.credential_url} target="_blank" rel="noopener noreferrer">{t.certifications.verify} <ExternalLink /></a>}
              </motion.article>
              )
            })}
            {publicContentLoaded.certifications && certificationItems.length === 0 && <p className="public-empty-state">{t.certifications.empty}</p>}
          </motion.div>
        </AnimatedSection>

        {publicContentLoaded.testimonials && liveTestimonials.length > 0 && <AnimatedSection id="testimonials" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.testimonials.eyebrow} title={t.testimonials.title} variants={revealVariants} />
          <motion.div className="card-grid testimonial-grid" variants={listStaggerVariants}>
            {liveTestimonials.map((testimonial) => (
              <motion.article className="card testimonial-card" key={testimonial.id} variants={revealVariants}>
                <Quote aria-hidden="true" />
                <p className="prose-copy">{testimonial.message}</p>
                {testimonial.photo_url && <img className="testimonial-avatar" src={testimonial.photo_url} alt={testimonial.author_name || t.testimonials.authorPhotoAlt} loading="lazy" />}
                <h3>{testimonial.author_name}</h3>
                {(testimonial.author_title || testimonial.organization) && <span>{[testimonial.author_title, testimonial.organization].filter(Boolean).join(' · ')}</span>}
              </motion.article>
            ))}
          </motion.div>
        </AnimatedSection>}

        <AnimatedSection id="contact" className="contact-section" reducedMotion={reducedMotion}>
          <SectionTitle eyebrow={t.contact.eyebrow} title={t.contact.title} variants={revealVariants} />
          <motion.p className="contact-intro prose-copy" variants={revealVariants}>{t.contact.intro}</motion.p>
          <motion.div className="contact-grid" variants={listStaggerVariants}>
            <motion.div className="contact-details" variants={listStaggerVariants}>
            {contactEmail && <motion.a href={`mailto:${contactEmail}`} variants={revealVariants} whileHover={reducedMotion ? undefined : { x: 4 }} transition={{ duration: 0.25, ease: 'easeOut' }}><motion.span variants={reducedMotion ? reducedRevealVariants : iconVariants}><Mail /></motion.span><div><small>{t.contact.labels.email}</small><strong>{contactEmail}</strong></div></motion.a>}
            {contactPhones.map((phone) => <motion.a href={`tel:${phone.replace(/\s/g, '')}`} key={phone} variants={revealVariants} whileHover={reducedMotion ? undefined : { x: 4 }} transition={{ duration: 0.25, ease: 'easeOut' }}><motion.span variants={reducedMotion ? reducedRevealVariants : iconVariants}><Phone /></motion.span><div><small>{t.contact.labels.phone}</small><strong>{phone}</strong></div></motion.a>)}
              <motion.div className="contact-detail" variants={revealVariants}><motion.span variants={reducedMotion ? reducedRevealVariants : iconVariants}><MapPin /></motion.span><div><small>{t.contact.labels.location}</small><strong>{t.identity.location}</strong></div></motion.div>
            {profileLinks.map((link) => <motion.a href={link.url} target="_blank" rel="noreferrer" key={link.id || link.url} variants={revealVariants} whileHover={reducedMotion ? undefined : { x: 4 }} transition={{ duration: 0.25, ease: 'easeOut' }}><motion.span variants={reducedMotion ? reducedRevealVariants : iconVariants}><ExternalLink /></motion.span><div><small>{link.label || link.platform || t.contact.labels.github}</small><strong>{link.url?.replace(/^https?:\/\//, '')}</strong></div></motion.a>)}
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
          <motion.div variants={revealVariants}><motion.button className="brand footer-brand" type="button" whileHover={reducedMotion ? undefined : { y: -1 }} onClick={() => scrollTo('home')}>SBH<span>.</span></motion.button><p>{t.identity.title}<br />| {t.identity.roleLine}</p><p className="footer-erkab">{t.footer.erkabAcknowledgment}</p></motion.div>
          <motion.div variants={revealVariants}><h3>{t.footer.quickNavigation}</h3><div className="footer-links">{navItems.map(([, id]) => <motion.button type="button" key={id} whileHover={reducedMotion ? undefined : { x: 3 }} onClick={() => scrollTo(id)}>{t.navigation[id]}</motion.button>)}</div></motion.div>
          <motion.div variants={revealVariants}><h3>{t.footer.profiles}</h3>{profileLinks.map((link) => <motion.a href={link.url} target="_blank" rel="noreferrer" key={link.id || link.url} whileHover={reducedMotion ? undefined : { x: 3 }}><ExternalLink /> {link.label || link.platform || t.contact.labels.github}</motion.a>)}<motion.a href={ERKAB_WEBSITE_URL} target="_blank" rel="noopener noreferrer" whileHover={reducedMotion ? undefined : { x: 3 }}><ExternalLink /> Erkab Edtech</motion.a>{contactEmail && <motion.a href={`mailto:${contactEmail}`} whileHover={reducedMotion ? undefined : { x: 3 }}><Mail /> {t.contact.labels.email}</motion.a>}</motion.div>
        </motion.div>
        <motion.div className="footer-bottom" variants={revealVariants}><p>{t.footer.copyright.replace('{year}', copyrightYear)}</p></motion.div>
      </motion.footer>

      <AnimatePresence>
        {showTop && (
          <motion.button className="back-to-top" type="button" aria-label={t.accessibility.backToTop} initial={reducedMotion ? false : { opacity: 0, scale: 0.85, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={reducedMotion ? undefined : { opacity: 0, scale: 0.85, y: 8 }} whileHover={reducedMotion ? undefined : { y: -3 }} whileTap={reducedMotion ? undefined : { scale: 0.94 }} transition={{ duration: 0.25, ease: 'easeOut' }} onClick={() => scrollTo('home')}><ArrowUp /></motion.button>
        )}
      </AnimatePresence>
      {projectPreview && (
        <ProjectPreviewDialog
          project={projectPreview}
          language={language}
          onClose={() => setProjectPreview(null)}
        />
      )}
      </div>
    </MotionConfig>
  )
}

function AppRoutes() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  const { t } = useLanguage()
  if (path === '/admin' || path === '/admin/login') {
    return (
      <Suspense fallback={<main className="admin-shell"><section className="admin-panel"><p className="admin-status">{t.admin.checkingSession}</p></section></main>}>
        <AdminDashboard />
      </Suspense>
    )
  }
  if (path === '/admin/forgot-password'
    || path === '/admin/check-email'
    || path === '/admin/reset-password'
    || path === '/admin/reset-success') {
    return (
      <Suspense fallback={<main className="admin-shell"><section className="admin-panel"><p className="admin-status">{t.pages.recovery.checking}</p></section></main>}>
        <AdminPasswordRecovery
          mode={{
            '/admin/forgot-password': 'forgot',
            '/admin/check-email': 'check-email',
            '/admin/reset-password': 'reset',
            '/admin/reset-success': 'success',
          }[path]}
        />
      </Suspense>
    )
  }
  if (path.startsWith('/projects/')) return <DynamicProjectPage slug={decodeURIComponent(path.split('/').pop())} />
  if (path.startsWith('/certifications/')) {
    return <CertificationDetail slug={decodeURIComponent(path.split('/').pop())} />
  }
  if (path === '/services') return <ServicesPage />
  if (path === '/blog') return <BlogPage />
  if (path.startsWith('/blog/')) return <BlogArticlePage slug={decodeURIComponent(path.split('/').pop())} />
  if (path === '/resume') return <ResumePage />
  if (path === '/privacy') return <PrivacyPage />
  if (path === '/') return <Portfolio />
  return <NotFoundPage />
}

export default function App() {
  return (
    <LanguageProvider>
      <RouteLanguageControl />
      <AppRoutes />
    </LanguageProvider>
  )
}

function RouteLanguageControl() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  const { language, setLanguage, t } = useLanguage()
  const [theme, setTheme] = useState(getInitialTheme)
  if (path === '/' || path.startsWith('/admin')) return null

  function toggleTheme() {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    applyTheme(nextTheme)
    persistTheme(nextTheme)
    setTheme(nextTheme)
  }

  return (
    <div className="public-route-language-control">
      <LanguageSelector language={language} setLanguage={setLanguage} labels={t.language} />
      <button
        className="icon-button"
        type="button"
        aria-label={theme === 'dark' ? t.theme.switchToLight : t.theme.switchToDark}
        aria-pressed={theme === 'dark'}
        onClick={toggleTheme}
      >
        {theme === 'dark' ? <Sun /> : <Moon />}
      </button>
    </div>
  )
}
