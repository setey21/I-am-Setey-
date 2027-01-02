import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, BarChart3, Bell, BriefcaseBusiness, ExternalLink, Eye, EyeOff, FileText,
  FolderKanban, GraduationCap, LogOut, Mail, Moon, Pencil, Plus, RotateCcw, Search, Settings, ShieldCheck,
  Sun, Trash2, Upload, Users, X, ZoomIn, ZoomOut,
} from 'lucide-react'
import { adminApi } from './api/adminApi'
import CertificateImage from './components/CertificateImage'
import ProjectCoverImage from './components/ProjectCoverImage'
import { useToast } from './components/useToast'
import { canViewAdminTab, firstAllowedAdminTab, hasAdminPermission } from './utils/adminPermissions'
import { submitAdminForm } from './utils/adminFormSubmission'
import {
  nextSkillDisplayOrder,
} from './utils/skillDisplayOrder'
import { skillFormPayload } from './utils/skillFormPayload'
import { buildProjectEditPayload, projectDraftFromRecord } from './utils/projectEditPayload'
import { createResumeDraft, resumeMatchesFilter, resumePayloadFromDraft } from './utils/resumeManagement'
import {
  certificationStats,
  certificationTitle,
  certificationUploadTypeError,
  filterCertifications,
  hasCertificateDelivery,
} from './utils/certificationManagement'
import { applyTheme, getInitialTheme, persistTheme } from './utils/theme'
import {
  blogMatchesLifecycle,
  classifyAuditActivity,
  projectMatchesLifecycle,
} from './utils/contentLifecycle'
import { LanguageSelector } from './i18n/LanguageContext'
import { useLanguage } from './i18n/language'

const MAX_FILE_BYTES = 50 * 1024 * 1024
const MAX_SCREENSHOT_BYTES = 10 * 1024 * 1024
const PUBLIC_PORTFOLIO_URL = 'https://i-am-setey.vercel.app'
const DASHBOARD_RENDERED_AT = new Date()
const DASHBOARD_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})
const DASHBOARD_MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatMonthLabel(value) {
  const [year, month] = value.split('-')
  return `${DASHBOARD_MONTH_NAMES[Number(month) - 1]} ${year}`
}

function formatAuditTimestamp(value) {
  return value.replace('T', ' ').replace(/(?:\.\d+)?Z$/, ' UTC')
}

function skillText(value) {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object') return ''
  return value.en || value.am || value.ti || value.om || Object.values(value)[0] || ''
}

function localizedDraft(existing, value) {
  const translations = existing && typeof existing === 'object' && !Array.isArray(existing)
    ? existing
    : {}
  return { ...translations, en: value }
}

function dateInputValue(value) {
  if (!value) return ''
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10)
}

function projectScreenshotMatchesFilters(media, query, status) {
  if (status === 'published' && media.is_published === false) return false
  if (status === 'draft' && media.is_published !== false) return false
  if (!query.trim()) return true
  const text = [media.title, media.caption, media.description, media.screenshot_type]
    .map((value) => typeof value === 'string' ? value : value?.en || '')
    .join(' ')
    .toLowerCase()
  return text.includes(query.trim().toLowerCase())
}

function isScreenshotAtOrderBoundary(mediaItems, mediaId, direction) {
  const ordered = [...(mediaItems || [])].sort((left, right) => (left.display_order ?? 0) - (right.display_order ?? 0))
  const index = ordered.findIndex((media) => media.id === mediaId)
  return direction < 0 ? index <= 0 : index < 0 || index === ordered.length - 1
}

function galleryFileKey(file) {
  return `${file.name}-${file.size}-${file.lastModified}`
}

function formatFileSize(bytes) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatCertificationUpdatedAt(value) {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' }).format(date)
    : 'Not available'
}

function mediaFileType(item) {
  const mimeType = String(item.mime_type || '').toLowerCase()
  const extension = String(item.original_name || item.file_name || '').split('.').pop()?.toLowerCase()
  if (mimeType === 'application/pdf' || extension === 'pdf') {
    return mediaHasVerifiedPdfDelivery(item) ? 'PDF · pdf' : 'PDF · delivery repair required'
  }
  if (mimeType.startsWith('video/')) return `Video · ${item.format || extension || 'unknown format'}`
  if (mimeType.startsWith('image/')) return `Image · ${item.format || extension || 'unknown format'}`
  return `${item.resource_type || 'Media'} · ${item.format || extension || 'unknown format'}`
}

function mediaHasVerifiedPdfDelivery(item) {
  try {
    const url = new URL(item.public_url)
    return item.resource_type === 'document'
      && item.mime_type === 'application/pdf'
      && item.storage_provider === 'cloudinary'
      && item.cleanup_pending !== true
      && url.protocol === 'https:'
      && url.hostname === 'res.cloudinary.com'
      && /^\/[^/]+\/raw\/upload\/.+\.pdf$/i.test(url.pathname)
  } catch {
    return false
  }
}

function mediaHasVerifiedCertificateImage(item) {
  try {
    const url = new URL(item.public_url)
    return item.resource_type === 'image'
      && item.storage_provider === 'cloudinary'
      && ['image/jpeg', 'image/png'].includes(String(item.mime_type || '').toLowerCase())
      && item.cleanup_pending !== true
      && url.protocol === 'https:'
      && url.hostname === 'res.cloudinary.com'
      && /^\/[^/]+\/image\/upload\/.+/i.test(url.pathname)
  } catch {
    return false
  }
}

function mediaIsPublished(item) {
  if (item.resource_type === 'document' && !mediaHasVerifiedPdfDelivery(item)) return false
  if (item.resource_type === 'video') return item.is_published === true
  return (item.references || []).some((reference) => (
    reference.isPublished === true && reference.ownerIsPublished !== false
  ))
}

function mediaPublicationLabel(item) {
  const references = item.references || []
  if (item.resource_type === 'document' && !mediaHasVerifiedPdfDelivery(item)) {
    return 'Unavailable · PDF delivery needs repair'
  }
  if (item.resource_type === 'video' && references.length === 0) {
    return item.is_published ? 'Published · standalone video' : 'Unpublished video'
  }
  if (item.resource_type === 'video' && item.is_published) return 'Published · standalone video'
  if (references.some((reference) => reference.isPublished === true && reference.ownerIsPublished !== false)) {
    return 'Published through linked content'
  }
  if (references.length) return 'Linked to draft content'
  return 'Not published · no content link'
}

function useLocalFilePreview() {
  const [url, setUrl] = useState('')
  const urlRef = useRef('')
  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    }
  }, [])
  const setFile = (file) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = file ? URL.createObjectURL(file) : ''
    setUrl(urlRef.current)
  }
  return [url, setFile]
}

function useLocalFilePreviews() {
  const [previews, setPreviews] = useState([])
  const previewsRef = useRef([])
  useEffect(() => () => {
    previewsRef.current.forEach((preview) => URL.revokeObjectURL(preview.url))
  }, [])
  const syncFiles = (files) => {
    const existing = new Map(previewsRef.current.map((preview) => [preview.key, preview]))
    const fileKeys = new Set(files.map(galleryFileKey))
    const next = files.map((file) => {
      const key = galleryFileKey(file)
      return existing.get(key) || { key, url: URL.createObjectURL(file) }
    })
    previewsRef.current
      .filter((preview) => !fileKeys.has(preview.key))
      .forEach((preview) => URL.revokeObjectURL(preview.url))
    previewsRef.current = next
    setPreviews(next)
  }
  return [previews, syncFiles]
}

export default function AdminDashboard() {
  const { showToast } = useToast()
  const { language, setLanguage, t } = useLanguage()
  const adminCopy = t.pages.admin
  const [theme, setTheme] = useState(getInitialTheme)
  useEffect(() => {
    applyTheme(theme)
  }, [theme])
  function toggleTheme() {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    applyTheme(nextTheme)
    persistTheme(nextTheme)
    setTheme(nextTheme)
  }

  const refreshDashboard = async () => {
    if (!hasAdminPermission(admin, 'dashboard.view')) return
    try {
      setDashboard(await adminApi.dashboard())
    } catch (requestError) {
      setError(requestError.message)
    }
  }
  const [authStatus, setAuthStatus] = useState('checking')
  const [admin, setAdmin] = useState(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showLoginPassword, setShowLoginPassword] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [tab, setTab] = useState('overview')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [dashboard, setDashboard] = useState(null)
  const [profile, setProfile] = useState({ full_name: '', headline: { en: '' }, biography: { en: '' }, location: '', contact_email: '', contact_phone: '', is_published: true })
  const [skillCategories, setSkillCategories] = useState([])
  const [skills, setSkills] = useState([])
  const [educationRecords, setEducationRecords] = useState([])
  const [educationQuery, setEducationQuery] = useState('')
  const [educationStatusFilter, setEducationStatusFilter] = useState('all')
  const [editingEducationId, setEditingEducationId] = useState(null)
  const [experienceRecords, setExperienceRecords] = useState([])
  const [experienceQuery, setExperienceQuery] = useState('')
  const [experienceStatusFilter, setExperienceStatusFilter] = useState('all')
  const [editingExperienceId, setEditingExperienceId] = useState(null)
  const [services, setServices] = useState([])
  const [serviceQuery, setServiceQuery] = useState('')
  const [serviceStatusFilter, setServiceStatusFilter] = useState('all')
  const [editingServiceId, setEditingServiceId] = useState(null)
  const [blogPosts, setBlogPosts] = useState([])
  const [blogCategories, setBlogCategories] = useState([])
  const [blogQuery, setBlogQuery] = useState('')
  const [blogStatusFilter, setBlogStatusFilter] = useState('all')
  const [blogCategoryFilter, setBlogCategoryFilter] = useState('all')
  const [blogPublicationCandidate, setBlogPublicationCandidate] = useState(null)
  const [editingBlogId, setEditingBlogId] = useState(null)
  const [testimonials, setTestimonials] = useState([])
  const [testimonialQuery, setTestimonialQuery] = useState('')
  const [testimonialStatusFilter, setTestimonialStatusFilter] = useState('all')
  const [editingTestimonialId, setEditingTestimonialId] = useState(null)
  const [contentPreview, setContentPreview] = useState(null)
  const [contentModuleLoading, setContentModuleLoading] = useState({
    services: true,
    blog: true,
    testimonials: true,
  })
  const [contentModuleErrors, setContentModuleErrors] = useState({})
  const [siteSettings, setSiteSettings] = useState([])
  const [siteSettingDrafts, setSiteSettingDrafts] = useState({})
  const [contactMessages, setContactMessages] = useState([])
  const [contactQuery, setContactQuery] = useState('')
  const [contactSearch, setContactSearch] = useState('')
  const [contactStatusFilter, setContactStatusFilter] = useState('all')
  const [contactPage, setContactPage] = useState(1)
  const [contactPageSize, setContactPageSize] = useState(50)
  const [contactTotal, setContactTotal] = useState(0)
  const [contactLoading, setContactLoading] = useState(false)
  const [contactLoadError, setContactLoadError] = useState('')
  const [contactRefreshToken, setContactRefreshToken] = useState(0)
  const [manualSkillDisplayOrder, setManualSkillDisplayOrder] = useState(null)
  const [editingSkillId, setEditingSkillId] = useState(null)
  const [skillQuery, setSkillQuery] = useState('')
  const [skillCategoryFilter, setSkillCategoryFilter] = useState('')
  const [projects, setProjects] = useState([])
  const [projectCategories, setProjectCategories] = useState([])
  const [projectQuery, setProjectQuery] = useState('')
  const [projectLifecycleFilter, setProjectLifecycleFilter] = useState('all')
  const [projectPublicationCandidate, setProjectPublicationCandidate] = useState(null)
  const [editingProjectId, setEditingProjectId] = useState(null)
  const [projectDeleteCandidate, setProjectDeleteCandidate] = useState(null)
  const [projectDeleteBusy, setProjectDeleteBusy] = useState(false)
  const [projectDraft, setProjectDraft] = useState({})
  const [editingProjectOriginal, setEditingProjectOriginal] = useState(null)
  const [projectFormVisible, setProjectFormVisible] = useState(true)
  const [projectCoverFile, setProjectCoverFile] = useState(null)
  const [projectCoverPreview, setProjectCoverPreviewFile] = useLocalFilePreview()
  const [projectEditCoverFile, setProjectEditCoverFile] = useState(null)
  const [projectEditCoverUploadProgress, setProjectEditCoverUploadProgress] = useState(null)
  const [projectEditCropPosition, setProjectEditCropPosition] = useState('none')
  const [projectScreenshotFiles, setProjectScreenshotFiles] = useState([])
  const [existingGalleryMediaId, setExistingGalleryMediaId] = useState('')
  const [galleryFiles, setGalleryFiles] = useState([])
  const [galleryTargetProjectId, setGalleryTargetProjectId] = useState(null)
  const [galleryUploadProgress, setGalleryUploadProgress] = useState({})
  const [screenshotReplaceFile, setScreenshotReplaceFile] = useState(null)
  const [previewScreenshot, setPreviewScreenshot] = useState(null)
  const [previewZoom, setPreviewZoom] = useState(1)
  const [galleryDragActive, setGalleryDragActive] = useState(false)
  const [galleryQuery, setGalleryQuery] = useState('')
  const [galleryStatusFilter, setGalleryStatusFilter] = useState('all')
  const [editingScreenshotId, setEditingScreenshotId] = useState(null)
  const [draggedScreenshotId, setDraggedScreenshotId] = useState(null)
  const [screenshotDraft, setScreenshotDraft] = useState({})
  const [certifications, setCertifications] = useState([])
  const [certQuery, setCertQuery] = useState('')
  const [certStatusFilter, setCertStatusFilter] = useState('all')
  const [certCategoryFilter, setCertCategoryFilter] = useState('all')
  const [certIssueYearFilter, setCertIssueYearFilter] = useState('all')
  const [certExpirationFilter, setCertExpirationFilter] = useState('all')
  const [certSort, setCertSort] = useState('newest')
  const [brokenCertificationIds, setBrokenCertificationIds] = useState([])
  const [editingCertificationId, setEditingCertificationId] = useState(null)
  const [certificationDraft, setCertificationDraft] = useState({})
  const [certificateImageFile, setCertificateImageFile] = useState(null)
  const [certificatePdfFile, setCertificatePdfFile] = useState(null)
  const [certificateImageMediaId, setCertificateImageMediaId] = useState('')
  const [certificatePdfMediaId, setCertificatePdfMediaId] = useState('')
  const [pendingCertificationUploads, setPendingCertificationUploads] = useState({})
  const [certUploadProgress, setCertUploadProgress] = useState(null)
  const [certificateImagePreviewUrl, setCertificateImagePreview] = useLocalFilePreview()
  const [certificatePdfPreviewUrl, setCertificatePdfPreview] = useLocalFilePreview()
  const [media, setMedia] = useState([])
  const [mediaQuery, setMediaQuery] = useState('')
  const [mediaTypeFilter, setMediaTypeFilter] = useState('all')
  const [mediaUsageFilter, setMediaUsageFilter] = useState('all')
  const [mediaPublicationFilter, setMediaPublicationFilter] = useState('all')
  const [mediaUsage, setMediaUsage] = useState(null)
  const [mediaUsageLoading, setMediaUsageLoading] = useState(false)
  const [mediaReplacementFile, setMediaReplacementFile] = useState(null)
  const [mediaReplacementProgress, setMediaReplacementProgress] = useState(null)
  const [mediaUploadProgress, setMediaUploadProgress] = useState(null)
  const [mediaUploadFailed, setMediaUploadFailed] = useState(false)
  const [editingVideoId, setEditingVideoId] = useState(null)
  const [videoDraft, setVideoDraft] = useState({ title: '', description: '' })
  const [resumes, setResumes] = useState([])
  const [notifications, setNotifications] = useState([])
  const [conversations, setConversations] = useState([])
  const [conversationId, setConversationId] = useState('')
  const [messages, setMessages] = useState([])
  const [messageText, setMessageText] = useState('')
  const [conversationSubject, setConversationSubject] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [currentCv, setCurrentCv] = useState(null)
  const [existingCvMediaId, setExistingCvMediaId] = useState('')
  const [existingCvTitle, setExistingCvTitle] = useState('')
  const [cvDrafts, setCvDrafts] = useState([])
  const [cvReplacementDraft, setCvReplacementDraft] = useState(null)
  const [editingCvId, setEditingCvId] = useState(null)
  const [cvDraft, setCvDraft] = useState({
    title: '',
    position: '',
    department: '',
    description: '',
    display_order: 0,
    is_published: true,
    is_featured: false,
  })
  const [cvQuery, setCvQuery] = useState('')
  const [cvStatusFilter, setCvStatusFilter] = useState('all')
  const [cvUploadProgress, setCvUploadProgress] = useState({})
  const [cvDragActive, setCvDragActive] = useState(false)
  const mediaInputRef = useRef(null)
  const mediaReplaceInputRef = useRef(null)
  const cvReplaceInputRef = useRef(null)
  const screenshotReplaceInputRef = useRef(null)
  const [replaceCvId, setReplaceCvId] = useState(null)
  const projectSubmitLock = useRef(false)
  const galleryUploadLock = useRef(false)
  const screenshotSubmitLock = useRef(false)
  const cvReplaceLock = useRef(false)
  const projectFormRef = useRef(null)
  const projectEditorRef = useRef(null)
  const projectListRef = useRef(null)
  const projectDeleteTriggerRef = useRef(null)
  const projectDeleteDialogRef = useRef(null)
  const projectDeleteCancelRef = useRef(null)
  const projectDeleteBusyRef = useRef(false)
  const [galleryPreviews, syncGalleryPreviews] = useLocalFilePreviews()
  const [projectEditCoverPreview, setProjectEditCoverPreviewFile] = useLocalFilePreview()
  const [screenshotReplacePreview, setScreenshotReplacePreviewFile] = useLocalFilePreview()
  const [mediaReplacementPreview, setMediaReplacementPreviewFile] = useLocalFilePreview()

  useEffect(() => {
    if (authStatus === 'authenticated' && success) showToast(success, 'success')
  }, [authStatus, showToast, success])

  useEffect(() => {
    if (authStatus === 'authenticated' && error) showToast(error, 'error')
  }, [authStatus, error, showToast])

  useEffect(() => {
    if (!projectDeleteCandidate) return undefined

    projectDeleteCancelRef.current?.focus()
    const handleDialogKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (!projectDeleteBusyRef.current) closeProjectDeleteDialog()
        return
      }
      if (event.key !== 'Tab') return

      const buttons = projectDeleteDialogRef.current?.querySelectorAll('button:not(:disabled)')
      if (!buttons?.length) return
      const firstButton = buttons[0]
      const lastButton = buttons[buttons.length - 1]
      if (event.shiftKey && document.activeElement === firstButton) {
        event.preventDefault()
        lastButton.focus()
      } else if (!event.shiftKey && document.activeElement === lastButton) {
        event.preventDefault()
        firstButton.focus()
      }
    }

    document.addEventListener('keydown', handleDialogKeyDown)
    return () => document.removeEventListener('keydown', handleDialogKeyDown)
  }, [projectDeleteCandidate])

  useEffect(() => {
    document.title = 'SBH Admin Dashboard'
    let cancelled = false
    adminApi.session()
      .then(async (payload) => {
        if (cancelled) return
        if (window.location.pathname === '/admin/login') {
          window.location.replace('/admin')
          return
        }
        setAdmin(payload.admin)
        setTab(firstAllowedAdminTab(payload.admin))
        setAuthStatus('authenticated')
      })
      .catch((requestError) => {
        if (cancelled) return
        if (requestError.status === 401) {
          if (window.location.pathname === '/admin') {
            window.location.replace('/admin/login')
            return
          }
          setAuthStatus('signed-out')
          return
        }
        setError(requestError.message)
        setAuthStatus(window.location.pathname === '/admin/login' ? 'signed-out' : 'unavailable')
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (authStatus !== 'authenticated' || !admin) return

    const requests = []
    const addRequest = (permission, request, apply, moduleName) => {
      if (hasAdminPermission(admin, permission)) requests.push({ request, apply, moduleName })
    }
    addRequest('dashboard.view', () => adminApi.dashboard(), setDashboard)
    addRequest('profile.view', () => adminApi.profile(), (payload) => setProfile(payload.item || payload || {}))
    addRequest('skills.manage', () => adminApi.skillCategories(), (payload) => setSkillCategories(payload.items || []))
    addRequest('skills.manage', () => adminApi.skills(), (payload) => setSkills(payload.items || []))
    addRequest('education.manage', () => adminApi.education(), (payload) => setEducationRecords(payload.items || []))
    addRequest('experience.manage', () => adminApi.experience(), (payload) => setExperienceRecords(payload.items || []))
    addRequest('services.manage', () => adminApi.services(), (payload) => setServices(payload.items || []), 'services')
    addRequest('blog.manage', () => Promise.all([adminApi.blog(), adminApi.blogCategories()]), ([posts, categories]) => {
      setBlogPosts(posts.items || [])
      setBlogCategories(categories.items || [])
    }, 'blog')
    addRequest('testimonials.manage', () => adminApi.testimonials(), (payload) => setTestimonials(payload.items || []), 'testimonials')
    addRequest('settings.manage', () => adminApi.settings(), (payload) => {
      const items = payload.items || []
      setSiteSettings(items)
      setSiteSettingDrafts(Object.fromEntries(items.map((item) => [
        item.setting_key,
        JSON.stringify(item.setting_value, null, 2),
      ])))
    })
    addRequest('projects.manage', () => adminApi.projects(), (payload) => setProjects(payload.items || []))
    addRequest('projects.manage', () => adminApi.projectCategories(), (payload) => setProjectCategories(payload.items || []))
    addRequest('certifications.manage', () => adminApi.certifications(), (payload) => setCertifications(payload.items || []))
    addRequest('media.manage', () => adminApi.media(), (payload) => setMedia(payload.items || []))
    addRequest('media.manage', () => adminApi.resumes(), (payload) => {
      const items = payload.items || []
      setResumes(items)
      setCurrentCv(items.find((item) => item.is_primary && item.is_published) || null)
    })
    addRequest('notifications.manage', () => adminApi.notifications(), (payload) => setNotifications(payload.items || []))
    addRequest('messaging.manage', () => adminApi.conversations(), (payload) => setConversations(payload.items || []))

    Promise.allSettled(requests.map(({ request }) => request())).then((results) => {
      const failures = []
      results.forEach((result, index) => {
        const request = requests[index]
        if (result.status === 'fulfilled') {
          request.apply(result.value)
          if (request.moduleName) {
            setContentModuleLoading((loading) => ({ ...loading, [request.moduleName]: false }))
            setContentModuleErrors((errors) => ({ ...errors, [request.moduleName]: '' }))
          }
        } else {
          failures.push(result.reason.message)
          if (request.moduleName) {
            setContentModuleLoading((loading) => ({ ...loading, [request.moduleName]: false }))
            setContentModuleErrors((errors) => ({ ...errors, [request.moduleName]: result.reason.message }))
          }
        }
      })
      if (failures.length) setError(failures.join(' '))
    })
  }, [authStatus, admin])

  useEffect(() => {
    if (authStatus !== 'authenticated'
      || tab !== 'contacts'
      || !hasAdminPermission(admin, 'contact.manage')) return undefined

    let cancelled = false
    setContactLoading(true)
    setContactLoadError('')
    adminApi.contactMessages(contactSearch, contactStatusFilter, contactPage)
      .then((payload) => {
        if (cancelled) return
        setContactMessages(payload.items || [])
        setContactTotal(payload.total || 0)
        setContactPageSize(payload.pageSize || 50)
      })
      .catch((requestError) => {
        if (!cancelled) setContactLoadError(requestError.message)
      })
      .finally(() => {
        if (!cancelled) setContactLoading(false)
      })
    return () => { cancelled = true }
  }, [authStatus, admin, tab, contactSearch, contactStatusFilter, contactPage, contactRefreshToken])

  useEffect(() => {
    if (!contentPreview) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setContentPreview(null)
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [contentPreview])

  useEffect(() => {
    if (!previewScreenshot) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setPreviewScreenshot(null)
      if (event.key === 'ArrowLeft') {
        setPreviewScreenshot((current) => {
          if (!current || current.index <= 0) return current
          return { ...current, index: current.index - 1, media: current.items[current.index - 1] }
        })
      }
      if (event.key === 'ArrowRight') {
        setPreviewScreenshot((current) => {
          if (!current || current.index >= current.items.length - 1) return current
          return { ...current, index: current.index + 1, media: current.items[current.index + 1] }
        })
      }
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [previewScreenshot])

  useEffect(() => {
    if (!mediaUsage) return undefined
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return
      setMediaUsage(null)
      setMediaReplacementFile(null)
      setMediaReplacementPreviewFile(null)
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [mediaUsage, setMediaReplacementPreviewFile])

  const signIn = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const payload = await adminApi.login(email, password)
      setAdmin(payload.admin)
      setPassword('')
      window.location.assign('/admin')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const signOut = async () => {
    setBusy(true)
    setError('')
    try {
      await adminApi.logout()
      window.location.assign('/admin/login')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const changePassword = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    if (newPassword.length < 20 || new TextEncoder().encode(newPassword).length > 72) {
      setError('The new password must contain at least 20 characters and no more than 72 UTF-8 bytes.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.')
      return
    }

    setBusy(true)
    try {
      await adminApi.password(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setSuccess('Password changed. Save it in your password manager.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const payload = await adminApi.updateProfile(profile)
      setProfile(payload.item)
      setSuccess('Profile saved to Neon.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const saveEducation = async (event) => {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const startDate = form.get('start_date') || null
    const endDate = form.get('end_date') || null
    if (startDate && endDate && endDate < startDate) {
      setError('Completion date cannot be before the start date.')
      return
    }

    const editingRecord = educationRecords.find((item) => item.id === editingEducationId)
    const body = {
      institution: String(form.get('institution') || '').trim(),
      qualification: String(form.get('qualification') || '').trim(),
      field_of_study: String(form.get('field_of_study') || '').trim(),
      description: String(form.get('description') || '').trim(),
      start_date: startDate,
      end_date: endDate,
      grade: String(form.get('grade') || '').trim() || null,
      is_published: form.get('is_published') === 'on',
      display_order: Number(form.get('display_order') || 0),
    }
    if (form.has('certificate_media_id')) {
      body.certificate_media_id = String(form.get('certificate_media_id') || '') || null
    }
    if (!Number.isInteger(body.display_order) || body.display_order < 0) {
      setError('Display order must be a non-negative whole number.')
      return
    }

    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const payload = editingRecord
        ? await adminApi.updateEducation(editingRecord.id, body)
        : await adminApi.createEducation(body)
      setEducationRecords((items) => [
        ...items.filter((item) => item.id !== payload.item.id),
        payload.item,
      ].sort((left, right) => left.display_order - right.display_order))
      setEditingEducationId(null)
      formElement.reset()
      setSuccess(editingRecord
        ? payload.item.is_published ? 'Education record published.' : 'Education record saved as a draft.'
        : 'Education record created.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const deleteEducation = async (item) => {
    const name = skillText(item.qualification) || item.institution
    if (!window.confirm(`Delete the education record "${name}"?`)) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await adminApi.deleteEducation(item.id)
      setEducationRecords((items) => items.filter((record) => record.id !== item.id))
      if (editingEducationId === item.id) setEditingEducationId(null)
      setSuccess('Education record deleted.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const saveExperience = async (event) => {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const startDate = form.get('start_date') || null
    const isCurrent = form.get('is_current') === 'on'
    const endDate = isCurrent ? null : form.get('end_date') || null
    if (startDate && endDate && endDate < startDate) {
      setError('End date cannot be before the start date.')
      return
    }

    const editingRecord = experienceRecords.find((item) => item.id === editingExperienceId)
    const body = {
      organization: String(form.get('organization') || '').trim(),
      position: String(form.get('position') || '').trim(),
      employment_type: String(form.get('employment_type') || '').trim() || null,
      location: String(form.get('location') || '').trim() || null,
      description: String(form.get('description') || '').trim(),
      start_date: startDate,
      end_date: endDate,
      is_current: isCurrent,
      is_published: form.get('is_published') === 'on',
      display_order: Number(form.get('display_order') || 0),
    }
    if (!Number.isInteger(body.display_order) || body.display_order < 0) {
      setError('Display order must be a non-negative whole number.')
      return
    }

    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const payload = editingRecord
        ? await adminApi.updateExperience(editingRecord.id, body)
        : await adminApi.createExperience(body)
      setExperienceRecords((items) => [
        ...items.filter((item) => item.id !== payload.item.id),
        payload.item,
      ].sort((left, right) => left.display_order - right.display_order))
      setEditingExperienceId(null)
      formElement.reset()
      setSuccess(editingRecord
        ? payload.item.is_published ? 'Experience record published.' : 'Experience record saved as a draft.'
        : 'Experience record created.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const deleteExperience = async (item) => {
    const name = skillText(item.position) || item.organization
    if (!window.confirm(`Delete the experience record "${name}"?`)) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await adminApi.deleteExperience(item.id)
      setExperienceRecords((items) => items.filter((record) => record.id !== item.id))
      if (editingExperienceId === item.id) setEditingExperienceId(null)
      setSuccess('Experience record deleted.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const reloadContentModule = async (moduleName) => {
    setContentModuleLoading((loading) => ({ ...loading, [moduleName]: true }))
    setContentModuleErrors((errors) => ({ ...errors, [moduleName]: '' }))
    setError('')
    try {
      if (moduleName === 'services') {
        const payload = await adminApi.services()
        setServices(payload.items || [])
      } else if (moduleName === 'blog') {
        const [posts, categories] = await Promise.all([adminApi.blog(), adminApi.blogCategories()])
        setBlogPosts(posts.items || [])
        setBlogCategories(categories.items || [])
      } else if (moduleName === 'testimonials') {
        const payload = await adminApi.testimonials()
        setTestimonials(payload.items || [])
      }
    } catch (requestError) {
      setContentModuleErrors((errors) => ({ ...errors, [moduleName]: requestError.message }))
    } finally {
      setContentModuleLoading((loading) => ({ ...loading, [moduleName]: false }))
    }
  }

  const saveService = async (event) => {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const editingRecord = services.find((item) => item.id === editingServiceId)
    const displayOrder = Number(form.get('display_order') || 0)
    if (!Number.isInteger(displayOrder) || displayOrder < 0) {
      setError('Display order must be a non-negative whole number.')
      return
    }
    const body = {
      title: localizedDraft(editingRecord?.title, String(form.get('title') || '').trim()),
      slug: String(form.get('slug') || '').trim(),
      description: localizedDraft(editingRecord?.description, String(form.get('description') || '').trim()),
      icon: String(form.get('icon') || '').trim() || null,
      is_active: form.get('is_active') === 'on',
      display_order: displayOrder,
    }
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const payload = editingRecord
        ? await adminApi.updateService(editingRecord.id, body)
        : await adminApi.createService(body)
      setServices((items) => [
        ...items.filter((item) => item.id !== payload.item.id),
        payload.item,
      ].sort((left, right) => left.display_order - right.display_order))
      setEditingServiceId(null)
      formElement.reset()
      setSuccess(editingRecord
        ? payload.item.is_active ? 'Service saved and published.' : 'Service saved as a draft.'
        : 'Service created.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const deleteService = async (item) => {
    const title = skillText(item.title) || 'this service'
    if (!window.confirm(`Delete "${title}"? This removes the service record but does not delete media.`)) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await adminApi.deleteService(item.id)
      setServices((items) => items.filter((record) => record.id !== item.id))
      if (editingServiceId === item.id) setEditingServiceId(null)
      setSuccess('Service deleted.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const toggleServicePublication = async (item) => {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const payload = await adminApi.updateService(item.id, {
        title: item.title,
        slug: item.slug,
        description: item.description,
        icon: item.icon,
        is_active: !item.is_active,
        display_order: item.display_order,
      })
      setServices((items) => items.map((record) => record.id === item.id ? payload.item : record))
      setSuccess(payload.item.is_active ? 'Service published.' : 'Service unpublished.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const saveBlogPost = async (event) => {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const editingRecord = blogPosts.find((item) => item.id === editingBlogId)
    const body = {
      title: localizedDraft(editingRecord?.title, String(form.get('title') || '').trim()),
      slug: String(form.get('slug') || '').trim(),
      excerpt: localizedDraft(editingRecord?.excerpt, String(form.get('excerpt') || '').trim()),
      body: localizedDraft(editingRecord?.body, String(form.get('body') || '').trim()),
      category_id: String(form.get('category_id') || '') || null,
      cover_image_id: form.has('cover_image_id')
        ? String(form.get('cover_image_id') || '') || null
        : editingRecord?.cover_image_id || null,
      status: String(form.get('status') || 'draft'),
      seo_metadata: editingRecord?.seo_metadata || {},
    }
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const payload = editingRecord
        ? await adminApi.updateBlogPost(editingRecord.id, body)
        : await adminApi.createBlogPost(body)
      const savedCategory = blogCategories.find((category) => category.id === payload.item.category_id)
      const savedCover = media.find((item) => item.id === payload.item.cover_image_id)
      const itemWithDelivery = {
        ...editingRecord,
        ...payload.item,
        category_name: savedCategory?.name || (editingRecord?.category_id === payload.item.category_id
          ? editingRecord.category_name
          : null),
        cover_url: savedCover?.public_url || (editingRecord?.cover_image_id === payload.item.cover_image_id
          ? editingRecord.cover_url
          : null),
      }
      setBlogPosts((items) => [
        ...items.filter((item) => item.id !== payload.item.id),
        itemWithDelivery,
      ].sort((left, right) => new Date(right.created_at) - new Date(left.created_at)))
      await refreshDashboard()
      setEditingBlogId(null)
      formElement.reset()
      setSuccess(editingRecord
        ? payload.item.status === 'published' ? 'Article saved and published.' : 'Article saved as a draft.'
        : 'Article created.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const deleteBlogPost = async (item) => {
    const title = skillText(item.title) || 'this article'
    if (!window.confirm(`Delete "${title}"? Its cover image will remain in the Media Manager.`)) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await adminApi.deleteBlogPost(item.id)
      setBlogPosts((items) => items.filter((record) => record.id !== item.id))
      await refreshDashboard()
      if (editingBlogId === item.id) setEditingBlogId(null)
      setSuccess('Article deleted.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const requestBlogPublication = (item) => {
    setBlogPublicationCandidate(item)
  }

  const confirmBlogPublication = async () => {
    const item = blogPublicationCandidate
    if (!item || busy) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const isPublic = item.status === 'published' && Boolean(item.published_at)
      const status = isPublic ? 'draft' : 'published'
      const payload = await adminApi.updateBlogPost(item.id, {
        title: item.title,
        slug: item.slug,
        excerpt: item.excerpt,
        body: item.body,
        cover_image_id: item.cover_image_id,
        category_id: item.category_id,
        status,
        seo_metadata: item.seo_metadata || {},
      })
      setBlogPosts((items) => items.map((record) => record.id === item.id
        ? { ...record, ...payload.item }
        : record))
      await refreshDashboard()
      setSuccess(status === 'published' ? 'Article published.' : 'Article unpublished.')
      setBlogPublicationCandidate(null)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const saveTestimonial = async (event) => {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const editingRecord = testimonials.find((item) => item.id === editingTestimonialId)
    const displayOrder = Number(form.get('display_order') || 0)
    if (!Number.isInteger(displayOrder) || displayOrder < 0) {
      setError('Display order must be a non-negative whole number.')
      return
    }
    const body = {
      person_name: String(form.get('person_name') || '').trim(),
      person_position: String(form.get('person_position') || '').trim() || null,
      organization: String(form.get('organization') || '').trim() || null,
      message: localizedDraft(editingRecord?.message, String(form.get('message') || '').trim()),
      photo_media_id: form.has('photo_media_id')
        ? String(form.get('photo_media_id') || '') || null
        : editingRecord?.photo_media_id || null,
      is_approved: form.get('is_approved') === 'on',
      is_published: form.get('is_published') === 'on',
      display_order: displayOrder,
    }
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const payload = editingRecord
        ? await adminApi.updateTestimonial(editingRecord.id, body)
        : await adminApi.createTestimonial(body)
      const savedPhoto = media.find((item) => item.id === payload.item.photo_media_id)
      const itemWithPhoto = {
        ...editingRecord,
        ...payload.item,
        photo_url: savedPhoto?.public_url || (editingRecord?.photo_media_id === payload.item.photo_media_id
          ? editingRecord.photo_url
          : null),
      }
      setTestimonials((items) => [
        ...items.filter((item) => item.id !== payload.item.id),
        itemWithPhoto,
      ].sort((left, right) => left.display_order - right.display_order))
      setEditingTestimonialId(null)
      formElement.reset()
      setSuccess(editingRecord
        ? payload.item.is_approved && payload.item.is_published
          ? 'Testimonial saved and published.'
          : 'Testimonial saved; it remains private until approved and published.'
        : 'Testimonial added as private until approved and published.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const deleteTestimonial = async (item) => {
    if (!window.confirm(`Delete the testimonial from "${item.person_name}"?`)) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await adminApi.deleteTestimonial(item.id)
      setTestimonials((items) => items.filter((record) => record.id !== item.id))
      if (editingTestimonialId === item.id) setEditingTestimonialId(null)
      setSuccess('Testimonial deleted. Its profile image remains in the Media Manager.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const toggleTestimonialPublication = async (item) => {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const shouldPublish = !(item.is_approved && item.is_published)
      const payload = await adminApi.updateTestimonial(item.id, {
        person_name: item.person_name,
        person_position: item.person_position,
        organization: item.organization,
        message: item.message,
        photo_media_id: item.photo_media_id,
        is_approved: shouldPublish ? true : item.is_approved,
        is_published: shouldPublish,
        display_order: item.display_order,
      })
      setTestimonials((items) => items.map((record) => record.id === item.id
        ? { ...record, ...payload.item }
        : record))
      setSuccess(shouldPublish ? 'Testimonial approved and published.' : 'Testimonial unpublished.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const saveSiteSetting = async (event, setting) => {
    event.preventDefault()
    const valueText = new FormData(event.currentTarget).get('setting_value')
    let value
    try {
      value = JSON.parse(String(valueText || ''))
    } catch {
      setError('Enter a valid JSON object for this public setting.')
      return
    }
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const payload = await adminApi.updateSetting(setting.setting_key, value)
      setSiteSettings((items) => items.map((item) => (
        item.setting_key === payload.item.setting_key ? payload.item : item
      )))
      setSiteSettingDrafts((drafts) => ({
        ...drafts,
        [setting.setting_key]: JSON.stringify(payload.item.setting_value, null, 2),
      }))
      setSuccess(`${setting.setting_key} saved.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const updateContactStatus = async (message, status) => {
    setBusy(true)
    setContactLoadError('')
    setSuccess('')
    try {
      await adminApi.updateContactMessageStatus(message.id, status)
      setSuccess('Contact message status updated.')
      setContactRefreshToken((value) => value + 1)
    } catch (requestError) {
      setContactLoadError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const createSkillCategory = async (event) => {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await submitAdminForm(event, {
        create: (form) => adminApi.createSkillCategory({
          name: form.get('name'),
          slug: form.get('slug'),
          description: form.get('description'),
          is_active: true,
        }),
        onSuccess: ({ item }) => {
          setSkillCategories((items) => [
            ...items.filter((category) => category.id !== item.id),
            item,
          ])
          setError('')
          setSuccess('Skill category saved.')
        },
        onError: (requestError) => setError(requestError.message),
      })
    } finally {
      setBusy(false)
    }
  }

  const saveSkill = async (event) => {
    const currentSkill = skills.find((skill) => skill.id === editingSkillId)
    const editing = Boolean(currentSkill)
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await submitAdminForm(event, {
        create: (form) => {
          const body = skillFormPayload(form, {
            existingSkill: currentSkill,
            orderWasChanged: manualSkillDisplayOrder !== null,
          })
          return editing
            ? adminApi.updateSkill(currentSkill.id, body)
            : adminApi.createSkill(body)
        },
        onSuccess: ({ item }) => {
          const category = skillCategories.find((entry) => entry.id === item.category_id)
          const savedSkill = {
            ...item,
            category_name: category?.name || null,
            category_slug: category?.slug || null,
          }
          setSkills((items) => [
            ...items.filter((skill) => skill.id !== item.id),
            savedSkill,
          ])
          setEditingSkillId(null)
          setManualSkillDisplayOrder(null)
          setError('')
          setSuccess(editing
            ? currentSkill.is_published !== item.is_published
              ? item.is_published ? 'Skill published.' : 'Skill unpublished.'
              : 'Skill updated.'
            : item.is_published ? 'Skill published.' : 'Skill saved as a draft.')
        },
        onError: (requestError) => setError(requestError.message),
      })
    } finally {
      setBusy(false)
    }
  }

  const deleteSkill = async (skill) => {
    const name = skillText(skill.name)
    if (!window.confirm(`Delete the skill "${name}"? This cannot be undone.`)) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await adminApi.deleteSkill(skill.id)
      setSkills((items) => items.filter((item) => item.id !== skill.id))
      if (editingSkillId === skill.id) {
        setEditingSkillId(null)
        setManualSkillDisplayOrder(null)
      }
      setSuccess(`${name} deleted.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const editSkill = (skill) => {
    setEditingSkillId(skill.id)
    setManualSkillDisplayOrder(null)
    setError('')
    setSuccess('')
  }

  const saveProject = async (event) => {
    event.preventDefault()
    if (projectSubmitLock.current) return
    projectSubmitLock.current = true
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    let createdProject = null
    const screenshotErrors = []
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      let coverImageId = form.get('cover_image_id') || null
      if (projectCoverFile) {
        const cover = await adminApi.uploadMedia(projectCoverFile, 'projects', form.get('title'))
        coverImageId = cover.item.id
      }
      const created = await adminApi.saveProject({
        title: form.get('title'),
        slug: form.get('slug'),
        short_description: form.get('short_description'),
        full_description: form.get('full_description'),
        problem_statement: form.get('problem_statement'),
        challenge: form.get('challenge'),
        solution: form.get('solution'),
        role_contributions: form.get('role_contributions'),
        main_features: String(form.get('main_features') || '').split('\n').map((value) => value.trim()).filter(Boolean),
        live_url: form.get('live_url'),
        source_code_url: form.get('source_code_url'),
        status: 'completed',
        is_featured: form.get('is_featured') === 'on',
        is_published: form.get('is_published') === 'on',
        display_order: Number(form.get('display_order') || 0),
        cover_image_id: coverImageId,
        category_ids: form.getAll('category_ids'),
        seo_title: form.get('seo_title'),
        seo_description: form.get('seo_description'),
      })
      createdProject = created.item
      for (let index = 0; index < projectScreenshotFiles.length; index += 1) {
        const file = projectScreenshotFiles[index]
        try {
          const uploaded = await adminApi.uploadMedia(
            file,
            'projects',
            `${form.get('title')} screenshot ${index + 1}`,
            undefined,
            created.item.id,
          )
          if (!uploaded.linked) {
            await adminApi.addProjectMedia(created.item.id, {
              media_id: uploaded.item.id,
              caption: file.name,
            })
          }
        } catch (requestError) {
          screenshotErrors.push(`${file.name}: ${requestError.message}`)
        }
      }
      setProjects((await adminApi.projects()).items || [])
      await refreshDashboard()
      formElement.reset()
      setProjectCoverFile(null)
      setProjectCoverPreviewFile(null)
      setProjectScreenshotFiles([])
      setSuccess(form.get('is_published') === 'on'
        ? 'Project saved successfully and published.'
        : 'Project saved successfully as a draft.')
      setError(screenshotErrors.length
        ? `The project was created, but some screenshots could not be added: ${screenshotErrors.join('; ')}`
        : '')
      setProjectFormVisible(false)
      requestAnimationFrame(() => projectListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    } catch (requestError) {
      if (createdProject) {
        setProjects((items) => [
          ...items.filter((item) => item.id !== createdProject.id),
          createdProject,
        ])
        formElement.reset()
        setProjectCoverFile(null)
        setProjectCoverPreviewFile(null)
        setProjectScreenshotFiles([])
        setProjectFormVisible(false)
        setSuccess(createdProject.is_published
          ? 'Project saved successfully and published.'
          : 'Project saved successfully as a draft.')
        setError(`The project was created, but the project list could not be refreshed: ${requestError.message}${screenshotErrors.length ? ` Screenshots not added: ${screenshotErrors.join('; ')}` : ''}`)
        requestAnimationFrame(() => projectListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
      } else {
        setError(requestError.message)
      }
    } finally {
      projectSubmitLock.current = false
      setBusy(false)
    }
  }

  const selectTab = (nextTab) => {
    setTab(nextTab)
    setManualSkillDisplayOrder(null)
    setEditingSkillId(null)
    setError('')
    setSuccess('')
  }

  const closeProjectDeleteDialog = () => {
    if (projectDeleteBusyRef.current) return
    const trigger = projectDeleteTriggerRef.current
    setProjectDeleteCandidate(null)
    requestAnimationFrame(() => trigger?.focus())
  }

  const requestProjectDeletion = (project, event) => {
    if (busy || projectDeleteBusyRef.current) return
    projectDeleteTriggerRef.current = event.currentTarget
    setProjectDeleteCandidate(project)
    setError('')
    setSuccess('')
  }

  const deleteProject = async () => {
    if (!projectDeleteCandidate || projectDeleteBusyRef.current) return
    const project = projectDeleteCandidate
    projectDeleteBusyRef.current = true
    setProjectDeleteBusy(true)
    setError('')
    setSuccess('')
    try {
      const result = await adminApi.deleteProject(project.id)
      setProjects((items) => items.filter((item) => item.id !== project.id))
      await refreshDashboard()
      if (editingProjectId === project.id) {
        setEditingProjectId(null)
        setEditingProjectOriginal(null)
      }
      setProjectDeleteCandidate(null)
      const cleanup = result.mediaCleanup || {}
      const cleanupNotes = [
        cleanup.retained ? `${cleanup.retained} shared media asset${cleanup.retained === 1 ? ' was' : 's were'} kept.` : '',
        cleanup.pending ? `${cleanup.pending} media cleanup${cleanup.pending === 1 ? ' is' : 's are'} pending; retry from the Media Manager.` : '',
        cleanup.unavailable ? `${cleanup.unavailable} media asset${cleanup.unavailable === 1 ? ' remains' : 's remain'} in the Media Manager because cleanup is unavailable.` : '',
      ].filter(Boolean)
      setSuccess(`Project deleted.${cleanupNotes.length ? ` ${cleanupNotes.join(' ')}` : ''}`)
      requestAnimationFrame(() => {
        const trigger = projectDeleteTriggerRef.current
        if (trigger?.isConnected) trigger.focus()
        else projectListRef.current?.focus()
      })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      projectDeleteBusyRef.current = false
      setProjectDeleteBusy(false)
    }
  }

  const startProjectEdit = (project) => {
    setEditingProjectId(project.id)
    setEditingProjectOriginal(project)
    setProjectDraft(projectDraftFromRecord(project))
    setProjectEditCoverFile(null)
    setProjectEditCoverPreviewFile(null)
    setExistingGalleryMediaId('')
    setProjectEditCropPosition('none')
    setProjectFormVisible(false)
    setError('')
    setSuccess('')
    requestAnimationFrame(() => projectEditorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const saveProjectEdit = async (event) => {
    event.preventDefault()
    if (!editingProjectId || projectSubmitLock.current) return
    projectSubmitLock.current = true
    const projectId = editingProjectId
    let projectUpdated = false
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const payload = buildProjectEditPayload(projectDraft, editingProjectOriginal || {})
      if (projectEditCoverFile) {
        setProjectEditCoverUploadProgress(0)
        const uploaded = await adminApi.uploadMedia(
          projectEditCoverFile,
          'projects',
          projectDraft.title,
          (progress) => setProjectEditCoverUploadProgress(progress),
          projectId,
          projectEditCropPosition,
        )
        payload.cover_image_id = uploaded.item.id
      }
      await adminApi.updateProject(projectId, payload)
      projectUpdated = true
      setProjects((await adminApi.projects()).items || [])
      await refreshDashboard()
      setEditingProjectId(null)
      setEditingProjectOriginal(null)
      setProjectEditCoverFile(null)
      setProjectEditCoverPreviewFile(null)
      setSuccess('Project updated successfully!')
      requestAnimationFrame(() => projectListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    } catch (requestError) {
      if (projectUpdated) {
        setError(`Project details were saved, but a follow-up update failed: ${requestError.message}`)
        setEditingProjectId(null)
        setEditingProjectOriginal(null)
        setProjectEditCoverFile(null)
        setProjectEditCoverPreviewFile(null)
        setSuccess('Project updated successfully!')
        adminApi.projects()
          .then((payload) => setProjects(payload.items || []))
          .catch((refreshError) => setError(`Project details were saved, but the list could not be refreshed: ${refreshError.message}`))
        requestAnimationFrame(() => projectListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
      } else {
        setError(requestError.message)
      }
    } finally {
      setProjectEditCoverUploadProgress(null)
      projectSubmitLock.current = false
      setBusy(false)
    }
  }

  const requestProjectPublication = (project) => {
    setProjectPublicationCandidate(project)
  }

  const confirmProjectPublication = async () => {
    const project = projectPublicationCandidate
    if (!project || busy) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await adminApi.updateProject(project.id, { is_published: !project.is_published })
      setProjects((await adminApi.projects()).items || [])
      await refreshDashboard()
      setSuccess(project.is_published ? 'Project unpublished.' : 'Project published.')
      setProjectPublicationCandidate(null)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const removeProjectScreenshot = async (projectId, mediaRow) => {
    if (!window.confirm('Remove this screenshot from the project gallery?')) return
    setBusy(true)
    setError('')
    try {
      const result = await adminApi.deleteProjectMedia(projectId, mediaRow.id)
      setProjects((await adminApi.projects()).items || [])
      setSuccess(result.cleanupPending
        ? 'Project screenshot removed; Cloudinary cleanup is pending. Retry from the Media Library.'
        : result.assetShared
          ? 'Project screenshot removed; the shared media asset was retained.'
          : result.cleanupError
            ? 'Project screenshot removed; the asset remains in the Media Library because cleanup is unavailable.'
            : 'Project screenshot removed.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const moveProjectScreenshot = async (project, mediaRow, direction) => {
    const media = [...(project.media || [])].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
    const index = media.findIndex((item) => item.id === mediaRow.id)
    const target = index + direction
    if (target < 0 || target >= media.length) return
    ;[media[index], media[target]] = [media[target], media[index]]
    const items = media.map((item, order) => ({ id: item.id, display_order: order }))
    setBusy(true)
    setError('')
    try {
      await adminApi.reorderProjectMedia(project.id, items)
      setProjects((await adminApi.projects()).items || [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const dropProjectScreenshot = async (project, targetId) => {
    if (!draggedScreenshotId || draggedScreenshotId === targetId) return
    const media = [...(project.media || [])].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
    const fromIndex = media.findIndex((item) => item.id === draggedScreenshotId)
    const toIndex = media.findIndex((item) => item.id === targetId)
    if (fromIndex < 0 || toIndex < 0) return
    const reordered = [...media]
    const [moved] = reordered.splice(fromIndex, 1)
    reordered.splice(toIndex, 0, moved)
    setDraggedScreenshotId(null)
    setBusy(true)
    setError('')
    try {
      await adminApi.reorderProjectMedia(
        project.id,
        reordered.map((item, order) => ({ id: item.id, display_order: order })),
      )
      setProjects((await adminApi.projects()).items || [])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const addGalleryFiles = (projectId, files) => {
    if (galleryTargetProjectId && galleryTargetProjectId !== projectId) {
      setError('Upload or clear the current screenshot queue before selecting files for another project.')
      return
    }
    const selected = Array.from(files || [])
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
    const invalid = selected.filter((file) => (
      !allowedTypes.has(file.type)
      || !/\.(?:jpe?g|png|webp)$/i.test(file.name)
      || file.size > MAX_SCREENSHOT_BYTES
    ))
    const existingKeys = new Set(galleryFiles.map(galleryFileKey))
    const valid = selected.filter((file) => (
      allowedTypes.has(file.type)
      && /\.(?:jpe?g|png|webp)$/i.test(file.name)
      && file.size <= MAX_SCREENSHOT_BYTES
      && !existingKeys.has(galleryFileKey(file))
    ))
    if (valid.length) {
      setGalleryTargetProjectId(projectId)
      const nextFiles = [...galleryFiles, ...valid]
      setGalleryFiles(nextFiles)
      syncGalleryPreviews(nextFiles)
    }
    setError(invalid.length
      ? `${invalid.map((file) => file.name).join(', ')} could not be added. Choose JPG, JPEG, PNG or WebP files no larger than 10 MB.`
      : '')
  }

  const addExistingProjectScreenshot = async (projectId) => {
    const asset = media.find((item) => item.id === existingGalleryMediaId)
    if (!asset) return setError('Choose an image from the Media Library.')
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await adminApi.addProjectMedia(projectId, {
        media_id: asset.id,
        title: asset.original_name || asset.file_name,
        caption: asset.original_name || asset.file_name,
      })
      setProjects((await adminApi.projects()).items || [])
      setMedia((await adminApi.media()).items || [])
      setExistingGalleryMediaId('')
      setSuccess('Existing media linked to this project gallery.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const uploadProjectGallery = async (projectId) => {
    if (galleryUploadLock.current) return
    if (!galleryFiles.length) return setError('Choose at least one screenshot.')
    if (galleryTargetProjectId !== projectId) {
      return setError('The selected screenshots belong to a different project. Clear the queue and select them again.')
    }
    galleryUploadLock.current = true
    setBusy(true)
    setError('')
    setSuccess('')
    let uploadedCount = 0
    const failedFiles = []
    const errors = []
    try {
      for (let index = 0; index < galleryFiles.length; index += 1) {
        const file = galleryFiles[index]
        const key = galleryFileKey(file)
        setGalleryUploadProgress((current) => ({ ...current, [key]: 0 }))
        try {
          const uploaded = await adminApi.uploadMedia(
            file,
            'projects',
            file.name,
            (progress) => setGalleryUploadProgress((current) => ({ ...current, [key]: progress })),
            projectId,
          )
          if (!uploaded.linked) {
            await adminApi.addProjectMedia(projectId, {
              media_id: uploaded.item.id,
              title: file.name.replace(/\.(jpe?g|png|webp)$/i, ''),
              caption: file.name.replace(/\.(jpe?g|png|webp)$/i, ''),
              description: '',
              screenshot_type: 'Other',
              is_featured: false,
              is_published: true,
            })
          }
          uploadedCount += 1
        } catch (requestError) {
          failedFiles.push(file)
          errors.push(`${file.name}: ${requestError.message}`)
        } finally {
          setGalleryUploadProgress((current) => {
            const next = { ...current }
            delete next[key]
            return next
          })
        }
      }
      setGalleryFiles(failedFiles)
      syncGalleryPreviews(failedFiles)
      if (!failedFiles.length) setGalleryTargetProjectId(null)
      try {
        setProjects((await adminApi.projects()).items || [])
      } catch (requestError) {
        errors.push(`The screenshots were uploaded, but the project list could not be refreshed: ${requestError.message}`)
      }
      if (uploadedCount) setSuccess(`${uploadedCount} project screenshot${uploadedCount === 1 ? '' : 's'} uploaded.`)
      setError(errors.join(' '))
    } finally {
      setGalleryUploadProgress({})
      galleryUploadLock.current = false
      setBusy(false)
    }
  }

  const startScreenshotEdit = (media) => {
    setEditingScreenshotId(media.id)
    setScreenshotDraft({
      title: typeof media.title === 'string' ? media.title : media.title?.en || '',
      caption: typeof media.caption === 'string' ? media.caption : media.caption?.en || '',
      description: typeof media.description === 'string' ? media.description : media.description?.en || '',
      screenshot_type: media.screenshot_type || 'Other',
      is_featured: media.is_featured === true,
      is_published: media.is_published !== false,
      display_order: media.display_order ?? 0,
    })
    setScreenshotReplaceFile(null)
    setScreenshotReplacePreviewFile(null)
  }

  const replaceScreenshotImage = (media) => {
    startScreenshotEdit(media)
    requestAnimationFrame(() => screenshotReplaceInputRef.current?.click())
  }

  const previewProjectScreenshot = (media, project) => {
    setPreviewZoom(1)
    const items = [...(project.media || [])].sort((left, right) => (left.display_order ?? 0) - (right.display_order ?? 0))
    setPreviewScreenshot({
      media,
      projectTitle: skillText(project.title),
      items,
      index: items.findIndex((item) => item.id === media.id),
    })
  }

  const moveScreenshotPreview = (direction) => {
    setPreviewScreenshot((current) => {
      if (!current) return current
      const index = current.index + direction
      if (index < 0 || index >= current.items.length) return current
      return { ...current, index, media: current.items[index] }
    })
    setPreviewZoom(1)
  }

  const saveScreenshotEdit = async (projectId) => {
    if (!editingScreenshotId || screenshotSubmitLock.current) return
    screenshotSubmitLock.current = true
    setBusy(true)
    setError('')
    setSuccess('')
    let screenshotUpdated = false
    try {
      const payload = {
        title: screenshotDraft.title,
        caption: screenshotDraft.caption,
        description: screenshotDraft.description,
        screenshot_type: screenshotDraft.screenshot_type,
        is_featured: screenshotDraft.is_featured,
        is_published: screenshotDraft.is_published,
        display_order: Number(screenshotDraft.display_order || 0),
      }
      if (screenshotReplaceFile) {
        const uploaded = await adminApi.uploadMedia(
          screenshotReplaceFile,
          'projects',
          screenshotDraft.title || screenshotReplaceFile.name,
          (progress) => setGalleryUploadProgress((current) => ({
            ...current,
            [galleryFileKey(screenshotReplaceFile)]: progress,
          })),
          projectId,
        )
        payload.media_id = uploaded.item.id
      }
      await adminApi.updateProjectMedia(projectId, editingScreenshotId, payload)
      screenshotUpdated = true
      try {
        setProjects((await adminApi.projects()).items || [])
      } catch (refreshError) {
        setError(`Screenshot saved, but the gallery could not be refreshed: ${refreshError.message}`)
      }
      setEditingScreenshotId(null)
      setScreenshotReplaceFile(null)
      setScreenshotReplacePreviewFile(null)
      setSuccess('Project screenshot updated successfully.')
    } catch (requestError) {
      if (screenshotUpdated) {
        setError(`Screenshot saved, but the gallery could not be refreshed: ${requestError.message}`)
      } else {
        setError(requestError.message)
      }
    } finally {
      setGalleryUploadProgress({})
      screenshotSubmitLock.current = false
      setBusy(false)
    }
  }

  const toggleScreenshotPublication = async (projectId, media) => {
    setBusy(true)
    setError('')
    try {
      await adminApi.updateProjectMedia(projectId, media.id, { is_published: media.is_published === false })
      setProjects((await adminApi.projects()).items || [])
      setSuccess(media.is_published === false ? 'Screenshot published.' : 'Screenshot unpublished.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const toggleScreenshotFeatured = async (projectId, media) => {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await adminApi.updateProjectMedia(projectId, media.id, { is_featured: !media.is_featured })
      setProjects((await adminApi.projects()).items || [])
      setSuccess(media.is_featured ? 'Featured screenshot cleared.' : 'Screenshot featured.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const resetCertificationEditor = () => {
    setEditingCertificationId(null)
    setCertificationDraft({})
    setCertificateImageFile(null)
    setCertificatePdfFile(null)
    setCertificateImageMediaId('')
    setCertificatePdfMediaId('')
    setCertificateImagePreview(null)
    setCertificatePdfPreview(null)
    setPendingCertificationUploads({})
    setCertUploadProgress(null)
    setError('')
    setSuccess('')
  }

  const selectCertificationUpload = (file, type) => {
    const typeError = certificationUploadTypeError(file, type)
    if (typeError) {
      setError(typeError)
      setPendingCertificationUploads((pending) => ({ ...pending, [type]: null }))
      if (type === 'image') {
        setCertificateImageFile(null)
        setCertificateImagePreview(null)
      } else {
        setCertificatePdfFile(null)
        setCertificatePdfPreview(null)
      }
      return
    }

    setError('')
    setPendingCertificationUploads((pending) => ({ ...pending, [type]: null }))
    if (type === 'image') {
      setCertificateImageFile(file)
      setCertificateImagePreview(file)
      if (file && editingCertificationId) {
        setCertificationDraft((draft) => ({ ...draft, clear_certificate_image: false }))
      }
    } else {
      setCertificatePdfFile(file)
      setCertificatePdfPreview(file)
      if (file && editingCertificationId) {
        setCertificationDraft((draft) => ({ ...draft, clear_certificate_pdf: false }))
      }
    }
  }

  const uploadCertificationFile = async (file, type, title, altText = '') => {
    const fileKey = galleryFileKey(file)
    setCertUploadProgress({ type, percent: 0 })
    try {
      const uploaded = await adminApi.uploadMedia(
        file,
        'certifications',
        type === 'image' ? altText || title : title,
        (percent) => setCertUploadProgress({ type, percent }),
      )
      const mediaId = uploaded.item?.id
      if (!mediaId) throw new Error('The upload completed without a media record. Retry the upload.')
      setPendingCertificationUploads((pending) => ({
        ...pending,
        [type]: { fileKey, mediaId },
      }))
      return mediaId
    } finally {
      setCertUploadProgress(null)
    }
  }

  const saveCertification = async (event) => {
    event.preventDefault()
    if (busy) return
    const fileTypeError = [
      certificateImageFile && certificationUploadTypeError(certificateImageFile, 'image'),
      certificatePdfFile && certificationUploadTypeError(certificatePdfFile, 'pdf'),
    ].find(Boolean)
    if (fileTypeError) {
      setError(fileTypeError)
      return
    }
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const shouldPublishCertification = form.get('is_published') === 'on'
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      let imageMediaId = certificateImageMediaId || form.get('image_media_id') || null
      let pdfMediaId = certificatePdfMediaId || form.get('pdf_media_id') || null
      if (certificateImageFile) {
        imageMediaId = pendingCertificationUploads.image?.fileKey === galleryFileKey(certificateImageFile)
          ? pendingCertificationUploads.image.mediaId
          : await uploadCertificationFile(certificateImageFile, 'image', form.get('name'), form.get('image_alt_text'))
      }
      if (certificatePdfFile) {
        pdfMediaId = pendingCertificationUploads.pdf?.fileKey === galleryFileKey(certificatePdfFile)
          ? pendingCertificationUploads.pdf.mediaId
          : await uploadCertificationFile(certificatePdfFile, 'pdf', form.get('name'))
      }
      const name = String(form.get('name') || '').trim()
      const slug = String(form.get('slug') || name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
      await adminApi.createCertification({
        name,
        slug,
        issuing_organization: form.get('issuing_organization'),
        category: form.get('category'),
        recipient_name: form.get('recipient_name'),
        credential_id: form.get('credential_id'),
        credential_url: form.get('credential_url'),
        issue_date: form.get('issue_date') || null,
        expiry_date: form.get('expiry_date') || null,
        image_media_id: imageMediaId,
        pdf_media_id: pdfMediaId,
        media_id: imageMediaId || pdfMediaId,
        description: form.get('description'),
        learning_outcomes: String(form.get('learning_outcomes') || '').split('\n').map((value) => value.trim()).filter(Boolean),
        skills_gained: String(form.get('skills_gained') || '').split('\n').map((value) => value.trim()).filter(Boolean),
        is_featured: form.get('is_featured') === 'on',
        is_published: form.get('is_published') === 'on',
        display_order: Number(form.get('display_order') || 0),
      })
      setCertifications((await adminApi.certifications()).items || [])
      setBrokenCertificationIds([])
      formElement.reset()
      resetCertificationEditor()
      setSuccess(shouldPublishCertification ? 'Certification published.' : 'Certification saved as draft.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const startCertificationEdit = (certification) => {
    setEditingCertificationId(certification.id)
    setCertificateImageFile(null)
    setCertificatePdfFile(null)
    setCertificateImagePreview(null)
    setCertificatePdfPreview(null)
    setCertificateImageMediaId('')
    setCertificatePdfMediaId('')
    setPendingCertificationUploads({})
    setCertUploadProgress(null)
    setCertificationDraft({
      name: typeof certification.name === 'string' ? certification.name : certification.name?.en || '',
      slug: certification.slug || '',
      issuing_organization: certification.issuing_organization || '',
      category: certification.category || 'General',
      recipient_name: certification.recipient_name || '',
      credential_id: certification.credential_id || '',
      credential_url: certification.credential_url || '',
      issue_date: certification.issue_date ? certification.issue_date.slice(0, 10) : '',
      expiry_date: certification.expiry_date ? certification.expiry_date.slice(0, 10) : '',
      description: typeof certification.description === 'string' ? certification.description : certification.description?.en || '',
      learning_outcomes: (certification.learning_outcomes || []).join('\n'),
      skills_gained: (certification.skills_gained || []).join('\n'),
      is_featured: certification.is_featured === true,
      is_published: certification.is_published === true,
      display_order: certification.display_order ?? 0,
      image_media_id: certification.image_media_id || null,
      pdf_media_id: certification.pdf_media_id || null,
      image_url: certification.image_url || null,
      pdf_url: certification.pdf_url || null,
      image_alt_text: typeof certification.image_alt_text === 'string'
        ? certification.image_alt_text
        : certification.image_alt_text?.en || '',
      media_id: certification.media_id || null,
      original_image_media_id: certification.image_media_id || null,
      original_pdf_media_id: certification.pdf_media_id || null,
      clear_certificate_image: false,
      clear_certificate_pdf: false,
    })
  }

  const saveCertificationEdit = async (event) => {
    event.preventDefault()
    if (!editingCertificationId || busy) return
    const fileTypeError = [
      certificateImageFile && certificationUploadTypeError(certificateImageFile, 'image'),
      certificatePdfFile && certificationUploadTypeError(certificatePdfFile, 'pdf'),
    ].find(Boolean)
    if (fileTypeError) {
      setError(fileTypeError)
      return
    }
    setBusy(true)
    setError('')
    try {
      const payload = {
        name: certificationDraft.name,
        slug: certificationDraft.slug,
        issuing_organization: certificationDraft.issuing_organization,
        category: certificationDraft.category,
        recipient_name: certificationDraft.recipient_name,
        credential_id: certificationDraft.credential_id,
        credential_url: certificationDraft.credential_url,
        issue_date: certificationDraft.issue_date || null,
        expiry_date: certificationDraft.expiry_date || null,
        description: certificationDraft.description,
        learning_outcomes: String(certificationDraft.learning_outcomes || '').split('\n').map((value) => value.trim()).filter(Boolean),
        skills_gained: String(certificationDraft.skills_gained || '').split('\n').map((value) => value.trim()).filter(Boolean),
        is_featured: certificationDraft.is_featured,
        is_published: certificationDraft.is_published,
        display_order: Number(certificationDraft.display_order || 0),
      }
      let imageMediaId = certificationDraft.clear_certificate_image
        ? null
        : certificationDraft.image_media_id || null
      let pdfMediaId = certificationDraft.clear_certificate_pdf
        ? null
        : certificationDraft.pdf_media_id || null
      if (certificateImageFile) {
        imageMediaId = pendingCertificationUploads.image?.fileKey === galleryFileKey(certificateImageFile)
          ? pendingCertificationUploads.image.mediaId
          : await uploadCertificationFile(certificateImageFile, 'image', certificationDraft.name, certificationDraft.image_alt_text)
      }
      if (certificatePdfFile) {
        pdfMediaId = pendingCertificationUploads.pdf?.fileKey === galleryFileKey(certificatePdfFile)
          ? pendingCertificationUploads.pdf.mediaId
          : await uploadCertificationFile(certificatePdfFile, 'pdf', certificationDraft.name)
      }
      const imageChanged = Boolean(certificateImageFile)
        || certificationDraft.clear_certificate_image
        || certificationDraft.image_media_id !== certificationDraft.original_image_media_id
      const pdfChanged = Boolean(certificatePdfFile)
        || certificationDraft.clear_certificate_pdf
        || certificationDraft.pdf_media_id !== certificationDraft.original_pdf_media_id
      if (imageChanged) payload.image_media_id = imageMediaId
      if (pdfChanged) payload.pdf_media_id = pdfMediaId
      if (imageChanged || pdfChanged) {
        payload.media_id = imageMediaId || pdfMediaId || null
      }
      await adminApi.updateCertification(editingCertificationId, payload)
      setCertifications((await adminApi.certifications()).items || [])
      setBrokenCertificationIds([])
      resetCertificationEditor()
      setSuccess('Certification updated.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const toggleCertificationPublication = async (certification) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await adminApi.updateCertification(certification.id, { is_published: !certification.is_published })
      setCertifications((await adminApi.certifications()).items || [])
      setBrokenCertificationIds([])
      setSuccess(certification.is_published ? 'Certification unpublished.' : 'Certification published.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const deleteCertification = async (certification) => {
    if (busy) return
    if (!window.confirm(`Delete "${certificationTitle(certification)}"? The certification record will be removed; its media files will remain in the Media Library.`)) return
    setBusy(true)
    setError('')
    try {
      await adminApi.deleteCertification(certification.id)
      setCertifications((items) => items.filter((item) => item.id !== certification.id))
      setBrokenCertificationIds((ids) => ids.filter((id) => id !== certification.id))
      if (editingCertificationId === certification.id) resetCertificationEditor()
      setSuccess('Certification deleted.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const savedCertificationSummary = certificationStats(certifications)
  const brokenImageCount = certifications.filter((certification) => (
    hasCertificateDelivery(certification)
    && brokenCertificationIds.includes(certification.id)
    && !certification.pdf_delivery_available
    && !certification.pdf_url
  )).length
  const brokenPublishedImageCount = certifications.filter((certification) => (
    certification.is_published
    && hasCertificateDelivery(certification)
    && brokenCertificationIds.includes(certification.id)
    && !certification.pdf_delivery_available
    && !certification.pdf_url
  )).length
  const certificationSummary = {
    ...savedCertificationSummary,
    published: Math.max(0, savedCertificationSummary.published - brokenPublishedImageCount),
    missingDocuments: savedCertificationSummary.missingDocuments + brokenImageCount,
  }
  const certificationCategories = [...new Set(certifications.map((item) => item.category || 'General'))].sort()
  const certificationIssueYears = [...new Set(certifications
    .map((item) => String(item.issue_date || '').slice(0, 4))
    .filter((year) => /^\d{4}$/.test(year)))].sort((left, right) => right.localeCompare(left))
  const visibleCertifications = filterCertifications(certifications, {
    query: certQuery,
    status: certStatusFilter,
    category: certCategoryFilter,
    issueYear: certIssueYearFilter,
    expiration: certExpirationFilter,
    sort: certSort,
  })

  const uploadMedia = async (event) => {
    event.preventDefault()
    if (!selectedFile) return setError('Choose an image, video, or PDF first.')
    const mimeType = String(selectedFile.type || '').toLowerCase()
    const hasExtension = /\.[^.]+$/.test(selectedFile.name)
    const isGenericMime = ['', 'application/octet-stream', 'binary/octet-stream'].includes(mimeType)
    const isVideo = mimeType.startsWith('video/')
      || /\.(?:mp4|webm|mov|qt)$/i.test(selectedFile.name)
      || (!hasExtension && isGenericMime)
    setBusy(true)
    setError('')
    setSuccess('')
    setMediaUploadFailed(false)
    setMediaUploadProgress(0)
    try {
      await adminApi.uploadMedia(
        selectedFile,
        isVideo ? 'videos' : 'general',
        'SBH portfolio media',
        (progress) => setMediaUploadProgress(progress),
      )
      setMedia((await adminApi.media()).items || [])
      setSelectedFile(null)
      setMediaUploadProgress(null)
      if (mediaInputRef.current) mediaInputRef.current.value = ''
      setSuccess('Media uploaded to Cloudinary and saved in Neon.')
    } catch (requestError) {
      setMediaUploadFailed(true)
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const startVideoEdit = (item) => {
    const title = typeof item.title === 'string'
      ? item.title
      : item.title?.en || (item.original_name || item.file_name || '').replace(/\.[^.]+$/, '')
    const description = typeof item.description === 'string'
      ? item.description
      : item.description?.en || ''
    setEditingVideoId(item.id)
    setVideoDraft({ title, description })
  }

  const saveVideoDetails = async (event) => {
    event.preventDefault()
    if (!editingVideoId) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const result = await adminApi.updateVideoDetails(editingVideoId, videoDraft)
      setMedia((items) => items.map((item) => item.id === editingVideoId
        ? { ...item, ...result.item }
        : item))
      setEditingVideoId(null)
      setSuccess('Video title and description saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const toggleMediaPublication = async (item) => {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const result = await adminApi.setMediaPublication(item.id, !item.is_published)
      setMedia((items) => items.map((asset) => asset.id === item.id
        ? { ...asset, ...result.item }
        : asset))
      setSuccess(item.is_published ? 'Video unpublished from the public portfolio.' : 'Video published to the public portfolio.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const deleteMedia = async (id) => {
    const item = media.find((asset) => asset.id === id)
    if (!item) return
    if (!item.cleanup_pending
      && !window.confirm(`Permanently delete "${item.original_name || item.file_name}" from SBH media and Cloudinary?`)) return
    setBusy(true)
    setError('')
    try {
      await adminApi.deleteMedia(id)
      setMedia((items) => items.filter((item) => item.id !== id))
      setSuccess('Media deleted.')
    } catch (requestError) {
      const references = requestError.payload?.references
      if (requestError.status === 409 && Array.isArray(references)) {
        setMediaUsage({ item, references })
        setMediaReplacementFile(null)
        setMediaReplacementPreviewFile(null)
        setError('')
      } else {
        setError(requestError.message)
        if (requestError.payload?.cleanupPending) {
          setMedia((items) => items.map((asset) => asset.id === id
            ? { ...asset, cleanup_pending: true }
            : asset))
        }
      }
    } finally {
      setBusy(false)
    }
  }

  const openMediaUsage = async (item) => {
    setMediaUsageLoading(true)
    setMediaUsage({ item, references: [] })
    setMediaReplacementFile(null)
    setMediaReplacementPreviewFile(null)
    setError('')
    try {
      const result = await adminApi.mediaReferences(item.id)
      setMediaUsage({ item, references: result.references || [] })
    } catch (requestError) {
      setMediaUsage(null)
      setError(requestError.message)
    } finally {
      setMediaUsageLoading(false)
    }
  }

  const closeMediaUsage = () => {
    setMediaUsage(null)
    setMediaReplacementFile(null)
    setMediaReplacementProgress(null)
    setMediaReplacementPreviewFile(null)
    if (mediaReplaceInputRef.current) mediaReplaceInputRef.current.value = ''
  }

  const replaceMediaAsset = async () => {
    if (!mediaUsage || !mediaReplacementFile) return
    const item = mediaUsage.item
    const usageCount = mediaUsage.references.length
    if (!window.confirm(
      usageCount > 0
        ? `Replace "${item.original_name || item.file_name}" in all ${usageCount} listed place${usageCount === 1 ? '' : 's'}?`
        : `Replace "${item.original_name || item.file_name}" in the Media Library? No records currently reference it.`,
    )) return

    setBusy(true)
    setError('')
    setSuccess('')
    setMediaReplacementProgress(0)
    try {
      const result = await adminApi.replaceMedia(
        item.id,
        mediaReplacementFile,
        item.alt_text?.en || '',
        (progress) => setMediaReplacementProgress(progress),
      )
      setMedia((items) => {
        const remaining = items.filter((asset) => asset.id !== result.item.id && asset.id !== item.id)
        if (result.retained) {
          remaining.push({ ...item, references: result.references || [] })
        } else if (result.cleanupPending) {
          remaining.push({ ...item, cleanup_pending: true })
        }
        remaining.push(result.item)
        return remaining.sort((left, right) => new Date(right.created_at) - new Date(left.created_at))
      })
      const replacementMessage = result.replacedReferences > 0
        ? `Replacement verified in ${result.replacedReferences} database reference${result.replacedReferences === 1 ? '' : 's'}.`
        : 'The unlinked media asset was replaced; no content references were changed.'
      setSuccess(`${replacementMessage}${result.retained ? ' The previous asset remains because a reference appeared during cleanup; review its usage.' : ''}${result.cleanupPending ? ' Previous Cloudinary cleanup is pending; retry it from this library.' : ''}`)
      closeMediaUsage()
    } catch (requestError) {
      setError(requestError.message)
      if (requestError.payload?.cleanupPending) {
        try {
          setMedia((await adminApi.media()).items || [])
        } catch {
          setError(`${requestError.message} A replacement asset cleanup is pending; refresh the Media Library to retry it.`)
        }
      }
    } finally {
      setBusy(false)
      setMediaReplacementProgress(null)
    }
  }

  const openConversation = async (id) => {
    setConversationId(id)
    setError('')
    try {
      setMessages((await adminApi.conversationMessages(id)).items || [])
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const createConversation = async (event) => {
    event.preventDefault()
    if (!conversationSubject.trim()) return
    setBusy(true)
    try {
      const payload = await adminApi.createConversation(conversationSubject)
      setConversations((await adminApi.conversations()).items || [])
      setConversationId(payload.item.id)
      setConversationSubject('')
      setMessages([])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const sendMessage = async (event) => {
    event.preventDefault()
    if (!conversationId || !messageText.trim()) return
    setBusy(true)
    try {
      await adminApi.sendConversationMessage(conversationId, messageText)
      setMessages((await adminApi.conversationMessages(conversationId)).items || [])
      setMessageText('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const markNotificationRead = async (id) => {
    await adminApi.markNotificationRead(id)
    setNotifications((items) => items.map((item) => item.id === id ? { ...item, is_read: true } : item))
  }

  const readAllNotifications = async () => {
    await adminApi.readAllNotifications()
    setNotifications((items) => items.map((item) => ({ ...item, is_read: true })))
  }

  const addCvFiles = (files) => {
    const selected = Array.from(files || [])
    if (!selected.length) return
    const pdfs = selected.filter((file) => (
      file.type === 'application/pdf' && /\.pdf$/i.test(file.name)
    ))
    if (pdfs.length !== selected.length) setError('Only PDF files can be added.')
    setSuccess('')
    setCvDrafts((current) => [
      ...current,
      ...pdfs.map((file, index) => createResumeDraft(
        file,
        `${file.name}-${file.size}-${Date.now()}-${index}`,
        current.length + index + 1,
      )),
    ])
  }

  const uploadCv = async (event) => {
    event.preventDefault()
    if (!cvDrafts.length) return setError('Choose at least one PDF before uploading.')
    const oversized = cvDrafts.find((draft) => draft.file.size > MAX_FILE_BYTES)
    if (oversized) return setError(`${oversized.file.name} must be 50 MB or smaller.`)
    if (cvDrafts.some((draft) => (
      !draft.title.trim()
      || !Number.isInteger(Number(draft.display_order))
      || Number(draft.display_order) < 0
    ))) {
      return setError('Every CV needs a title and a non-negative display order.')
    }

    setBusy(true)
    setError('')
    setSuccess('')
    const created = []
    for (const draft of cvDrafts.filter((item) => item.status !== 'uploaded')) {
      try {
        setCvDrafts((items) => items.map((item) => item.id === draft.id
          ? { ...item, status: 'uploading' }
          : item))
        const uploaded = await adminApi.uploadMedia(
          draft.file,
          'resumes',
          draft.title,
          (progress) => setCvUploadProgress((current) => ({ ...current, [draft.id]: progress })),
        )
        const payload = resumePayloadFromDraft(draft)
        const published = await adminApi.publishResume({
          ...payload,
          media_id: uploaded.item.id,
          version: draft.version || '1',
        })
        created.push(published.item)
        setCvDrafts((items) => items.map((item) => item.id === draft.id
          ? { ...item, status: 'uploaded', progress: 100 }
          : item))
      } catch (requestError) {
        setCvDrafts((items) => items.map((item) => item.id === draft.id
          ? { ...item, status: 'error', error: requestError.message }
          : item))
      }
    }

    if (created.length) {
      setResumes((items) => [
        ...created,
        ...items.filter((item) => !created.some((createdItem) => createdItem.id === item.id))
          .map((item) => created.some((createdItem) => createdItem.is_primary)
            ? { ...item, is_primary: false }
            : item),
      ])
      setCurrentCv(created.find((item) => item.is_primary) || currentCv)
      setSuccess(`${created.length} CV${created.length === 1 ? '' : 's'} uploaded and saved.`)
    }
    setCvUploadProgress({})
    setBusy(false)
  }

  const assignExistingCv = async (event) => {
    event.preventDefault()
    const asset = media.find((item) => item.id === existingCvMediaId)
    if (!asset || asset.mime_type !== 'application/pdf' || asset.resource_type !== 'document') {
      return setError('Choose an existing PDF document from the Media Library.')
    }
    if ((asset.references || []).some((reference) => reference.table === 'resumes')) {
      return setError('This PDF is already assigned to a CV record.')
    }
    if (!existingCvTitle.trim()) return setError('Enter a title for this CV.')
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const result = await adminApi.publishResume({
        title: existingCvTitle.trim(),
        media_id: asset.id,
        language_code: 'en',
        version: '1',
        is_published: false,
        is_primary: false,
        display_order: resumes.length,
      })
      setResumes((items) => [result.item, ...items])
      setMedia((await adminApi.media()).items || [])
      setExistingCvMediaId('')
      setExistingCvTitle('')
      setSuccess('Existing PDF linked as a draft CV. Publish it from the CV library when ready.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const startCvEdit = (resume) => {
    setEditingCvId(resume.id)
    setCvDraft({
      title: resume.title || '',
      position: resume.position || '',
      department: resume.department || '',
      description: resume.description || '',
      display_order: resume.display_order ?? 0,
      is_published: resume.is_published !== false,
      is_featured: resume.is_primary === true,
      language_code: resume.language_code || 'en',
      version: resume.version || '1',
    })
    setError('')
    setSuccess('')
  }

  const openMediaReferenceEditor = (reference) => {
    const ownerId = reference.ownerId || reference.recordId
    if (reference.target === 'project') {
      const project = projects.find((item) => item.id === ownerId)
      if (!project) return false
      setTab('projects')
      startProjectEdit(project)
      return true
    }
    if (reference.target === 'certification') {
      const certification = certifications.find((item) => item.id === reference.recordId)
      if (!certification) return false
      setTab('certifications')
      startCertificationEdit(certification)
      return true
    }
    if (reference.target === 'resume') {
      const resume = resumes.find((item) => item.id === reference.recordId)
      if (!resume) return false
      setTab('cv')
      startCvEdit(resume)
      return true
    }
    if (reference.target === 'profile') {
      setTab('profile')
      return true
    }
    return false
  }

  const saveCvMetadata = async (event) => {
    event.preventDefault()
    if (!editingCvId) return
    const displayOrder = Number(cvDraft.display_order)
    if (!cvDraft.title.trim() || !Number.isInteger(displayOrder) || displayOrder < 0) {
      return setError('A CV title and a non-negative display order are required.')
    }
    setBusy(true)
    setError('')
    try {
      const payload = resumePayloadFromDraft(cvDraft)
      const updated = await adminApi.updateResume(editingCvId, payload)
      setResumes((items) => items.map((item) => item.id === editingCvId
        ? { ...item, ...updated.item, public_url: item.public_url, original_name: item.original_name }
        : payload.is_primary ? { ...item, is_primary: false } : item))
      setEditingCvId(null)
      setSuccess('CV details updated.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const toggleCvPublication = async (resume) => {
    setBusy(true)
    setError('')
    try {
      const updated = await adminApi.updateResume(resume.id, {
        title: resume.title,
        position: resume.position || '',
        department: resume.department || '',
        description: resume.description || '',
        display_order: resume.display_order ?? 0,
        is_published: !resume.is_published,
        is_primary: resume.is_primary,
        language_code: resume.language_code,
        version: resume.version,
      })
      setResumes((items) => items.map((item) => item.id === resume.id
        ? { ...item, ...updated.item }
        : item))
      setSuccess(resume.is_published ? 'CV unpublished.' : 'CV published.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const deleteCv = async (resume) => {
    if (!window.confirm(`Delete "${resume.title}" and remove its CV asset if it is not shared?`)) return
    setBusy(true)
    setError('')
    try {
      const result = await adminApi.deleteResume(resume.id)
      setResumes((items) => items.filter((item) => item.id !== resume.id))
      if (editingCvId === resume.id) setEditingCvId(null)
      setSuccess(result.cleanupPending
        ? 'CV record deleted; Cloudinary cleanup is pending. Retry from the Media Library.'
        : result.assetShared
          ? 'CV record deleted; its shared media asset was retained.'
          : result.cleanupError
            ? 'CV record deleted; the asset remains in the Media Library because cleanup is unavailable.'
            : 'CV deleted safely.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const replaceCv = async (resume, file) => {
    if (!resume || !file || cvReplaceLock.current) return
    if (file.size > MAX_FILE_BYTES) return setError(`${file.name} must be 50 MB or smaller.`)
    if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf')) {
      return setError('The replacement must be a PDF file.')
    }
    cvReplaceLock.current = true
    setCvReplacementDraft({ resumeId: resume.id, file, progress: 0, error: '' })
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const uploaded = await adminApi.uploadMedia(
        file,
        'resumes',
        resume.title,
        (progress) => setCvReplacementDraft((draft) => draft
          ? { ...draft, progress }
          : draft),
      )
      if (uploaded.item.id === resume.media_id) {
        setResumes((await adminApi.resumes()).items || [])
        setMedia((await adminApi.media()).items || [])
        setCvReplacementDraft(null)
        setReplaceCvId(null)
        setSuccess(uploaded.repaired
          ? 'PDF delivery repaired. The existing CV and media records were retained.'
          : 'This CV already uses that verified PDF; no replacement was needed.')
        return
      }
      const published = await adminApi.publishResume({
        media_id: uploaded.item.id,
        replaces_resume_id: resume.id,
        title: resume.title,
        position: resume.position || '',
        department: resume.department || '',
        description: resume.description || '',
        display_order: resume.display_order ?? 0,
        is_published: resume.is_published,
        is_primary: resume.is_primary,
        language_code: resume.language_code || 'en',
      })
      setResumes((items) => [
        published.item,
        ...items.map((item) => item.id === resume.id
          ? { ...item, is_published: false, is_primary: false }
          : published.item.is_primary && item.is_primary
            ? { ...item, is_primary: false }
            : item),
      ])
      setCvReplacementDraft(null)
      setReplaceCvId(null)
      setSuccess('CV replaced. The previous version was retained as a draft.')
    } catch (requestError) {
      setCvReplacementDraft((draft) => draft
        ? { ...draft, error: requestError.message }
        : draft)
      setError(requestError.message)
    } finally {
      setBusy(false)
      cvReplaceLock.current = false
      if (cvReplaceInputRef.current) cvReplaceInputRef.current.value = ''
    }
  }

  if (authStatus === 'checking') {
    return <main className="admin-shell"><section className="admin-panel"><p className="admin-status">{t.admin.checkingSession}</p></section></main>
  }

  if (authStatus === 'unavailable') {
    return (
      <main className="admin-shell">
        <section className="admin-panel" role="alert">
          <p className="admin-error">{error || t.admin.sessionUnavailable}</p>
          <div className="admin-skill-form-actions">
            <button className="button" type="button" onClick={() => window.location.reload()}>{t.admin.retry}</button>
            <a className="button button-secondary" href="/admin/login">{t.admin.signIn}</a>
          </div>
        </section>
      </main>
    )
  }

  if (authStatus === 'signed-out') {
    return (
      <main className="admin-shell">
        <div className="admin-auth-tools">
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
        <a className="admin-back-link" href="/"><ArrowLeft /> {t.pages.notFound.back}</a>
        <section className="admin-panel" aria-labelledby="admin-title">
          <div className="admin-heading-icon"><ShieldCheck /></div>
          <p className="eyebrow">{t.admin.privateAdministration}</p>
          <h1 id="admin-title">{t.admin.administratorTitle}</h1>
          <p className="admin-intro prose-copy">{t.admin.loginDescription}</p>
          <form className="admin-form" onSubmit={signIn}>
            <label htmlFor="admin-email">{t.admin.email}</label>
            <input id="admin-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <label htmlFor="admin-password">{t.admin.password}</label>
            <div className="password-field">
              <input id="admin-password" type={showLoginPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
              <button className="password-visibility" type="button" aria-label={showLoginPassword ? t.admin.hidePassword : t.admin.showPassword} aria-pressed={showLoginPassword} onClick={() => setShowLoginPassword((visible) => !visible)}>
                {showLoginPassword ? <EyeOff /> : <Eye />}
              </button>
            </div>
            <button className="button" type="submit" disabled={busy}>{busy ? t.admin.signingIn : t.admin.signIn}</button>
          </form>
          <a className="admin-forgot-link" href="/admin/forgot-password">{t.admin.forgotPassword}</a>
          <p className="admin-privacy-note prose-copy-sm">{t.admin.authorizedOnly}</p>
          {error && <p className="admin-error" role="alert">{error}</p>}
        </section>
      </main>
    )
  }

  const allTabs = [
    ['overview', t.admin.tabs.overview, <BarChart3 key="overview-icon" />],
    ['profile', t.admin.tabs.profile, <Users key="profile-icon" />],
    ['skills', t.admin.tabs.skills, <Plus key="skills-icon" />],
    ['projects', t.admin.tabs.projects, <FolderKanban key="projects-icon" />],
    ['services', t.admin.tabs.services, <BriefcaseBusiness key="services-icon" />],
    ['education', t.admin.tabs.education, <GraduationCap key="education-icon" />],
    ['experience', t.admin.tabs.experience, <BriefcaseBusiness key="experience-icon" />],
    ['certifications', t.admin.tabs.certifications, <ShieldCheck key="certifications-icon" />],
    ['blog', t.admin.tabs.blog, <FileText key="blog-icon" />],
    ['testimonials', t.admin.tabs.testimonials, <Users key="testimonials-icon" />],
    ['media', t.admin.tabs.media, <Upload key="media-icon" />],
    ['contacts', t.admin.tabs.contacts, <Mail key="contacts-icon" />],
    ['notifications', t.admin.tabs.notifications, <Bell key="notifications-icon" />],
    ['messages', t.admin.tabs.messages, <Mail key="messages-icon" />],
    ['cv', t.admin.tabs.cv, <FileText key="cv-icon" />],
    ['settings', t.admin.tabs.settings, <Settings key="settings-icon" />],
    ['security', t.admin.tabs.security, <ShieldCheck key="security-icon" />],
  ]
  const tabs = allTabs.filter(([id]) => canViewAdminTab(admin, id))
  const canUpdateProfile = hasAdminPermission(admin, 'profile.update')
  const editingSkill = skills.find((skill) => skill.id === editingSkillId) || null
  const editingProject = projects.find((project) => project.id === editingProjectId) || null
  const editingEducation = educationRecords.find((item) => item.id === editingEducationId) || null
  const editingExperience = experienceRecords.find((item) => item.id === editingExperienceId) || null
  const editingService = services.find((item) => item.id === editingServiceId) || null
  const editingBlogPost = blogPosts.find((item) => item.id === editingBlogId) || null
  const editingTestimonial = testimonials.find((item) => item.id === editingTestimonialId) || null
  const filteredSkillRecords = skills.filter((skill) => {
    if (skillCategoryFilter && skill.category_id !== skillCategoryFilter) return false
    const query = skillQuery.trim().toLocaleLowerCase()
    if (!query) return true
    return [
      skillText(skill.name),
      skillText(skill.description),
      skillText(skill.category_name),
    ].some((value) => value.toLocaleLowerCase().includes(query))
  })
  const filteredEducationRecords = educationRecords.filter((item) => {
    const query = educationQuery.trim().toLocaleLowerCase()
    const matchesQuery = !query || [
      item.institution,
      skillText(item.qualification),
      skillText(item.field_of_study),
    ].some((value) => String(value || '').toLocaleLowerCase().includes(query))
    return matchesQuery && (educationStatusFilter === 'all'
      || (educationStatusFilter === 'published' ? item.is_published : !item.is_published))
  })
  const filteredExperienceRecords = experienceRecords.filter((item) => {
    const query = experienceQuery.trim().toLocaleLowerCase()
    const matchesQuery = !query || [
      item.organization,
      skillText(item.position),
      item.employment_type,
      item.location,
    ].some((value) => String(value || '').toLocaleLowerCase().includes(query))
    return matchesQuery && (experienceStatusFilter === 'all'
      || (experienceStatusFilter === 'published' ? item.is_published : !item.is_published))
  })
  const filteredServices = services.filter((item) => {
    const query = serviceQuery.trim().toLocaleLowerCase()
    const matchesQuery = !query || [
      skillText(item.title),
      item.slug,
      skillText(item.description),
      item.icon,
    ].some((value) => String(value || '').toLocaleLowerCase().includes(query))
    return matchesQuery && (serviceStatusFilter === 'all'
      || (serviceStatusFilter === 'published' ? item.is_active : !item.is_active))
  })
  const filteredBlogPosts = blogPosts.filter((item) => {
    return blogMatchesLifecycle(item, blogQuery, blogStatusFilter)
      && (blogCategoryFilter === 'all' || item.category_id === blogCategoryFilter)
  })
  const filteredProjects = projects.filter((project) => (
    projectMatchesLifecycle(project, projectQuery, projectLifecycleFilter)
  ))
  const filteredTestimonials = testimonials.filter((item) => {
    const query = testimonialQuery.trim().toLocaleLowerCase()
    const matchesQuery = !query || [
      item.person_name,
      item.person_position,
      item.organization,
      skillText(item.message),
    ].some((value) => String(value || '').toLocaleLowerCase().includes(query))
    const isPublic = item.is_approved && item.is_published
    return matchesQuery && (testimonialStatusFilter === 'all'
      || (testimonialStatusFilter === 'published' ? isPublic : !isPublic))
  })
  const filteredMedia = media.filter((item) => {
    const fileName = `${item.original_name || ''} ${item.file_name || ''}`.toLowerCase()
    const hasReferences = (item.references || []).length > 0
    return (!mediaQuery.trim() || fileName.includes(mediaQuery.trim().toLowerCase()))
      && (mediaTypeFilter === 'all' || item.resource_type === mediaTypeFilter)
      && (mediaUsageFilter === 'all'
        || (mediaUsageFilter === 'used' ? hasReferences : !hasReferences))
      && (mediaPublicationFilter === 'all'
        || (mediaPublicationFilter === 'published'
          ? mediaIsPublished(item)
          : !mediaIsPublished(item)))
  })
  const stats = dashboard?.stats
  const dashboardSections = stats ? [
    {
      title: 'Project Overview',
      tab: 'projects',
      cards: [
        { label: 'Total Projects', value: stats.projects, detail: 'Persisted project records' },
        { label: 'Saved Projects', value: stats.projects, detail: 'Successfully saved in the database' },
        { label: 'Published Projects', value: stats.published_projects, detail: 'Publicly available' },
        { label: 'Draft Projects', value: stats.draft_projects, detail: 'Saved but unpublished' },
        { label: 'Featured Projects', value: stats.featured_projects ?? 0, detail: 'Independent featured designation' },
      ],
    },
    {
      title: 'Blog Overview',
      tab: 'blog',
      cards: [
        { label: 'Total Blog Posts', value: stats.blog_posts, detail: 'All saved articles' },
        { label: 'Saved Blog Posts', value: stats.blog_posts, detail: 'Successfully persisted articles' },
        { label: 'Published Blog Posts', value: stats.published_blog_posts, detail: 'Status published with publication date' },
        { label: 'Draft Blog Posts', value: stats.draft_blog_posts, detail: 'Status draft' },
      ],
    },
    {
      title: 'Content Overview',
      tab: null,
      cards: [
        { label: 'Skills', value: stats.skills, detail: 'Total skill records' },
        { label: 'Services', value: stats.services, detail: 'Total service records' },
        { label: 'Education', value: stats.education, detail: 'Total education records' },
        { label: 'Experience', value: stats.experience, detail: 'Total experience records' },
        { label: 'Certifications', value: stats.certifications, detail: 'Total certification records' },
        { label: 'Testimonials', value: stats.testimonials ?? 0, detail: 'Total testimonial records' },
      ],
    },
    {
      title: 'Communication Overview',
      tab: 'contacts',
      cards: [
        { label: 'Total Messages', value: stats.contacts, detail: 'All received messages' },
        { label: 'Unread Messages', value: stats.unread_contacts, detail: 'Status: new' },
        { label: 'Read Messages', value: stats.read_contacts ?? 0, detail: 'Status: not new' },
      ],
    },
  ] : []
  const recentActivitySections = ['created', 'updated', 'published', 'unpublished'].map((category) => ({
    category,
    label: {
      created: 'Recently Created',
      updated: 'Recently Updated',
      published: 'Recently Published',
      unpublished: 'Recently Unpublished',
    }[category],
    items: (dashboard?.activity || [])
      .filter((item) => classifyAuditActivity(item.action, item.entity_type) === category)
      .slice(0, 5),
  }))
  const greeting = DASHBOARD_RENDERED_AT.getHours() < 12
    ? t.admin.greeting.morning
    : DASHBOARD_RENDERED_AT.getHours() < 18
      ? t.admin.greeting.afternoon
      : t.admin.greeting.evening

  return (
    <main className="admin-dashboard">
      <aside className="admin-sidebar">
        <a className="brand" href="/"><span>SBH</span>.</a>
        <div className="admin-user"><strong>{admin?.name}</strong><small>{admin?.email}</small></div>
        <nav aria-label={t.admin.sectionsLabel}>
          {tabs.map(([id, label, icon]) => (
            <button
              type="button"
              className={tab === id ? 'active' : ''}
              key={id}
              aria-label={label}
              aria-current={tab === id ? 'page' : undefined}
              title={label}
              onClick={() => selectTab(id)}
            >
              {icon}<span>{label}</span>
            </button>
          ))}
          <a className="admin-portfolio-link" href={PUBLIC_PORTFOLIO_URL} target="_blank" rel="noopener noreferrer" aria-label={t.admin.viewPortfolio} title={t.admin.viewPortfolio}>
            <ExternalLink /><span>{t.admin.viewPortfolio}</span>
          </a>
        </nav>
        <button className="admin-logout" type="button" aria-label={t.admin.signOut} title={t.admin.signOut} onClick={signOut} disabled={busy}><LogOut /> {t.admin.signOut}</button>
      </aside>

      <section className="admin-workspace">
        <header className="admin-workspace-header">
          <div><p className="eyebrow">{t.admin.liveAdministration}</p><h1>{tabs.find(([id]) => id === tab)?.[1]}</h1></div>
          <div className="admin-workspace-actions">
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
            <a className="admin-header-portfolio" href={PUBLIC_PORTFOLIO_URL} target="_blank" rel="noopener noreferrer">
              <ExternalLink /> {t.admin.viewPortfolio}
            </a>
          </div>
        </header>

        {tab === 'overview' && (
          dashboard ? (
            <div className="admin-overview">
              <section className="admin-welcome-card">
                <div>
                  <p className="admin-breadcrumb">{adminCopy.workspace} <span>/</span> {t.admin.tabs.overview}</p>
                  <p className="eyebrow">{greeting}, {admin?.name?.split(' ')[0] || 'administrator'}</p>
                  <h2>{adminCopy.portfolioOverview}</h2>
                  <p className="prose-copy">{adminCopy.welcomeDescription}</p>
                </div>
                <time dateTime={DASHBOARD_RENDERED_AT.toISOString()}>
                  {DASHBOARD_DATE_FORMATTER.format(DASHBOARD_RENDERED_AT)}
                </time>
                {tabs.length > 1 && (
                  <div className="admin-quick-actions" aria-label={adminCopy.quickActions}>
                    {hasAdminPermission(admin, 'projects.manage') && <button className="button" type="button" onClick={() => selectTab('projects')}><Plus /> {adminCopy.addProject}</button>}
                    {hasAdminPermission(admin, 'skills.manage') && <button className="button button-secondary" type="button" onClick={() => selectTab('skills')}><Plus /> {adminCopy.addSkill}</button>}
                    {hasAdminPermission(admin, 'media.manage') && <button className="button button-secondary" type="button" onClick={() => selectTab('media')}><Upload /> {adminCopy.uploadMedia}</button>}
                    {canUpdateProfile && <button className="button button-secondary" type="button" onClick={() => selectTab('profile')}><Users /> {adminCopy.editProfile}</button>}
                  </div>
                )}
              </section>

              <div className="admin-lifecycle-overview" aria-label={adminCopy.statistics}>
                {dashboardSections.map((section) => (
                  <section className="admin-lifecycle-section" key={section.title}>
                    <div className="admin-card-heading">
                      <div><p className="eyebrow">Dashboard</p><h2>{section.title}</h2></div>
                      {section.tab && (
                        <button type="button" className="admin-row-action" onClick={() => selectTab(section.tab)}>
                          Manage
                        </button>
                      )}
                    </div>
                    <div className="admin-lifecycle-cards">
                      {section.cards.map((item) => (
                        <article className="admin-lifecycle-card" key={item.label}>
                          <span>{item.label}</span>
                          <strong>{item.value ?? 0}</strong>
                          <small>{item.detail}</small>
                        </article>
                      ))}
                    </div>
                  </section>
                ))}
              </div>

              <div className="admin-overview-columns">
                <section className="admin-overview-card">
                  <div className="admin-card-heading">
                    <div><p className="eyebrow">{adminCopy.portfolio}</p><h2>{adminCopy.publishedSkills}</h2></div>
                  </div>
                  {dashboard.analytics?.skills_by_category?.length ? (
                    <div className="admin-bar-list">
                      {dashboard.analytics.skills_by_category.map((category) => {
                        const maxSkills = Math.max(1, ...dashboard.analytics.skills_by_category.map((item) => item.skills))
                        const name = typeof category.name === 'string'
                          ? category.name
                          : category.name?.en || category.name?.am || 'Untitled category'
                        return (
                          <div className="admin-bar-row" key={category.id}>
                            <div><span>{name}</span><strong>{category.skills}</strong></div>
                            <progress max={maxSkills} value={category.skills} aria-label={`${name}: ${category.skills} published skills`} />
                          </div>
                        )
                      })}
                    </div>
                  ) : <p className="admin-empty-state">{adminCopy.noSkillCategories}</p>}
                </section>

                <section className="admin-overview-card">
                  <div className="admin-card-heading">
                    <div><p className="eyebrow">{adminCopy.system}</p><h2>{adminCopy.serviceHealth}</h2></div>
                    {dashboard.health?.checked_at && <small>Checked {dashboard.health.checked_at.slice(11, 19)} UTC</small>}
                  </div>
                  <div className="admin-health-list">
                    {[
                      ['Backend API', dashboard.health?.backend],
                      ['Neon database', dashboard.health?.database],
                      ['Cloudinary configuration', dashboard.health?.cloudinary],
                      ['Resend configuration', dashboard.health?.resend],
                      ['Gmail', dashboard.health?.gmail],
                      ['Backups', dashboard.health?.backups],
                    ].map(([label, status]) => (
                      <div className="admin-health-row" key={label}>
                        <span>{label}</span>
                        <strong className={`admin-health-status ${['online', 'connected', 'configured'].includes(status) ? 'is-ready' : 'is-pending'}`}>
                          {(status || 'unknown').replace(/_/g, ' ')}
                        </strong>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="admin-overview-card">
                  <div className="admin-card-heading">
                    <div><p className="eyebrow">{adminCopy.inbox}</p><h2>{adminCopy.contactActivity}</h2></div>
                  </div>
                  {dashboard.analytics?.contact_messages_by_month?.length ? (
                    <div className="admin-bar-list">
                      {dashboard.analytics.contact_messages_by_month.map((month) => (
                        <div className="admin-bar-row" key={month.month}>
                          <div><span>{formatMonthLabel(month.month)}</span><strong>{month.count}</strong></div>
                          <progress
                            max={Math.max(1, ...dashboard.analytics.contact_messages_by_month.map((item) => item.count))}
                            value={month.count}
                            aria-label={`${month.month}: ${month.count} contact messages`}
                          />
                        </div>
                      ))}
                    </div>
                  ) : <p className="admin-empty-state">{adminCopy.noContactActivity}</p>}
                </section>

                <section className="admin-overview-card">
                  <div className="admin-card-heading">
                    <div><p className="eyebrow">{adminCopy.growth}</p><h2>{adminCopy.contentAdded}</h2></div>
                  </div>
                  {dashboard.analytics?.content_added_by_month?.length ? (
                    <div className="admin-bar-list">
                      {dashboard.analytics.content_added_by_month.map((month) => (
                        <div className="admin-bar-row" key={month.month}>
                          <div><span>{formatMonthLabel(month.month)}</span><strong>{month.count}</strong></div>
                          <progress
                            max={Math.max(1, ...dashboard.analytics.content_added_by_month.map((item) => item.count))}
                            value={month.count}
                            aria-label={`${month.month}: ${month.count} content records added`}
                          />
                        </div>
                      ))}
                    </div>
                  ) : <p className="admin-empty-state">{adminCopy.noRecentContent}</p>}
                </section>

                <section className="admin-overview-card">
                  <div className="admin-card-heading">
                    <div><p className="eyebrow">{adminCopy.auditLog}</p><h2>Recent Activity</h2></div>
                  </div>
                  <div className="admin-recent-activity-grid">
                    {recentActivitySections.map((section) => (
                      <article className="admin-recent-activity-column" key={section.category}>
                        <h3>{section.label}</h3>
                        {section.items.length ? (
                          <div className="admin-activity-list">
                            {section.items.map((item) => (
                              <div className="admin-activity-row" key={item.id}>
                                <span className="admin-activity-marker" aria-hidden="true" />
                                <div>
                                  <strong>{item.action.replace(/[._]/g, ' ')}</strong>
                                  <p>{item.entity_type || 'system'} · {item.actor || 'Administrator'}</p>
                                </div>
                                <time dateTime={item.created_at}>{formatAuditTimestamp(item.created_at)}</time>
                              </div>
                            ))}
                          </div>
                        ) : <p className="admin-empty-state">No verified activity.</p>}
                      </article>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          ) : error ? (
            <p className="admin-empty-state" role="status">Dashboard data is unavailable. Check the error above and retry.</p>
          ) : (
            <p className="admin-empty-state" role="status">{adminCopy.loadingDashboard}</p>
          )
        )}

        {tab === 'security' && (
          <form className="admin-editor" onSubmit={changePassword}>
            <h2>{adminCopy.changePassword}</h2>
            <p>{adminCopy.passwordHint}</p>
            <label>{adminCopy.currentPassword}<input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label>
            <label>{adminCopy.newPassword}<input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={20} maxLength={72} required /></label>
            <label>{adminCopy.confirmPassword}<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={20} maxLength={72} required /></label>
            <button className="button" type="submit" disabled={busy}>{adminCopy.savePassword}</button>
          </form>
        )}

        {tab === 'profile' && (
          <form className="admin-editor" onSubmit={saveProfile}>
            <fieldset className="admin-project-section">
              <legend>{adminCopy.profileImage}</legend>
              {media.find((item) => item.id === profile.profile_image_id)?.public_url && (
                <div className="admin-project-cover-frame">
                  <img
                    src={media.find((item) => item.id === profile.profile_image_id).public_url}
                    alt="Selected profile image"
                  />
                </div>
              )}
              <p className="admin-project-section-help">{adminCopy.safeCurrentImage}</p>
              {canUpdateProfile && <label>{adminCopy.profileImage}
                <select
                  value={profile.profile_image_id || ''}
                  onChange={(event) => setProfile({ ...profile, profile_image_id: event.target.value || null })}
                >
                  <option value="">{adminCopy.noProfileImage}</option>
                  {media.filter((item) => item.resource_type === 'image').map((item) => (
                    <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>
                  ))}
                </select>
              </label>}
            </fieldset>
            <label>{adminCopy.fullName}<input value={profile.full_name || ''} onChange={(event) => setProfile({ ...profile, full_name: event.target.value })} required readOnly={!canUpdateProfile} /></label>
            <label>{adminCopy.headline}<input value={profile.headline?.en || ''} onChange={(event) => setProfile({ ...profile, headline: { en: event.target.value } })} readOnly={!canUpdateProfile} /></label>
            <label>{adminCopy.biography}<textarea value={profile.biography?.en || ''} onChange={(event) => setProfile({ ...profile, biography: { en: event.target.value } })} readOnly={!canUpdateProfile} /></label>
            <div className="admin-editor-grid">
              <label>{adminCopy.location}<input value={profile.location || ''} onChange={(event) => setProfile({ ...profile, location: event.target.value })} readOnly={!canUpdateProfile} /></label>
              <label>{adminCopy.email}<input type="email" value={profile.contact_email || ''} onChange={(event) => setProfile({ ...profile, contact_email: event.target.value })} readOnly={!canUpdateProfile} /></label>
              <label>{adminCopy.phone}<input value={profile.contact_phone || ''} onChange={(event) => setProfile({ ...profile, contact_phone: event.target.value })} readOnly={!canUpdateProfile} /></label>
            </div>
            {canUpdateProfile && <button className="button" type="submit" disabled={busy}>{adminCopy.saveProfile}</button>}
          </form>
        )}

        {tab === 'services' && (
          <div className="admin-record-workspace">
            <form className="admin-editor" key={editingService?.id || 'new-service'} onSubmit={saveService}>
              <h2>{editingService ? `Edit ${t.admin.tabs.services.toLowerCase()}` : `Add ${t.admin.tabs.services.toLowerCase()}`}</h2>
              <label>Service title <span aria-hidden="true">*</span>
                <input name="title" required maxLength="255" defaultValue={skillText(editingService?.title)} />
              </label>
              <label>URL slug <span aria-hidden="true">*</span>
                <input name="slug" required maxLength="150" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" title="Use lowercase letters, numbers, and hyphens." defaultValue={editingService?.slug || ''} />
              </label>
              <label>Short description<textarea name="description" maxLength="5000" defaultValue={skillText(editingService?.description)} /></label>
              <div className="admin-editor-grid">
                <label>Icon name<input name="icon" maxLength="120" defaultValue={editingService?.icon || ''} placeholder="Optional existing icon name" /></label>
                <label>Display order<input name="display_order" type="number" min="0" step="1" defaultValue={editingService?.display_order ?? 0} /></label>
              </div>
              <label className="admin-checkbox">
                <input name="is_active" type="checkbox" defaultChecked={editingService?.is_active || false} />
                Published on the public services page
              </label>
              <div className="admin-skill-form-actions">
                <button className="button" type="submit" disabled={busy}>{busy ? 'Saving…' : editingService ? 'Save changes' : 'Save service'}</button>
                <button className="button button-secondary" type="button" disabled={busy} onClick={(event) => {
                  const form = new FormData(event.currentTarget.form)
                  setContentPreview({
                    type: 'service',
                    title: String(form.get('title') || ''),
                    description: String(form.get('description') || ''),
                    icon: String(form.get('icon') || ''),
                  })
                }}>Preview</button>
                {editingService && <button className="button button-secondary" type="button" disabled={busy} onClick={() => setEditingServiceId(null)}>Cancel edit</button>}
              </div>
            </form>
            <div className="admin-table-card">
              <div className="admin-skill-table-heading">
                <div><h2>Services</h2><p>Only active services are shown on the public portfolio.</p></div>
                <span className="admin-skill-count">{filteredServices.length} of {services.length}</span>
              </div>
              {contentModuleLoading.services && <p className="admin-empty-state" role="status">Loading services…</p>}
              {contentModuleErrors.services && <p className="admin-error" role="alert">{contentModuleErrors.services} <button type="button" className="admin-row-action" onClick={() => reloadContentModule('services')}>Retry</button></p>}
              <div className="admin-record-filters">
                <label><Search aria-hidden="true" /><input type="search" value={serviceQuery} onChange={(event) => setServiceQuery(event.target.value)} placeholder="Search title, slug, or description" aria-label="Search services" /></label>
                <label><span>Publication</span><select value={serviceStatusFilter} onChange={(event) => setServiceStatusFilter(event.target.value)}><option value="all">All services</option><option value="published">Published</option><option value="draft">Draft</option></select></label>
              </div>
              <div className="admin-skill-table-wrap">
                <table className="admin-skill-table">
                  <thead><tr><th>Service</th><th>Order</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {filteredServices.map((item) => (
                      <tr key={item.id}>
                        <td><strong>{skillText(item.title)}</strong><small>/{item.slug}</small><small>{skillText(item.description) || 'No description'}</small></td>
                        <td>{item.display_order}</td>
                        <td><span className={`admin-skill-status${item.is_active ? ' is-published' : ''}`}>{item.is_active ? 'Published' : 'Draft'}</span></td>
                        <td><div className="admin-skill-actions">
                          <button type="button" className="admin-row-action" onClick={() => setContentPreview({ type: 'service', title: skillText(item.title), description: skillText(item.description), icon: item.icon })}><Eye /> Preview</button>
                          <button type="button" className="admin-row-action" onClick={() => setEditingServiceId(item.id)} disabled={busy}><Pencil /> Edit</button>
                          <button type="button" className="admin-row-action" onClick={() => toggleServicePublication(item)} disabled={busy}>{item.is_active ? 'Unpublish' : 'Publish'}</button>
                          <button type="button" className="admin-row-action is-danger" onClick={() => deleteService(item)} disabled={busy}><Trash2 /> Delete</button>
                        </div></td>
                      </tr>
                    ))}
                    {filteredServices.length === 0 && !contentModuleLoading.services && !contentModuleErrors.services && <tr><td colSpan="4"><p className="admin-empty-state">{serviceQuery || serviceStatusFilter !== 'all' ? 'No services match these filters.' : 'No services have been added yet.'}</p></td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'blog' && (
          <div className="admin-record-workspace">
            <form className="admin-editor" key={editingBlogPost?.id || 'new-blog-post'} onSubmit={saveBlogPost}>
              <h2>{editingBlogPost ? 'Edit article' : 'Add article'}</h2>
              <label>Title <span aria-hidden="true">*</span>
                <input name="title" required maxLength="255" defaultValue={skillText(editingBlogPost?.title)} />
              </label>
              <label>URL slug <span aria-hidden="true">*</span>
                <input name="slug" required maxLength="180" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" title="Use lowercase letters, numbers, and hyphens." defaultValue={editingBlogPost?.slug || ''} />
              </label>
              <label>Summary<textarea name="excerpt" maxLength="5000" defaultValue={skillText(editingBlogPost?.excerpt)} /></label>
              <label>Article content <span aria-hidden="true">*</span>
                <textarea name="body" required maxLength="100000" rows="12" defaultValue={skillText(editingBlogPost?.body)} />
              </label>
              <div className="admin-editor-grid">
                <label>Category
                  <select name="category_id" defaultValue={editingBlogPost?.category_id || ''}>
                    <option value="">No category</option>
                    {blogCategories.filter((category) => category.is_active || category.id === editingBlogPost?.category_id).map((category) => (
                      <option key={category.id} value={category.id}>{skillText(category.name) || category.slug}</option>
                    ))}
                  </select>
                </label>
                <label>Publication status
                  <select name="status" defaultValue={editingBlogPost?.status || 'draft'}>
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                </label>
              </div>
              {hasAdminPermission(admin, 'media.manage') && (
                <label>Cover image
                  <select name="cover_image_id" defaultValue={editingBlogPost?.cover_image_id || ''}>
                    <option value="">No cover image</option>
                    {media.filter((item) => item.resource_type === 'image' && item.mime_type?.startsWith('image/')).map((item) => (
                      <option key={item.id} value={item.id}>{item.original_name || item.file_name}</option>
                    ))}
                  </select>
                </label>
              )}
              {editingBlogPost?.published_at && <p className="admin-form-hint">Published {new Date(editingBlogPost.published_at).toLocaleString()}. Publishing a draft sets its publication time automatically; scheduled publication is not supported by the existing schema.</p>}
              <div className="admin-skill-form-actions">
                <button className="button" type="submit" disabled={busy}>{busy ? 'Saving…' : editingBlogPost ? 'Save changes' : 'Save article'}</button>
                <button className="button button-secondary" type="button" disabled={busy} onClick={(event) => {
                  const form = new FormData(event.currentTarget.form)
                  const coverId = String(form.get('cover_image_id') || editingBlogPost?.cover_image_id || '')
                  const cover = media.find((item) => item.id === coverId)
                  setContentPreview({
                    type: 'blog',
                    title: String(form.get('title') || ''),
                    description: String(form.get('excerpt') || ''),
                    body: String(form.get('body') || ''),
                    image: cover?.public_url || editingBlogPost?.cover_url || '',
                  })
                }}>Preview</button>
                {editingBlogPost && <button className="button button-secondary" type="button" disabled={busy} onClick={() => setEditingBlogId(null)}>Cancel edit</button>}
              </div>
            </form>
            <div className="admin-table-card">
              <div className="admin-skill-table-heading">
                <div><h2>Articles</h2><p>Only published posts with a publication date appear publicly.</p></div>
                <span className="admin-skill-count">{filteredBlogPosts.length} of {blogPosts.length}</span>
              </div>
              {contentModuleLoading.blog && <p className="admin-empty-state" role="status">Loading articles and categories…</p>}
              {contentModuleErrors.blog && <p className="admin-error" role="alert">{contentModuleErrors.blog} <button type="button" className="admin-row-action" onClick={() => reloadContentModule('blog')}>Retry</button></p>}
              <div className="admin-record-filters">
                <label><Search aria-hidden="true" /><input type="search" value={blogQuery} onChange={(event) => setBlogQuery(event.target.value)} placeholder="Search title, slug, or content" aria-label="Search blog articles" /></label>
                <label><span>Lifecycle</span><select value={blogStatusFilter} onChange={(event) => setBlogStatusFilter(event.target.value)}><option value="all">All</option><option value="saved">Saved</option><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>
                <label><span>Category</span><select value={blogCategoryFilter} onChange={(event) => setBlogCategoryFilter(event.target.value)}><option value="all">All categories</option>{blogCategories.map((category) => <option key={category.id} value={category.id}>{skillText(category.name) || category.slug}</option>)}</select></label>
              </div>
              <div className="admin-skill-table-wrap">
                <table className="admin-skill-table">
                  <thead><tr><th>Article</th><th>Category</th><th>Status</th><th>Published</th><th>Actions</th></tr></thead>
                  <tbody>
                    {filteredBlogPosts.map((item) => (
                      <tr key={item.id}>
                        <td><strong>{skillText(item.title)}</strong><small>/{item.slug}</small><small>{skillText(item.excerpt)}</small></td>
                        <td>{skillText(item.category_name) || '—'}</td>
                        <td>
                          <div className="admin-lifecycle-badges">
                            <span className="admin-lifecycle-badge is-saved">Saved</span>
                            {item.status === 'published' && item.published_at
                              ? <span className="admin-lifecycle-badge is-published">Published</span>
                              : <span className="admin-lifecycle-badge is-draft">{item.status === 'archived' ? 'Archived' : 'Draft'}</span>}
                          </div>
                        </td>
                        <td>{item.published_at ? new Date(item.published_at).toLocaleDateString() : '—'}</td>
                        <td><div className="admin-skill-actions">
                          <button type="button" className="admin-row-action" onClick={() => setContentPreview({ type: 'blog', title: skillText(item.title), description: skillText(item.excerpt), body: skillText(item.body), image: item.cover_url || '' })}><Eye /> Preview</button>
                          {item.status === 'published' && item.published_at && <a className="admin-row-action" href={`/blog/${encodeURIComponent(item.slug)}`} target="_blank" rel="noopener noreferrer"><ExternalLink /> Public</a>}
                          <button type="button" className="admin-row-action" onClick={() => setEditingBlogId(item.id)} disabled={busy}><Pencil /> Edit</button>
                          <button type="button" className="admin-row-action" onClick={() => requestBlogPublication(item)} disabled={busy}>{item.status === 'published' && item.published_at ? 'Unpublish' : 'Publish'}</button>
                          <button type="button" className="admin-row-action is-danger" onClick={() => deleteBlogPost(item)} disabled={busy}><Trash2 /> Delete</button>
                        </div></td>
                      </tr>
                    ))}
                    {filteredBlogPosts.length === 0 && !contentModuleLoading.blog && !contentModuleErrors.blog && <tr><td colSpan="5"><p className="admin-empty-state">{blogQuery || blogStatusFilter !== 'all' || blogCategoryFilter !== 'all' ? 'No articles match these filters.' : 'No blog articles have been added yet.'}</p></td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {blogPublicationCandidate && (
          <div
            className="admin-project-delete-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setBlogPublicationCandidate(null)
            }}
          >
            <section className="admin-project-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="blog-publication-title" aria-describedby="blog-publication-description" aria-busy={busy}>
              <p className="eyebrow">Publication status</p>
              <h2 id="blog-publication-title">
                {blogPublicationCandidate.status === 'published' && blogPublicationCandidate.published_at ? 'Unpublish' : 'Publish'} {skillText(blogPublicationCandidate.title) || 'this article'}?
              </h2>
              <p id="blog-publication-description">
                {blogPublicationCandidate.status === 'published' && blogPublicationCandidate.published_at
                  ? 'The article will remain saved as a draft and will no longer be publicly available.'
                  : 'Publishing will save the published status and set the publication date through the existing backend API.'}
              </p>
              {busy && <p role="status">Updating publication…</p>}
              <div className="admin-project-delete-actions">
                <button type="button" className="button button-secondary" onClick={() => setBlogPublicationCandidate(null)} disabled={busy}>Cancel</button>
                <button type="button" className="button" onClick={confirmBlogPublication} disabled={busy}>
                  {busy ? 'Saving…' : (blogPublicationCandidate.status === 'published' && blogPublicationCandidate.published_at ? 'Unpublish article' : 'Publish article')}
                </button>
              </div>
            </section>
          </div>
        )}

        {tab === 'testimonials' && (
          <div className="admin-record-workspace">
            <form className="admin-editor" key={editingTestimonial?.id || 'new-testimonial'} onSubmit={saveTestimonial}>
              <h2>{editingTestimonial ? 'Edit testimonial' : 'Add testimonial'}</h2>
              <label>Person's name <span aria-hidden="true">*</span>
                <input name="person_name" required maxLength="200" defaultValue={editingTestimonial?.person_name || ''} />
              </label>
              <div className="admin-editor-grid">
                <label>Role or position<input name="person_position" maxLength="200" defaultValue={editingTestimonial?.person_position || ''} /></label>
                <label>Organization<input name="organization" maxLength="200" defaultValue={editingTestimonial?.organization || ''} /></label>
              </div>
              <label>Testimonial <span aria-hidden="true">*</span>
                <textarea name="message" required maxLength="10000" rows="6" defaultValue={skillText(editingTestimonial?.message)} />
              </label>
              {hasAdminPermission(admin, 'media.manage') && (
                <label>Profile image
                  <select name="photo_media_id" defaultValue={editingTestimonial?.photo_media_id || ''}>
                    <option value="">No profile image</option>
                    {media.filter((item) => item.resource_type === 'image' && item.mime_type?.startsWith('image/')).map((item) => (
                      <option key={item.id} value={item.id}>{item.original_name || item.file_name}</option>
                    ))}
                  </select>
                </label>
              )}
              <div className="admin-editor-grid">
                <label>Display order<input name="display_order" type="number" min="0" step="1" defaultValue={editingTestimonial?.display_order ?? 0} /></label>
                <div className="admin-record-checkboxes">
                  <label className="admin-checkbox"><input name="is_approved" type="checkbox" defaultChecked={editingTestimonial?.is_approved || false} /> Approved</label>
                  <label className="admin-checkbox"><input name="is_published" type="checkbox" defaultChecked={editingTestimonial?.is_published || false} /> Published publicly</label>
                </div>
              </div>
              <p className="admin-form-hint">A testimonial is public only when both approved and published. Add only genuine feedback.</p>
              <div className="admin-skill-form-actions">
                <button className="button" type="submit" disabled={busy}>{busy ? 'Saving…' : editingTestimonial ? 'Save changes' : 'Save testimonial'}</button>
                <button className="button button-secondary" type="button" disabled={busy} onClick={(event) => {
                  const form = new FormData(event.currentTarget.form)
                  const photoId = String(form.get('photo_media_id') || editingTestimonial?.photo_media_id || '')
                  const photo = media.find((item) => item.id === photoId)
                  setContentPreview({
                    type: 'testimonial',
                    title: String(form.get('person_name') || ''),
                    description: [String(form.get('person_position') || ''), String(form.get('organization') || '')].filter(Boolean).join(' · '),
                    body: String(form.get('message') || ''),
                    image: photo?.public_url || editingTestimonial?.photo_url || '',
                  })
                }}>Preview</button>
                {editingTestimonial && <button className="button button-secondary" type="button" disabled={busy} onClick={() => setEditingTestimonialId(null)}>Cancel edit</button>}
              </div>
            </form>
            <div className="admin-table-card">
              <div className="admin-skill-table-heading">
                <div><h2>Testimonials</h2><p>Only approved and published testimonials appear on the public portfolio.</p></div>
                <span className="admin-skill-count">{filteredTestimonials.length} of {testimonials.length}</span>
              </div>
              {contentModuleLoading.testimonials && <p className="admin-empty-state" role="status">Loading testimonials…</p>}
              {contentModuleErrors.testimonials && <p className="admin-error" role="alert">{contentModuleErrors.testimonials} <button type="button" className="admin-row-action" onClick={() => reloadContentModule('testimonials')}>Retry</button></p>}
              <div className="admin-record-filters">
                <label><Search aria-hidden="true" /><input type="search" value={testimonialQuery} onChange={(event) => setTestimonialQuery(event.target.value)} placeholder="Search person, role, or testimonial" aria-label="Search testimonials" /></label>
                <label><span>Visibility</span><select value={testimonialStatusFilter} onChange={(event) => setTestimonialStatusFilter(event.target.value)}><option value="all">All testimonials</option><option value="published">Published</option><option value="draft">Private</option></select></label>
              </div>
              <div className="admin-skill-table-wrap">
                <table className="admin-skill-table">
                  <thead><tr><th>Person</th><th>Testimonial</th><th>Approval / publication</th><th>Order</th><th>Actions</th></tr></thead>
                  <tbody>
                    {filteredTestimonials.map((item) => {
                      const isPublic = item.is_approved && item.is_published
                      return (
                        <tr key={item.id}>
                          <td><strong>{item.person_name}</strong><small>{[item.person_position, item.organization].filter(Boolean).join(' · ') || 'No role or organization'}</small></td>
                          <td>{skillText(item.message)}</td>
                          <td><span className={`admin-skill-status${isPublic ? ' is-published' : ''}`}>{isPublic ? 'Published' : item.is_approved ? 'Approved · private' : 'Needs approval'}</span></td>
                          <td>{item.display_order}</td>
                          <td><div className="admin-skill-actions">
                            <button type="button" className="admin-row-action" onClick={() => setContentPreview({ type: 'testimonial', title: item.person_name, description: [item.person_position, item.organization].filter(Boolean).join(' · '), body: skillText(item.message), image: item.photo_url || '' })}><Eye /> Preview</button>
                            <button type="button" className="admin-row-action" onClick={() => setEditingTestimonialId(item.id)} disabled={busy}><Pencil /> Edit</button>
                            <button type="button" className="admin-row-action" onClick={() => toggleTestimonialPublication(item)} disabled={busy}>{isPublic ? 'Unpublish' : item.is_approved ? 'Publish' : 'Approve & publish'}</button>
                            <button type="button" className="admin-row-action is-danger" onClick={() => deleteTestimonial(item)} disabled={busy}><Trash2 /> Delete</button>
                          </div></td>
                        </tr>
                      )
                    })}
                    {filteredTestimonials.length === 0 && !contentModuleLoading.testimonials && !contentModuleErrors.testimonials && <tr><td colSpan="5"><p className="admin-empty-state">{testimonialQuery || testimonialStatusFilter !== 'all' ? 'No testimonials match these filters.' : 'No testimonials have been added. Only add genuine feedback.'}</p></td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'education' && (
          <div className="admin-record-workspace">
            <form className="admin-editor" key={editingEducation?.id || 'new-education'} onSubmit={saveEducation}>
              <h2>{editingEducation ? 'Edit education' : 'Add education'}</h2>
              <label>Institution <span aria-hidden="true">*</span>
                <input name="institution" required maxLength="255" defaultValue={editingEducation?.institution || ''} />
              </label>
              <div className="admin-editor-grid">
                <label>Qualification <span aria-hidden="true">*</span>
                  <input name="qualification" required maxLength="255" defaultValue={skillText(editingEducation?.qualification)} />
                </label>
                <label>Field of study
                  <input name="field_of_study" maxLength="255" defaultValue={skillText(editingEducation?.field_of_study)} />
                </label>
              </div>
              <div className="admin-editor-grid">
                <label>Start date<input name="start_date" type="date" defaultValue={dateInputValue(editingEducation?.start_date)} /></label>
                <label>Completion date<input name="end_date" type="date" defaultValue={dateInputValue(editingEducation?.end_date)} /></label>
              </div>
              <div className="admin-editor-grid">
                <label>Grade or result<input name="grade" maxLength="80" defaultValue={editingEducation?.grade || ''} /></label>
                <label>Display order<input name="display_order" type="number" min="0" step="1" defaultValue={editingEducation?.display_order ?? 0} /></label>
              </div>
              <label>Description<textarea name="description" maxLength="5000" defaultValue={skillText(editingEducation?.description)} /></label>
              {hasAdminPermission(admin, 'media.manage') && (
                <label>Associated certificate document
                  <select name="certificate_media_id" defaultValue={editingEducation?.certificate_media_id || ''}>
                    <option value="">No certificate linked</option>
                    {media.filter((item) => item.resource_type === 'image' || item.resource_type === 'document').map((item) => (
                      <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className="admin-checkbox">
                <input name="is_published" type="checkbox" defaultChecked={editingEducation?.is_published || false} />
                Published on public portfolio
              </label>
              <div className="admin-skill-form-actions">
                <button className="button" type="submit" disabled={busy}>{busy ? 'Saving…' : editingEducation ? 'Save changes' : 'Save education'}</button>
                {editingEducation && <button className="button button-secondary" type="button" disabled={busy} onClick={() => setEditingEducationId(null)}>Cancel edit</button>}
              </div>
            </form>
            <div className="admin-table-card">
              <div className="admin-skill-table-heading">
                <div><h2>Education records</h2><p>Manage qualifications, date ranges, certificate links, and publication.</p></div>
                <span className="admin-skill-count">{filteredEducationRecords.length} of {educationRecords.length}</span>
              </div>
              <div className="admin-record-filters">
                <label><Search aria-hidden="true" /><input type="search" value={educationQuery} onChange={(event) => setEducationQuery(event.target.value)} placeholder="Search institution or qualification" aria-label="Search education records" /></label>
                <label><span>Publication</span><select value={educationStatusFilter} onChange={(event) => setEducationStatusFilter(event.target.value)}><option value="all">All records</option><option value="published">Published</option><option value="draft">Draft</option></select></label>
              </div>
              <div className="admin-skill-table-wrap">
                <table className="admin-skill-table">
                  <thead><tr><th>Qualification</th><th>Institution</th><th>Dates</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {filteredEducationRecords.map((item) => (
                      <tr key={item.id}>
                        <td><strong>{skillText(item.qualification) || 'Untitled qualification'}</strong><small>{skillText(item.field_of_study) || 'No field specified'}</small></td>
                        <td>{item.institution}</td>
                        <td>{dateInputValue(item.start_date) || '—'}{item.start_date && item.end_date ? ' – ' : ''}{dateInputValue(item.end_date) || (item.start_date ? 'Present' : '')}</td>
                        <td><span className={`admin-skill-status${item.is_published ? ' is-published' : ''}`}>{item.is_published ? 'Published' : 'Draft'}</span></td>
                        <td><div className="admin-skill-actions"><button type="button" className="admin-row-action" onClick={() => setEditingEducationId(item.id)} disabled={busy}><Pencil /> Edit</button><button type="button" className="admin-row-action is-danger" onClick={() => deleteEducation(item)} disabled={busy}><Trash2 /> Delete</button></div></td>
                      </tr>
                    ))}
                    {filteredEducationRecords.length === 0 && <tr><td colSpan="5"><p className="admin-empty-state">{educationQuery || educationStatusFilter !== 'all' ? 'No education records match these filters.' : 'No education records have been added yet.'}</p></td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'experience' && (
          <div className="admin-record-workspace">
            <form className="admin-editor" key={editingExperience?.id || 'new-experience'} onSubmit={saveExperience}>
              <h2>{editingExperience ? 'Edit experience' : 'Add experience'}</h2>
              <label>Organization <span aria-hidden="true">*</span>
                <input name="organization" required maxLength="200" defaultValue={editingExperience?.organization || ''} />
              </label>
              <div className="admin-editor-grid">
                <label>Position <span aria-hidden="true">*</span>
                  <input name="position" required maxLength="255" defaultValue={skillText(editingExperience?.position)} />
                </label>
                <label>Employment type
                  <input name="employment_type" maxLength="60" defaultValue={editingExperience?.employment_type || ''} placeholder="Full-time, contract, internship…" />
                </label>
              </div>
              <label>Location<input name="location" maxLength="200" defaultValue={editingExperience?.location || ''} /></label>
              <div className="admin-editor-grid">
                <label>Start date<input name="start_date" type="date" defaultValue={dateInputValue(editingExperience?.start_date)} /></label>
                <label>End date<input name="end_date" type="date" defaultValue={dateInputValue(editingExperience?.end_date)} disabled={editingExperience?.is_current || undefined} /></label>
              </div>
              <label>Description<textarea name="description" maxLength="5000" defaultValue={skillText(editingExperience?.description)} /></label>
              <div className="admin-editor-grid">
                <label>Display order<input name="display_order" type="number" min="0" step="1" defaultValue={editingExperience?.display_order ?? 0} /></label>
                <div className="admin-record-checkboxes">
                  <label className="admin-checkbox"><input name="is_current" type="checkbox" defaultChecked={editingExperience?.is_current || false} onChange={(event) => {
                    const endDateInput = event.currentTarget.form?.elements.namedItem('end_date')
                    if (endDateInput instanceof HTMLInputElement) {
                      endDateInput.disabled = event.target.checked
                      if (event.target.checked) endDateInput.value = ''
                    }
                  }} /> Current position</label>
                  <label className="admin-checkbox"><input name="is_published" type="checkbox" defaultChecked={editingExperience?.is_published || false} /> Published on public portfolio</label>
                </div>
              </div>
              <div className="admin-skill-form-actions">
                <button className="button" type="submit" disabled={busy}>{busy ? 'Saving…' : editingExperience ? 'Save changes' : 'Save experience'}</button>
                {editingExperience && <button className="button button-secondary" type="button" disabled={busy} onClick={() => setEditingExperienceId(null)}>Cancel edit</button>}
              </div>
            </form>
            <div className="admin-table-card">
              <div className="admin-skill-table-heading">
                <div><h2>Experience records</h2><p>Manage positions, date ranges, current status, and publication.</p></div>
                <span className="admin-skill-count">{filteredExperienceRecords.length} of {experienceRecords.length}</span>
              </div>
              <div className="admin-record-filters">
                <label><Search aria-hidden="true" /><input type="search" value={experienceQuery} onChange={(event) => setExperienceQuery(event.target.value)} placeholder="Search organization or position" aria-label="Search experience records" /></label>
                <label><span>Publication</span><select value={experienceStatusFilter} onChange={(event) => setExperienceStatusFilter(event.target.value)}><option value="all">All records</option><option value="published">Published</option><option value="draft">Draft</option></select></label>
              </div>
              <div className="admin-skill-table-wrap">
                <table className="admin-skill-table">
                  <thead><tr><th>Position</th><th>Organization</th><th>Dates</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {filteredExperienceRecords.map((item) => (
                      <tr key={item.id}>
                        <td><strong>{skillText(item.position) || 'Untitled position'}</strong><small>{item.employment_type || 'Employment type not set'}</small></td>
                        <td>{item.organization}</td>
                        <td>{dateInputValue(item.start_date) || '—'}{item.start_date && (item.end_date || item.is_current) ? ' – ' : ''}{item.is_current ? 'Present' : dateInputValue(item.end_date)}</td>
                        <td><span className={`admin-skill-status${item.is_published ? ' is-published' : ''}`}>{item.is_published ? 'Published' : 'Draft'}</span></td>
                        <td><div className="admin-skill-actions"><button type="button" className="admin-row-action" onClick={() => setEditingExperienceId(item.id)} disabled={busy}><Pencil /> Edit</button><button type="button" className="admin-row-action is-danger" onClick={() => deleteExperience(item)} disabled={busy}><Trash2 /> Delete</button></div></td>
                      </tr>
                    ))}
                    {filteredExperienceRecords.length === 0 && <tr><td colSpan="5"><p className="admin-empty-state">{experienceQuery || experienceStatusFilter !== 'all' ? 'No experience records match these filters.' : 'No experience records have been added yet.'}</p></td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <section className="admin-settings-workspace">
            <div className="admin-table-card admin-language-preference">
              <div>
                <h2>{t.admin.settingsLanguage}</h2>
                <p>{t.admin.settingsLanguageDescription}</p>
              </div>
              <LanguageSelector language={language} setLanguage={setLanguage} labels={t.language} />
            </div>
            <div className="admin-table-card">
              <div className="admin-skill-table-heading">
                <div><h2>Public portfolio settings</h2><p>Only allowlisted public settings are shown here. Secrets and server credentials are not exposed.</p></div>
              </div>
              {siteSettings.length ? (
                <div className="admin-settings-list">
                  {siteSettings.map((setting) => (
                    <form className="admin-setting-card" key={setting.setting_key} onSubmit={(event) => saveSiteSetting(event, setting)}>
                      <div><h3>{setting.setting_key}</h3><p>{setting.description || 'Public portfolio setting'}</p></div>
                      <label>JSON value
                        <textarea
                          name="setting_value"
                          rows="5"
                          spellCheck="false"
                          aria-label={`${setting.setting_key} JSON value`}
                          value={siteSettingDrafts[setting.setting_key] ?? JSON.stringify(setting.setting_value, null, 2)}
                          onChange={(event) => setSiteSettingDrafts((drafts) => ({
                            ...drafts,
                            [setting.setting_key]: event.target.value,
                          }))}
                        />
                      </label>
                      <button className="button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save setting'}</button>
                    </form>
                  ))}
                </div>
              ) : <p className="admin-empty-state">No public settings are currently configured.</p>}
            </div>
          </section>
        )}

        {tab === 'skills' && (
          <div className="admin-skills-layout">
            <div className="admin-skills-forms">
              <form className="admin-editor" onSubmit={createSkillCategory}>
                <h2>Add category</h2>
                <label>Name<input name="name" required maxLength="150" /></label>
                <label>Slug<input name="slug" required maxLength="180" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" title="Use lowercase letters, numbers, and hyphens." /></label>
                <label>Description<textarea name="description" maxLength="2000" /></label>
                <button className="button" type="submit" disabled={busy}>Save category</button>
              </form>
              <form className="admin-editor" key={editingSkill?.id || 'new-skill'} onSubmit={saveSkill}>
                <h2>{editingSkill ? 'Edit skill' : 'Add one skill'}</h2>
                <p className="admin-form-hint">Each save creates or updates exactly one skill record.</p>
                <label>Category
                  <select name="category_id" required defaultValue={editingSkill?.category_id || ''}>
                    <option value="">Select category</option>
                    {skillCategories.filter((category) => category.is_active).map((category) => (
                      <option value={category.id} key={category.id}>{skillText(category.name)}</option>
                    ))}
                  </select>
                </label>
                <label>Skill name<input name="name" required maxLength="150" defaultValue={skillText(editingSkill?.name)} /></label>
                <label>Description<textarea name="description" maxLength="2000" defaultValue={skillText(editingSkill?.description)} /></label>
                <label>Display order
                  <input
                    name="display_order"
                    type="number"
                    min="1"
                    max="2147483647"
                    step="1"
                    required
                    value={manualSkillDisplayOrder ?? (editingSkill?.display_order ?? nextSkillDisplayOrder(skills))}
                    onChange={(event) => setManualSkillDisplayOrder(event.target.value)}
                  />
                </label>
                <label className="admin-checkbox"><input name="is_featured" type="checkbox" defaultChecked={editingSkill?.is_featured || false} /> Featured skill</label>
                <label className="admin-checkbox"><input name="is_published" type="checkbox" defaultChecked={editingSkill ? editingSkill.is_published : true} /> Published on public portfolio</label>
                <div className="admin-skill-form-actions">
                  <button className="button" type="submit" disabled={busy || !skillCategories.some((category) => category.is_active)}>
                    {busy ? 'Saving…' : editingSkill ? 'Save changes' : 'Save skill'}
                  </button>
                  {editingSkill && <button className="button button-secondary" type="button" disabled={busy} onClick={() => { setEditingSkillId(null); setManualSkillDisplayOrder(null) }}><X /> Cancel edit</button>}
                </div>
              </form>
            </div>
            <div className="admin-table-card">
              <div className="admin-skill-table-heading">
                <div><h2>Skills management</h2><p>One row per skill record. Update category, order, visibility, or featured status by editing a row.</p></div>
                <span className="admin-skill-count">{filteredSkillRecords.length} of {skills.length}</span>
              </div>
              <div className="admin-skill-filters">
                <label className="admin-skill-search"><Search aria-hidden="true" /><input type="search" value={skillQuery} onChange={(event) => setSkillQuery(event.target.value)} placeholder="Search skill, category, or description" aria-label="Search skills" /></label>
                <label className="admin-skill-category-filter"><span>Category</span><select value={skillCategoryFilter} onChange={(event) => setSkillCategoryFilter(event.target.value)}><option value="">All categories</option>{skillCategories.map((category) => <option value={category.id} key={category.id}>{skillText(category.name)}</option>)}</select></label>
              </div>
              <div className="admin-skill-table-wrap">
                <table className="admin-skill-table">
                  <thead><tr><th>Skill</th><th>Category</th><th>Order</th><th>Featured</th><th>Visibility</th><th>Actions</th></tr></thead>
                  <tbody>
                    {filteredSkillRecords.map((skill) => (
                      <tr key={skill.id}>
                        <td><strong>{skillText(skill.name)}</strong><small>{skillText(skill.description) || 'No description'}</small></td>
                        <td>{skillText(skill.category_name) || 'Uncategorized'}</td>
                        <td>{skill.display_order}</td>
                        <td>{skill.is_featured ? 'Yes' : 'No'}</td>
                        <td><span className={`admin-skill-status${skill.is_published ? ' is-published' : ''}`}>{skill.is_published ? 'Published' : 'Draft'}</span></td>
                        <td><div className="admin-skill-actions"><button type="button" className="admin-row-action" aria-label={`Edit ${skillText(skill.name)}`} onClick={() => editSkill(skill)} disabled={busy}><Pencil /> Edit</button><button type="button" className="admin-row-action is-danger" aria-label={`Delete ${skillText(skill.name)}`} onClick={() => deleteSkill(skill)} disabled={busy}><Trash2 /> Delete</button></div></td>
                      </tr>
                    ))}
                    {filteredSkillRecords.length === 0 && <tr><td colSpan="6"><p className="admin-empty-state">{skillQuery || skillCategoryFilter ? 'No skills match these filters.' : 'No skills have been added yet.'}</p></td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {(tab === 'projects' || tab === 'certifications') && (
          <div className="admin-projects-workspace">
            <div className="admin-projects-content" hidden={tab !== 'projects'}>
            {projectFormVisible && <form ref={projectFormRef} className="admin-editor admin-cv-uploader" onSubmit={saveProject} aria-busy={busy}>
              <h2>{adminCopy.addProject}</h2>
              <div className="admin-editor-grid">
                <label>{adminCopy.projectTitle}<input name="title" required maxLength="255" /></label>
                <label>{adminCopy.uniqueSlug}<input name="slug" required maxLength="300" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" title={adminCopy.slugHelp} placeholder="new-project" /></label>
                <label>{adminCopy.shortDescription}<textarea name="short_description" /></label>
                <label>{adminCopy.fullDescription}<textarea name="full_description" /></label>
                <label>{adminCopy.problemStatement}<textarea name="problem_statement" /></label>
                <label>{adminCopy.challenge}<textarea name="challenge" /></label>
                <label>{adminCopy.solution}<textarea name="solution" /></label>
                <label>{adminCopy.contributions}<textarea name="role_contributions" /></label>
                <label>{adminCopy.mainFeatures}<textarea name="main_features" placeholder={adminCopy.oneFeaturePerLine} /></label>
                <label>{adminCopy.liveUrl}<input name="live_url" type="url" /></label>
                <label>{adminCopy.githubRepository}<input name="source_code_url" type="url" /></label>
                <label>{adminCopy.displayOrder}<input name="display_order" type="number" defaultValue="0" min="0" /></label>
                <label>{adminCopy.seoTitle}<input name="seo_title" /></label>
                <label>{adminCopy.seoDescription}<textarea name="seo_description" /></label>
              </div>
              {projectCategories.length > 0 && (
                <label>{adminCopy.projectCategories}
                  <select name="category_ids" multiple size={Math.min(projectCategories.length, 5)}>
                    {projectCategories.map((category) => (
                      <option value={category.id} key={category.id}>{typeof category.name === 'string' ? category.name : category.name?.en}</option>
                    ))}
                  </select>
                </label>
              )}
              <label>{adminCopy.existingCover}
                <select name="cover_image_id" defaultValue="">
                  <option value="">{adminCopy.noCoverSelected}</option>
                  {media.filter((item) => item.resource_type === 'image').map((item) => (
                    <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>
                  ))}
                </select>
              </label>
              <label>{adminCopy.newCover}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
                const file = event.target.files?.[0] || null
                setProjectCoverFile(file)
                setProjectCoverPreviewFile(file)
              }} /></label>
              {projectCoverPreview && projectCoverFile && (
                <div className="admin-project-cover-frame">
                  <ProjectCoverImage
                    className="admin-project-cover-media"
                    src={projectCoverPreview}
                    title={projectCoverFile.name}
                    category="Selected cover image"
                    alt={`Preview of ${projectCoverFile.name}`}
                  />
                </div>
              )}
              <label>{adminCopy.screenshots}<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => setProjectScreenshotFiles(Array.from(event.target.files || []))} /></label>
              <label className="admin-checkbox"><input name="is_featured" type="checkbox" /> {adminCopy.featuredProject}</label>
              <label className="admin-checkbox"><input name="is_published" type="checkbox" defaultChecked /> {adminCopy.publishProject}</label>
              <button className="button" type="submit" disabled={busy}>{busy ? adminCopy.savingProject : adminCopy.saveProject}</button>
            </form>}

            <div className="admin-table-card" ref={projectListRef} tabIndex={-1}>
              <div className="admin-skill-table-heading">
                <div><h2>{t.admin.tabs.projects}</h2><p>{adminCopy.manageProjects}</p></div>
                {!projectFormVisible && <button className="button" type="button" onClick={() => {
                  setProjectFormVisible(true)
                  setError('')
                  setSuccess('')
                  requestAnimationFrame(() => projectFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
                }}><Plus /> {adminCopy.addProject}</button>}
              </div>
              <div className="admin-record-filters admin-lifecycle-filters">
                <label className="admin-skill-search"><Search /><input value={projectQuery} onChange={(event) => setProjectQuery(event.target.value)} placeholder={adminCopy.searchProjects} aria-label={adminCopy.searchProjects} /></label>
                <label><span>Lifecycle</span>
                  <select value={projectLifecycleFilter} onChange={(event) => setProjectLifecycleFilter(event.target.value)}>
                    <option value="all">All</option>
                    <option value="saved">Saved</option>
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="featured">Featured</option>
                  </select>
                </label>
              </div>
              {editingProjectId && (
                <form className="admin-editor admin-cv-edit admin-project-editor" onSubmit={saveProjectEdit} aria-busy={busy}>
                  <nav className="admin-project-breadcrumbs" aria-label={t.admin.sectionsLabel}>
                    <ol><li>{t.admin.liveAdministration}</li><li>{t.admin.tabs.projects}</li><li aria-current="page">{adminCopy.editProject}</li></ol>
                  </nav>
                  <header className="admin-project-editor-heading">
                    <div><p className="eyebrow">{adminCopy.projectWorkspace}</p><h2>{skillText(editingProject?.title) || adminCopy.editProject}</h2><p>{adminCopy.updateProject}</p></div>
                    <button className="button button-secondary" type="button" disabled={busy} onClick={() => {
                      setEditingProjectId(null)
                      setEditingProjectOriginal(null)
                      setProjectEditCoverFile(null)
                      setProjectEditCoverPreviewFile(null)
                      setError('')
                    }}>{adminCopy.closeEditor}</button>
                  </header>

                  <div className="admin-project-sections">
                    <fieldset className="admin-project-section">
                      <legend>{adminCopy.basicInformation}</legend>
                      <div className="admin-project-fields">
                        <label>{adminCopy.projectTitle}<input value={projectDraft.title || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, title: event.target.value }))} required maxLength="255" /></label>
                        <label>{adminCopy.uniqueSlug}<input value={projectDraft.slug || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, slug: event.target.value }))} required maxLength="300" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" title={adminCopy.slugHelp} /></label>
                        <label className="is-wide">{adminCopy.shortDescription}<textarea value={projectDraft.short_description || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, short_description: event.target.value }))} maxLength="1000" /></label>
                      </div>
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>{adminCopy.projectDescriptionSection}</legend>
                      <div className="admin-project-fields"><label className="is-wide">{adminCopy.fullDescription}<textarea value={projectDraft.full_description || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, full_description: event.target.value }))} /></label></div>
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>{adminCopy.problemSolutionSection}</legend>
                      <div className="admin-project-fields">
                        <label>{adminCopy.problemStatement}<textarea value={projectDraft.problem_statement || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, problem_statement: event.target.value }))} /></label>
                        <label>{adminCopy.challenge}<textarea value={projectDraft.challenge || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, challenge: event.target.value }))} /></label>
                        <label className="is-wide">{adminCopy.solution}<textarea value={projectDraft.solution || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, solution: event.target.value }))} /></label>
                      </div>
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>{adminCopy.roleSection}</legend>
                      <div className="admin-project-fields"><label className="is-wide">{adminCopy.contributions}<textarea value={projectDraft.role_contributions || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, role_contributions: event.target.value }))} /></label></div>
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>{adminCopy.featuresSection}</legend>
                      <div className="admin-project-fields"><label className="is-wide">{adminCopy.mainFeatures} · {adminCopy.oneFeaturePerLine}<textarea value={projectDraft.main_features || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, main_features: event.target.value }))} /></label></div>
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>{adminCopy.categoriesTechnologies}</legend>
                      <div className="admin-project-fields">
                        {projectCategories.length > 0 ? (
                          <label>{adminCopy.projectCategories}
                            <select
                              multiple
                              size={Math.min(projectCategories.length, 5)}
                              value={projectDraft.category_ids || []}
                              onChange={(event) => setProjectDraft((draft) => ({
                                ...draft,
                                category_ids: Array.from(event.target.selectedOptions, (option) => option.value),
                              }))}
                            >
                              {projectCategories.map((category) => (
                                <option value={category.id} key={category.id}>{skillText(category.name)}</option>
                              ))}
                            </select>
                          </label>
                        ) : <p className="admin-project-empty-note">{adminCopy.noProjectCategories}</p>}
                        <label>{adminCopy.technologies}<input value={projectDraft.technologies || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, technologies: event.target.value }))} placeholder="React, Node.js, PostgreSQL" /></label>
                      </div>
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>{adminCopy.linksSeo}</legend>
                      <div className="admin-project-fields">
                        <label>{adminCopy.liveUrl}<input type="url" value={projectDraft.live_url || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, live_url: event.target.value }))} /></label>
                        <label>{adminCopy.githubRepository}<input type="url" value={projectDraft.source_code_url || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, source_code_url: event.target.value }))} /></label>
                        <label>{adminCopy.seoTitle}<input value={projectDraft.seo_title || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, seo_title: event.target.value }))} maxLength="255" /></label>
                        <label>{adminCopy.seoDescription}<textarea value={projectDraft.seo_description || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, seo_description: event.target.value }))} maxLength="500" /></label>
                      </div>
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>{adminCopy.coverMedia}</legend>
                      <p className="admin-project-section-help">{adminCopy.chooseMedia}</p>
                      {!projectDraft.remove_cover_image && (projectEditCoverPreview || editingProject?.cover_url) && (
                        <div className="admin-project-cover-frame">
                          <ProjectCoverImage
                            className="admin-project-cover-media"
                            src={projectEditCoverPreview
                              || media.find((item) => item.id === projectDraft.cover_image_id)?.public_url
                              || editingProject.cover_url}
                            alt={`${skillText(editingProject?.title) || 'Project'} cover preview`}
                            title={skillText(projectDraft.title) || skillText(editingProject?.title)}
                            category={skillText(projectCategories.find((category) => (projectDraft.category_ids || []).includes(category.id))?.name)}
                            technologies={String(projectDraft.technologies || '').split(',').map((item) => item.trim()).filter(Boolean)}
                            fit={projectEditCropPosition === 'none' ? 'contain' : 'cover'}
                            style={{
                              objectPosition: ({
                                center: 'center center',
                                north: 'center top',
                                south: 'center bottom',
                                west: 'left center',
                                east: 'right center',
                              })[projectEditCropPosition] || 'center center',
                            }}
                          />
                        </div>
                      )}
                      <div className="admin-project-fields">
                        <label>{adminCopy.existingCover}
                          <select
                            value={projectDraft.cover_image_id || ''}
                                    onChange={(event) => {
                                      setProjectEditCoverFile(null)
                                      setProjectEditCoverPreviewFile(null)
                                      setProjectDraft((draft) => ({
                                        ...draft,
                                        cover_image_id: event.target.value || null,
                                        remove_cover_image: !event.target.value,
                                      }))
                                    }}
                          >
                            <option value="">{adminCopy.noCoverSelected}</option>
                            {media.filter((item) => item.resource_type === 'image').map((item) => (
                              <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>
                            ))}
                          </select>
                        </label>
                        <label>{adminCopy.replaceCover}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
                          const file = event.target.files?.[0] || null
                          setProjectEditCoverFile(file)
                          setProjectEditCoverPreviewFile(file)
                          if (file) setProjectDraft((draft) => ({ ...draft, remove_cover_image: false }))
                          event.target.value = ''
                        }} /></label>
                        {projectDraft.remove_cover_image && <p className="admin-project-section-help">{adminCopy.removeCover}</p>}
                        <label>{adminCopy.cropPosition}
                          <select value={projectEditCropPosition} onChange={(event) => setProjectEditCropPosition(event.target.value)} disabled={!projectEditCoverFile}>
                            <option value="none">{adminCopy.originalFraming}</option>
                            <option value="center">{adminCopy.cropCenter}</option>
                            <option value="north">{adminCopy.cropTop}</option>
                            <option value="south">{adminCopy.cropBottom}</option>
                            <option value="west">{adminCopy.cropLeft}</option>
                            <option value="east">{adminCopy.cropRight}</option>
                          </select>
                        </label>
                      </div>
                      {projectEditCoverFile && <p className="admin-project-section-help">{projectEditCoverFile.name} · {formatFileSize(projectEditCoverFile.size)} · Previewed locally; saved after project update.</p>}
                      {projectEditCoverUploadProgress !== null && <progress max="100" value={projectEditCoverUploadProgress} aria-label={adminCopy.uploadCoverProgress}>{projectEditCoverUploadProgress}%</progress>}
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>{adminCopy.publishingSettings}</legend>
                      <div className="admin-project-publish-settings">
                        <label>{adminCopy.displayOrder}<input type="number" min="0" step="1" value={projectDraft.display_order ?? 0} onChange={(event) => setProjectDraft((draft) => ({ ...draft, display_order: event.target.value }))} /></label>
                        <label className="admin-checkbox"><input type="checkbox" checked={projectDraft.is_featured} onChange={(event) => setProjectDraft((draft) => ({ ...draft, is_featured: event.target.checked }))} /> {adminCopy.featuredProject}</label>
                        <label className="admin-checkbox"><input type="checkbox" checked={projectDraft.is_published} onChange={(event) => setProjectDraft((draft) => ({ ...draft, is_published: event.target.checked }))} /> {adminCopy.publishedOnPortfolio}</label>
                      </div>
                    </fieldset>
                  </div>

                  <footer className="admin-project-savebar">
                    <p>{adminCopy.updateExisting}</p>
                    <div className="admin-skill-form-actions">
                      <button className="button" type="submit" disabled={busy}>{busy ? adminCopy.savingProject : adminCopy.saveChanges}</button>
                      <button className="button button-secondary" type="button" disabled={busy} onClick={() => {
                        setEditingProjectId(null)
                        setEditingProjectOriginal(null)
                        setProjectEditCoverFile(null)
                        setProjectEditCoverPreviewFile(null)
                        requestAnimationFrame(() => projectListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
                      }}>{adminCopy.cancel}</button>
                    </div>
                  </footer>
                </form>
              )}
              {filteredProjects
                .map((project) => (
                  <article className="admin-project-entry" key={project.id}>
                    <div className="admin-cv-row">
                      <div className="admin-cv-details">
                        <strong>{project.title?.en || project.title}</strong>
                        <div className="admin-lifecycle-badges">
                          <span className="admin-lifecycle-badge is-saved">Saved</span>
                          <span className={`admin-lifecycle-badge ${project.is_published ? 'is-published' : 'is-draft'}`}>
                            {project.is_published ? 'Published' : 'Draft'}
                          </span>
                          {project.is_featured && <span className="admin-lifecycle-badge is-featured">Featured</span>}
                        </div>
                        <span>{project.status}</span>
                        {(project.media || []).length > 0 && <small>{project.media.length} screenshot{project.media.length === 1 ? '' : 's'}</small>}
                      </div>
                      <div className="admin-cv-actions">
                        <button type="button" className="icon-button" aria-label={`Edit ${project.title?.en || project.title}`} onClick={() => startProjectEdit(project)}><Pencil /></button>
                        <button type="button" className="icon-button" aria-label={`${project.is_published ? 'Unpublish' : 'Publish'} ${project.title?.en || project.title}`} onClick={() => requestProjectPublication(project)} disabled={busy}>{project.is_published ? <EyeOff /> : <Eye />}</button>
                        <button type="button" className="icon-button" aria-label={`Delete ${project.title?.en || project.title}`} onClick={(event) => requestProjectDeletion(project, event)} disabled={busy || projectDeleteBusy}><Trash2 /></button>
                      </div>
                    </div>
                    {editingProjectId === project.id && (
                      <div className="admin-gallery-manager admin-project-gallery-panel">
                        <header className="admin-project-gallery-heading">
                          <div><p className="eyebrow">Project media</p><h3>Screenshot gallery</h3><p>Images here are linked only to <strong>{skillText(project.title)}</strong>. Drag a card or use the order buttons to rearrange screenshots.</p></div>
                          <span className="admin-skill-count">{(project.media || []).length} screenshots</span>
                        </header>
                        <label
                          className={`admin-cv-dropzone admin-project-gallery-dropzone ${galleryDragActive ? 'is-active' : ''}`}
                          onDragEnter={(event) => { event.preventDefault(); setGalleryDragActive(true) }}
                          onDragOver={(event) => event.preventDefault()}
                          onDragLeave={() => setGalleryDragActive(false)}
                          onDrop={(event) => {
                            event.preventDefault()
                            setGalleryDragActive(false)
                            addGalleryFiles(project.id, event.dataTransfer.files)
                          }}
                        >
                          <Upload />
                          <strong>Drop multiple screenshots here or browse</strong>
                          <span>JPG, JPEG, PNG or WebP · maximum 10 MB per image</span>
                          <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => {
                            addGalleryFiles(project.id, event.target.files)
                            event.target.value = ''
                          }} />
                        </label>
                        <div className="admin-project-fields">
                          <label>Or select an existing Media Library image
                            <select
                              value={existingGalleryMediaId}
                              onChange={(event) => setExistingGalleryMediaId(event.target.value)}
                            >
                              <option value="">Choose an image</option>
                              {media.filter((item) => item.resource_type === 'image').map((item) => (
                                <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>
                              ))}
                            </select>
                          </label>
                          <button
                            type="button"
                            className="button button-secondary"
                            onClick={() => addExistingProjectScreenshot(project.id)}
                            disabled={busy || !existingGalleryMediaId}
                          >
                            Link selected image to this gallery
                          </button>
                        </div>
                        {galleryFiles.length > 0 && galleryTargetProjectId !== project.id && (
                          <p className="admin-error" role="alert">The queued screenshots are reserved for another project. Upload them there or clear that queue first.</p>
                        )}
                        {galleryFiles.length > 0 && galleryTargetProjectId === project.id && (
                          <div className="admin-gallery-queue">
                            <div className="admin-project-gallery-subheading">
                              <div><h4>Upload preview</h4><p>Review and remove items before sending them to Cloudinary.</p></div>
                              <button className="button button-secondary" type="button" disabled={busy} onClick={() => {
                                setGalleryFiles([])
                                syncGalleryPreviews([])
                                setGalleryTargetProjectId(null)
                              }}>Clear queue</button>
                            </div>
                            <div className="admin-gallery-previews">
                            {galleryFiles.map((file) => (
                              <article key={galleryFileKey(file)} className="admin-gallery-preview">
                                {galleryPreviews.find((preview) => preview.key === galleryFileKey(file)) && (
                                  <img src={galleryPreviews.find((preview) => preview.key === galleryFileKey(file)).url} alt={`Preview of ${file.name}`} />
                                )}
                                <div className="admin-gallery-preview-details">
                                  <strong title={file.name}>{file.name}</strong>
                                  <small>{formatFileSize(file.size)}</small>
                                  {galleryUploadProgress[galleryFileKey(file)] !== undefined && (
                                    <progress max="100" value={galleryUploadProgress[galleryFileKey(file)]} aria-label={`Uploading ${file.name}`}>
                                      {galleryUploadProgress[galleryFileKey(file)]}%
                                    </progress>
                                  )}
                                  <button type="button" disabled={busy} onClick={() => {
                                    const remaining = galleryFiles.filter((item) => galleryFileKey(item) !== galleryFileKey(file))
                                    setGalleryFiles(remaining)
                                    syncGalleryPreviews(remaining)
                                    if (!remaining.length) setGalleryTargetProjectId(null)
                                  }}>Remove</button>
                                </div>
                              </article>
                            ))}
                            </div>
                            <button type="button" className="button" onClick={() => uploadProjectGallery(project.id)} disabled={busy}>
                              {busy ? 'Uploading screenshots…' : `Upload ${galleryFiles.length} screenshot${galleryFiles.length === 1 ? '' : 's'}`}
                            </button>
                          </div>
                        )}

                        <div className="admin-project-gallery-filters">
                          <label className="admin-skill-search"><Search aria-hidden="true" /><input type="search" value={galleryQuery} onChange={(event) => setGalleryQuery(event.target.value)} placeholder="Search screenshot title or type" /></label>
                          <label><span>Status</span><select value={galleryStatusFilter} onChange={(event) => setGalleryStatusFilter(event.target.value)}><option value="all">All screenshots</option><option value="published">Published</option><option value="draft">Draft</option></select></label>
                        </div>

                        {editingScreenshotId && (
                          <div className="admin-editor admin-cv-edit admin-screenshot-editor" aria-busy={busy}>
                            <div className="admin-project-gallery-subheading"><div><h4>Edit screenshot details</h4><p>Update metadata, visibility and order for this image.</p></div></div>
                            <div className="admin-project-fields">
                              <label>Title<input value={screenshotDraft.title || ''} onChange={(event) => setScreenshotDraft((draft) => ({ ...draft, title: event.target.value }))} /></label>
                              <label>Type<select value={screenshotDraft.screenshot_type || 'Other'} onChange={(event) => setScreenshotDraft((draft) => ({ ...draft, screenshot_type: event.target.value }))}><option>Dashboard</option><option>Inventory</option><option>Sales</option><option>Reports</option><option>Settings</option><option>Login</option><option>Other</option></select></label>
                              <label>Caption<input value={screenshotDraft.caption || ''} onChange={(event) => setScreenshotDraft((draft) => ({ ...draft, caption: event.target.value }))} /></label>
                              <label>Display order<input type="number" min="0" value={screenshotDraft.display_order ?? 0} onChange={(event) => setScreenshotDraft((draft) => ({ ...draft, display_order: event.target.value }))} /></label>
                              <label className="is-wide">Description<textarea value={screenshotDraft.description || ''} onChange={(event) => setScreenshotDraft((draft) => ({ ...draft, description: event.target.value }))} /></label>
                              <label className="is-wide">Replace image<input ref={screenshotReplaceInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
                                const file = event.target.files?.[0] || null
                                setScreenshotReplaceFile(file)
                                setScreenshotReplacePreviewFile(file)
                                event.target.value = ''
                              }} /></label>
                              {screenshotReplacePreview && <div className="admin-screenshot-replacement-preview"><img src={screenshotReplacePreview} alt="Replacement screenshot preview" /><span>The current gallery image remains until replacement succeeds.</span></div>}
                              <label className="admin-checkbox"><input type="checkbox" checked={screenshotDraft.is_featured} onChange={(event) => setScreenshotDraft((draft) => ({ ...draft, is_featured: event.target.checked }))} /> Featured screenshot</label>
                              <label className="admin-checkbox"><input type="checkbox" checked={screenshotDraft.is_published} onChange={(event) => setScreenshotDraft((draft) => ({ ...draft, is_published: event.target.checked }))} /> Published</label>
                            </div>
                            <div className="admin-skill-form-actions">
                              <button type="button" className="button" onClick={() => saveScreenshotEdit(project.id)} disabled={busy}>{busy ? 'Saving screenshot…' : 'Save screenshot'}</button>
                              <button type="button" className="button button-secondary" onClick={() => {
                                setEditingScreenshotId(null)
                                setScreenshotReplaceFile(null)
                                setScreenshotReplacePreviewFile(null)
                              }} disabled={busy}>Cancel</button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    <div className="admin-project-screenshot-grid">
                      {[...(project.media || [])]
                        .filter((media) => projectScreenshotMatchesFilters(media, galleryQuery, galleryStatusFilter))
                        .sort((left, right) => (left.display_order ?? 0) - (right.display_order ?? 0))
                        .map((media) => (
                          <article
                            className="admin-project-screenshot-card"
                            key={media.id}
                            draggable={!busy}
                            onDragStart={() => setDraggedScreenshotId(media.id)}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={() => dropProjectScreenshot(project, media.id)}
                            onDragEnd={() => setDraggedScreenshotId(null)}
                          >
                            <button type="button" className="admin-project-screenshot-preview" onClick={() => previewProjectScreenshot(media, project)} aria-label={`Preview ${skillText(media.title) || 'screenshot'}`}>
                              {media.public_url && <img src={media.public_url} alt={skillText(media.title) || skillText(media.caption) || 'Project screenshot'} loading="lazy" />}
                              <span>Preview</span>
                            </button>
                            <div className="admin-project-screenshot-card-body">
                              <div className="admin-project-screenshot-title">
                                <div><h4>{skillText(media.title) || 'Untitled screenshot'}</h4><p>{skillText(media.caption) || 'No caption'}</p></div>
                                <span className={`admin-project-screenshot-status${media.is_published === false ? '' : ' is-published'}`}>{media.is_published === false ? 'Draft' : 'Published'}</span>
                              </div>
                              <div className="admin-project-screenshot-meta">
                                <span>{media.screenshot_type || 'Other'}</span><span>Order {media.display_order ?? 0}</span>
                                {media.is_featured && <span>Featured</span>}
                              </div>
                              <div className="admin-project-screenshot-actions">
                                <button type="button" onClick={() => startScreenshotEdit(media)} disabled={busy}>Edit details</button>
                                <button type="button" onClick={() => replaceScreenshotImage(media)} disabled={busy}>Replace image</button>
                                <button type="button" onClick={() => toggleScreenshotPublication(project.id, media)} disabled={busy}>{media.is_published === false ? 'Publish' : 'Unpublish'}</button>
                                <button type="button" onClick={() => toggleScreenshotFeatured(project.id, media)} disabled={busy}>{media.is_featured ? 'Unfeature' : 'Feature'}</button>
                                <button type="button" onClick={() => moveProjectScreenshot(project, media, -1)} disabled={busy || isScreenshotAtOrderBoundary(project.media, media.id, -1)} aria-label={`Move ${skillText(media.title) || 'screenshot'} earlier`}>Move up</button>
                                <button type="button" onClick={() => moveProjectScreenshot(project, media, 1)} disabled={busy || isScreenshotAtOrderBoundary(project.media, media.id, 1)} aria-label={`Move ${skillText(media.title) || 'screenshot'} later`}>Move down</button>
                                <button type="button" className="is-danger" onClick={() => removeProjectScreenshot(project.id, media)} disabled={busy}>Delete</button>
                              </div>
                            </div>
                          </article>
                        ))}
                      {!project.media?.length && <p className="admin-empty-state">No screenshots attached yet. Add genuine project images using the upload area above.</p>}
                      {project.media?.length > 0 && !project.media.some((media) => projectScreenshotMatchesFilters(media, galleryQuery, galleryStatusFilter))
                        && <p className="admin-empty-state">No screenshots match the current search and status filter.</p>}
                    </div>
                  </article>
                ))}
              {projectPublicationCandidate && (
                <div
                  className="admin-project-delete-backdrop"
                  onMouseDown={(event) => {
                    if (event.target === event.currentTarget) setProjectPublicationCandidate(null)
                  }}
                >
                  <section className="admin-project-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="project-publication-title" aria-describedby="project-publication-description" aria-busy={busy}>
                    <p className="eyebrow">Publication status</p>
                    <h2 id="project-publication-title">
                      {projectPublicationCandidate.is_published ? 'Unpublish' : 'Publish'} {skillText(projectPublicationCandidate.title) || 'this project'}?
                    </h2>
                    <p id="project-publication-description">
                      {projectPublicationCandidate.is_published
                        ? 'The project will remain saved but will no longer be publicly available.'
                        : 'The project is already saved. Publishing will make it publicly available through the portfolio API.'}
                    </p>
                    {busy && <p role="status">{projectPublicationCandidate.is_published ? 'Unpublishing…' : 'Publishing…'}</p>}
                    <div className="admin-project-delete-actions">
                      <button type="button" className="button button-secondary" onClick={() => setProjectPublicationCandidate(null)} disabled={busy}>Cancel</button>
                      <button type="button" className="button" onClick={confirmProjectPublication} disabled={busy}>
                        {busy ? 'Saving…' : (projectPublicationCandidate.is_published ? 'Unpublish project' : 'Publish project')}
                      </button>
                    </div>
                  </section>
                </div>
              )}
              {projectDeleteCandidate && (
                <div
                  className="admin-project-delete-backdrop"
                  onMouseDown={(event) => {
                    if (event.target === event.currentTarget) closeProjectDeleteDialog()
                  }}
                >
                  <section
                    ref={projectDeleteDialogRef}
                    className="admin-project-delete-dialog"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="admin-project-delete-title"
                    aria-describedby="admin-project-delete-description"
                    aria-busy={projectDeleteBusy}
                  >
                    <p className="eyebrow">Delete project</p>
                    <h2 id="admin-project-delete-title">Remove {skillText(projectDeleteCandidate.title) || 'this project'}?</h2>
                    <p id="admin-project-delete-description">
                      This removes the project from the portfolio. Linked media is deleted only when it is an owned asset with no other references; shared or unverified assets are kept.
                    </p>
                    {projectDeleteBusy && <p role="status">Deleting project…</p>}
                    <div className="admin-project-delete-actions">
                      <button
                        ref={projectDeleteCancelRef}
                        type="button"
                        className="button button-secondary"
                        onClick={closeProjectDeleteDialog}
                        disabled={projectDeleteBusy}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="button admin-project-delete-confirm"
                        onClick={deleteProject}
                        disabled={projectDeleteBusy}
                      >
                        {projectDeleteBusy ? 'Deleting…' : 'Delete project'}
                      </button>
                    </div>
                  </section>
                </div>
              )}
            </div>
            </div>

            {tab === 'certifications' && (
                      <section className="admin-certifications">
                        <div className="admin-certification-stats" aria-label="Certification summary">
                          <article><span>Total certifications</span><strong>{certificationSummary.total}</strong></article>
                          <article><span>Published</span><strong>{certificationSummary.published}</strong></article>
                          <article><span>Draft / unpublished</span><strong>{certificationSummary.drafts}</strong></article>
                          <article><span>Missing / broken documents</span><strong>{certificationSummary.missingDocuments}</strong></article>
                          <article><span>Expired</span><strong>{certificationSummary.expired}</strong></article>
                          <article><span>Expiring in 30 days</span><strong>{certificationSummary.expiringSoon}</strong></article>
                        </div>

                        <div className="admin-cv-layout">
                          {!editingCertificationId && (
                          <form className="admin-editor admin-cv-uploader" onSubmit={saveCertification}>
                            <h2>Add certification</h2>
                            <p className="admin-form-hint">Save as a draft while details or the certificate document are still being prepared.</p>
                            <div className="admin-editor-grid">
                              <label>Certificate title<input name="name" required maxLength={255} /></label>
                              <label>Unique slug<input name="slug" placeholder="full-stack-development" /></label>
                              <label>Issuing organization<input name="issuing_organization" required maxLength={200} /></label>
                              <label>Category
                                <select name="category" defaultValue="General">
                                  {[...new Set(['General', 'Professional', 'Technical', 'Security', 'Cloud', 'Design', 'Data', 'Other', ...certificationCategories])].map((category) => <option key={category}>{category}</option>)}
                                </select>
                              </label>
                              <label>Recipient name<input name="recipient_name" maxLength={255} /></label>
                              <label>Credential ID<input name="credential_id" maxLength={150} /></label>
                              <label>Verification URL<input name="credential_url" type="url" maxLength={2048} placeholder="https://" /></label>
                              <label>Issue date<input name="issue_date" type="date" required /></label>
                              <label>Expiration date<input name="expiry_date" type="date" /></label>
                              <label>Description<textarea name="description" /></label>
                              <label>Learning outcomes<textarea name="learning_outcomes" placeholder="One outcome per line" /></label>
                              <label>Skills gained<textarea name="skills_gained" placeholder="One skill per line" /></label>
                              <label>Display order<input name="display_order" type="number" min="0" step="1" defaultValue="0" /></label>
                            </div>
                            <label>Certificate image (JPG or PNG)
                              <input type="file" accept="image/jpeg,.jpg,.jpeg,image/png,.png" onChange={(event) => {
                                const file = event.target.files?.[0] || null
                                event.target.value = ''
                                selectCertificationUpload(file, 'image')
                              }} />
                            </label>
                            <label>Image alternative text<input name="image_alt_text" maxLength={255} placeholder="Describe the certificate image" /></label>
                            {certificateImageFile && <p className="admin-form-hint">Selected: {certificateImageFile.name} · {certificateImageFile.type || 'Unknown type'} · {formatFileSize(certificateImageFile.size)}</p>}
                            <label>Or choose an existing certificate image
                              <select name="image_media_id" value={certificateImageMediaId} onChange={(event) => {
                                setCertificateImageMediaId(event.target.value)
                                setCertificateImageFile(null)
                                setCertificateImagePreview(null)
                                setPendingCertificationUploads((pending) => ({ ...pending, image: null }))
                              }}>
                                <option value="">No image selected</option>
                                {media.filter(mediaHasVerifiedCertificateImage).map((item) => <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>)}
                              </select>
                            </label>
                            {(certificateImagePreviewUrl || media.find((item) => item.id === certificateImageMediaId)?.public_url) && (
                              <div className="admin-certification-preview">
                                <CertificateImage src={certificateImagePreviewUrl || media.find((item) => item.id === certificateImageMediaId)?.public_url} alt="Certificate image preview" />
                              </div>
                            )}
                            <label>Certificate PDF
                              <input type="file" accept="application/pdf,.pdf" onChange={(event) => {
                                const file = event.target.files?.[0] || null
                                event.target.value = ''
                                selectCertificationUpload(file, 'pdf')
                              }} />
                            </label>
                            {certificatePdfFile && <p className="admin-form-hint">Selected: {certificatePdfFile.name} · {certificatePdfFile.type || 'Unknown type'} · {formatFileSize(certificatePdfFile.size)}</p>}
                            <label>Or choose an existing certificate PDF
                              <select name="pdf_media_id" value={certificatePdfMediaId} onChange={(event) => {
                                setCertificatePdfMediaId(event.target.value)
                                setCertificatePdfFile(null)
                                setCertificatePdfPreview(null)
                                setPendingCertificationUploads((pending) => ({ ...pending, pdf: null }))
                              }}>
                                <option value="">No PDF selected</option>
                                {media.filter(mediaHasVerifiedPdfDelivery).map((item) => <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>)}
                              </select>
                            </label>
                            {(certificatePdfPreviewUrl || certificatePdfMediaId) && (
                              <div className="admin-certification-preview">
                                <iframe title="Certificate PDF preview" src={certificatePdfPreviewUrl || adminApi.certificationPdfPreviewUrl(certificatePdfMediaId)} />
                              </div>
                            )}
                            {certUploadProgress && <div className="admin-cert-upload-progress" role="status"><span>Uploading {certUploadProgress.type} · {certUploadProgress.percent}%</span><progress max="100" value={certUploadProgress.percent} /></div>}
                            <label className="admin-checkbox"><input name="is_featured" type="checkbox" /> Featured certificate</label>
                            <label className="admin-checkbox"><input name="is_published" type="checkbox" /> Publish certificate</label>
                            <p className="admin-form-hint">Publishing requires a valid, deliverable certificate image or PDF.</p>
                            <button className="button" type="submit" disabled={busy}>{busy ? 'Adding certification…' : 'Add certification'}</button>
                          </form>
                          )}

                          <div className="admin-table-card">
                            <div className="admin-skill-table-heading">
                              <div><h2>Certifications</h2><p>Search by title or issuer, then filter and sort the current records.</p></div>
                              <span className="admin-skill-count">{certifications.length} certificates</span>
                            </div>
                            <div className="admin-certification-searchbar">
                              <label className="admin-skill-search"><Search aria-hidden="true" /><input value={certQuery} onChange={(event) => setCertQuery(event.target.value)} placeholder="Search title or organization" aria-label="Search certifications by title or issuing organization" /></label>
                              <button
                                type="button"
                                className="button button-secondary admin-certification-reset"
                                disabled={!certQuery && certStatusFilter === 'all' && certCategoryFilter === 'all' && certIssueYearFilter === 'all' && certExpirationFilter === 'all' && certSort === 'newest'}
                                onClick={() => {
                                  setCertQuery('')
                                  setCertStatusFilter('all')
                                  setCertCategoryFilter('all')
                                  setCertIssueYearFilter('all')
                                  setCertExpirationFilter('all')
                                  setCertSort('newest')
                                }}
                              >
                                <RotateCcw aria-hidden="true" />
                                Reset filters
                              </button>
                            </div>
                            <div className="admin-certification-filters">
                              <label>Publication status
                                <select value={certStatusFilter} onChange={(event) => setCertStatusFilter(event.target.value)}>
                                  <option value="all">All statuses</option>
                                  <option value="published">Published</option>
                                  <option value="draft">Draft / unpublished</option>
                                </select>
                              </label>
                              <label>Category
                                <select value={certCategoryFilter} onChange={(event) => setCertCategoryFilter(event.target.value)}>
                                  <option value="all">All categories</option>
                                  {certificationCategories.map((category) => <option key={category}>{category}</option>)}
                                </select>
                              </label>
                              <label>Issue year
                                <select value={certIssueYearFilter} onChange={(event) => setCertIssueYearFilter(event.target.value)}>
                                  <option value="all">All years</option>
                                  {certificationIssueYears.map((year) => <option key={year}>{year}</option>)}
                                </select>
                              </label>
                              <label>Expiration
                                <select value={certExpirationFilter} onChange={(event) => setCertExpirationFilter(event.target.value)}>
                                  <option value="all">All expiration states</option>
                                  <option value="valid">Valid</option>
                                  <option value="expiring-soon">Expiring in 30 days</option>
                                  <option value="expired">Expired</option>
                                  <option value="no-expiration">No expiration</option>
                                  <option value="unknown">Unknown date</option>
                                </select>
                              </label>
                              <label>Sort
                                <select value={certSort} onChange={(event) => setCertSort(event.target.value)}>
                                  <option value="newest">Newest</option>
                                  <option value="oldest">Oldest</option>
                                  <option value="title">Title A–Z</option>
                                </select>
                              </label>
                            </div>
                            {editingCertificationId && (
                              <form className="admin-editor admin-cv-edit" onSubmit={saveCertificationEdit}>
                                <h3>Edit certification</h3>
                                <div className="admin-editor-grid">
                                  <label>Certificate title<input required maxLength={255} value={certificationDraft.name || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, name: event.target.value }))} /></label>
                                  <label>Unique slug<input value={certificationDraft.slug || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, slug: event.target.value }))} /></label>
                                  <label>Issuing organization<input required maxLength={200} value={certificationDraft.issuing_organization || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, issuing_organization: event.target.value }))} /></label>
                                  <label>Category
                                    <select value={certificationDraft.category || 'General'} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, category: event.target.value }))}>
                                      {[...new Set(['General', 'Professional', 'Technical', 'Security', 'Cloud', 'Design', 'Data', 'Other', ...certificationCategories])].map((category) => <option key={category}>{category}</option>)}
                                    </select>
                                  </label>
                                  <label>Recipient name<input maxLength={255} value={certificationDraft.recipient_name || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, recipient_name: event.target.value }))} /></label>
                                  <label>Credential ID<input maxLength={150} value={certificationDraft.credential_id || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, credential_id: event.target.value }))} /></label>
                                  <label>Verification URL<input type="url" maxLength={2048} value={certificationDraft.credential_url || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, credential_url: event.target.value }))} /></label>
                                  <label>Issue date<input type="date" required value={certificationDraft.issue_date || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, issue_date: event.target.value }))} /></label>
                                  <label>Expiration date<input type="date" min={certificationDraft.issue_date || undefined} value={certificationDraft.expiry_date || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, expiry_date: event.target.value }))} /></label>
                                  <label>Description<textarea value={certificationDraft.description || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, description: event.target.value }))} /></label>
                                  <label>Learning outcomes<textarea value={certificationDraft.learning_outcomes || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, learning_outcomes: event.target.value }))} /></label>
                                  <label>Skills gained<textarea value={certificationDraft.skills_gained || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, skills_gained: event.target.value }))} /></label>
                                  <label>Display order<input type="number" min="0" step="1" value={certificationDraft.display_order ?? 0} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, display_order: event.target.value }))} /></label>
                                </div>
                                <label>Choose certificate image from Media Library
                                  <select value={certificationDraft.clear_certificate_image ? '' : certificationDraft.image_media_id || ''} onChange={(event) => {
                                    setCertificateImageFile(null)
                                    setCertificateImagePreview(null)
                                    setPendingCertificationUploads((pending) => ({ ...pending, image: null }))
                                    setCertificationDraft((draft) => ({
                                      ...draft,
                                      image_media_id: event.target.value || null,
                                      clear_certificate_image: !event.target.value,
                                    }))
                                  }}>
                                    <option value="">No certificate image</option>
                                    {media.filter(mediaHasVerifiedCertificateImage).map((item) => <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>)}
                                  </select>
                                </label>
                                <label>Or upload a replacement certificate image
                                  <input type="file" accept="image/jpeg,.jpg,.jpeg,image/png,.png" onChange={(event) => {
                                    const file = event.target.files?.[0] || null
                                    event.target.value = ''
                                    selectCertificationUpload(file, 'image')
                                  }} />
                                </label>
                                <label>Alternative text for replacement image<input maxLength={255} value={certificationDraft.image_alt_text || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, image_alt_text: event.target.value }))} /></label>
                                {certificateImageFile && <p className="admin-form-hint">Selected: {certificateImageFile.name} · {certificateImageFile.type || 'Unknown type'} · {formatFileSize(certificateImageFile.size)}</p>}
                                {(certificateImagePreviewUrl || media.find((item) => item.id === certificationDraft.image_media_id)?.public_url || certificationDraft.image_url) && !certificationDraft.clear_certificate_image && (
                                  <div className="admin-certification-preview">
                                    <CertificateImage src={certificateImagePreviewUrl || media.find((item) => item.id === certificationDraft.image_media_id)?.public_url || certificationDraft.image_url} alt={`${certificationDraft.name} certificate preview`} />
                                  </div>
                                )}
                                {certificationDraft.clear_certificate_image && <p className="admin-project-section-help">The certificate image reference will be removed when saved.</p>}
                                <label>Choose certificate PDF from Media Library
                                  <select value={certificationDraft.clear_certificate_pdf ? '' : certificationDraft.pdf_media_id || ''} onChange={(event) => {
                                    setCertificatePdfFile(null)
                                    setCertificatePdfPreview(null)
                                    setPendingCertificationUploads((pending) => ({ ...pending, pdf: null }))
                                    setCertificationDraft((draft) => ({
                                      ...draft,
                                      pdf_media_id: event.target.value || null,
                                      clear_certificate_pdf: !event.target.value,
                                    }))
                                  }}>
                                    <option value="">No certificate PDF</option>
                                    {media.filter(mediaHasVerifiedPdfDelivery).map((item) => <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>)}
                                  </select>
                                </label>
                                <label>Or upload a replacement certificate PDF
                                  <input type="file" accept="application/pdf,.pdf" onChange={(event) => {
                                    const file = event.target.files?.[0] || null
                                    event.target.value = ''
                                    selectCertificationUpload(file, 'pdf')
                                  }} />
                                </label>
                                {certificatePdfFile && <p className="admin-form-hint">Selected: {certificatePdfFile.name} · {certificatePdfFile.type || 'Unknown type'} · {formatFileSize(certificatePdfFile.size)}</p>}
                                {(certificatePdfPreviewUrl || certificationDraft.pdf_media_id || certificationDraft.media_id || certificationDraft.pdf_url) && !certificationDraft.clear_certificate_pdf && (
                                  <div className="admin-certification-preview">
                                    <iframe title="Certificate PDF preview" src={certificatePdfPreviewUrl || adminApi.certificationPdfPreviewUrl(certificationDraft.pdf_media_id || certificationDraft.media_id) || certificationDraft.pdf_url} />
                                  </div>
                                )}
                                {certificationDraft.clear_certificate_pdf && <p className="admin-project-section-help">The certificate PDF reference will be removed when saved.</p>}
                                {certUploadProgress && <div className="admin-cert-upload-progress" role="status"><span>Uploading {certUploadProgress.type} · {certUploadProgress.percent}%</span><progress max="100" value={certUploadProgress.percent} /></div>}
                                <label className="admin-checkbox"><input type="checkbox" checked={certificationDraft.is_featured} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, is_featured: event.target.checked }))} /> Featured</label>
                                <label className="admin-checkbox"><input type="checkbox" checked={certificationDraft.is_published} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, is_published: event.target.checked }))} /> Published</label>
                                {!hasCertificateDelivery(certificationDraft) && !certificateImageFile && !certificatePdfFile && <p className="admin-form-hint">A valid image or PDF is required before this certification can be published.</p>}
                                <div className="admin-skill-form-actions">
                                  <button className="button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save certification'}</button>
                                  <button className="button button-secondary" type="button" disabled={busy} onClick={resetCertificationEditor}>Cancel</button>
                                </div>
                              </form>
                            )}
                            {visibleCertifications.length === 0 && <p className="admin-empty-state">
                              {certifications.length === 0
                                ? 'No certifications yet. Add your first certificate using the form.'
                                : 'No certifications match these filters.'}
                            </p>}
                            <div className="admin-certification-list">
                              {visibleCertifications.map((certification) => (
                                <article className="admin-certification-row" key={certification.id}>
                                  <div className="admin-certification-row-preview">
                                    {certification.image_url
                                      ? <CertificateImage
                                        src={certification.image_url}
                                        alt={typeof certification.image_alt_text === 'string'
                                          ? certification.image_alt_text
                                          : certification.image_alt_text?.en || ''}
                                        onUnavailable={() => setBrokenCertificationIds((ids) => (
                                          ids.includes(certification.id) ? ids : [...ids, certification.id]
                                        ))}
                                      />
                                      : <FileText aria-hidden="true" />}
                                  </div>
                                  <div className="admin-certification-row-details">
                                    <strong>{certificationTitle(certification)}</strong>
                                    <span>{certification.issuing_organization} · {certification.category || 'General'}</span>
                                    <small>
                                      {certification.issue_date ? `Issued ${String(certification.issue_date).slice(0, 10)}` : 'Issue date not set'}
                                      {certification.expiry_date ? ` · Expires ${String(certification.expiry_date).slice(0, 10)}` : ''}
                                      {' · Updated '}{formatCertificationUpdatedAt(certification.updated_at)}
                                    </small>
                                    {(!hasCertificateDelivery(certification) || (brokenCertificationIds.includes(certification.id) && !certification.pdf_delivery_available && !certification.pdf_url)) && <small className="admin-certification-warning">Certificate document missing or delivery unavailable.</small>}
                                  </div>
                                  <span className={`admin-certification-status${certification.is_published && hasCertificateDelivery(certification) && !brokenCertificationIds.includes(certification.id) ? ' is-published' : ''}`}>
                                    {certification.is_published
                                      ? hasCertificateDelivery(certification) && !brokenCertificationIds.includes(certification.id)
                                        ? 'Published'
                                        : 'Not public · document unavailable'
                                      : 'Draft'}
                                  </span>
                                  <div className="admin-cv-actions">
                                    {certification.pdf_url && <a className="icon-button" href={certification.pdf_url} target="_blank" rel="noopener noreferrer" aria-label={`Preview ${certificationTitle(certification)} PDF`}><Eye /></a>}
                                    <button type="button" className="icon-button" aria-label={`Edit ${certificationTitle(certification)}`} disabled={busy} onClick={() => startCertificationEdit(certification)}><Pencil /></button>
                                    <button type="button" className="icon-button" aria-label={`${certification.is_published ? 'Unpublish' : 'Publish'} ${certificationTitle(certification)}`} disabled={busy || (!certification.is_published && !hasCertificateDelivery(certification))} onClick={() => toggleCertificationPublication(certification)}>{certification.is_published ? <EyeOff /> : <Eye />}</button>
                                    <button type="button" className="icon-button" aria-label={`Delete ${certificationTitle(certification)}`} disabled={busy} onClick={() => deleteCertification(certification)}><Trash2 /></button>
                                  </div>
                                </article>
                              ))}
                            </div>
                          </div>
                        </div>
                      </section>
                    )}
          </div>
        )}

        {tab === 'media' && (
          <div>
            <form className="admin-editor admin-upload" onSubmit={uploadMedia}>
              <label>Select image, video, or PDF<input
                ref={mediaInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,.mp4,video/webm,.webm,video/quicktime,.mov,.qt,application/pdf,application/octet-stream"
                onChange={(event) => {
                  setSelectedFile(event.target.files?.[0] || null)
                  setMediaUploadFailed(false)
                  setMediaUploadProgress(null)
                  setError('')
                }}
              /></label>
              {selectedFile && <p className="admin-upload-file">
                Selected: {selectedFile.name} · {formatFileSize(selectedFile.size)}
              </p>}
              {mediaUploadProgress != null && <progress
                className="admin-upload-progress"
                max="100"
                value={mediaUploadProgress}
                aria-label="Media upload progress"
              >{mediaUploadProgress}%</progress>}
              {mediaUploadFailed && <p className="admin-error">Upload failed. Your selected file is still available to retry.</p>}
              <button className="button" type="submit" disabled={busy || !selectedFile}>
                <Upload /> {mediaUploadFailed ? 'Retry upload' : 'Upload to Cloudinary'}
              </button>
            </form>
            <div className="admin-media-filters">
              <label>Search by file name<input value={mediaQuery} onChange={(event) => setMediaQuery(event.target.value)} placeholder="Search media" /></label>
              <label>File type<select value={mediaTypeFilter} onChange={(event) => setMediaTypeFilter(event.target.value)}>
                <option value="all">All file types</option>
                <option value="image">Images</option>
                <option value="video">Videos</option>
                <option value="document">PDFs</option>
              </select></label>
              <label>Usage<select value={mediaUsageFilter} onChange={(event) => setMediaUsageFilter(event.target.value)}>
                <option value="all">All usage</option>
                <option value="used">Linked to content</option>
                <option value="unused">No content links</option>
              </select></label>
              <label>Publication<select value={mediaPublicationFilter} onChange={(event) => setMediaPublicationFilter(event.target.value)}>
                <option value="all">All statuses</option>
                <option value="published">Published</option>
                <option value="unpublished">Unpublished</option>
              </select></label>
            </div>
            {filteredMedia.length ? <div className="admin-media-grid">
              {filteredMedia.map((item) => (
                <article className="admin-media-card" key={item.id}>
                  {item.resource_type === 'video'
                    ? <video poster={item.poster_url || undefined} controls preload="none">
                      {item.webm_url && <source src={item.webm_url} type="video/webm" />}
                      <source src={item.public_url} type={item.mime_type || 'video/mp4'} />
                    </video>
                    : item.resource_type === 'document'
                      ? <div className="admin-document-preview">
                        <FileText />
                        <span>{mediaHasVerifiedPdfDelivery(item) ? 'PDF' : 'PDF delivery needs repair'}</span>
                      </div>
                      : <img src={item.public_url} alt={item.alt_text?.en || item.original_name || 'Portfolio media'} />}
                  <div className="admin-media-card-details">
                    <strong>{item.original_name || item.file_name}</strong>
                    <span>{mediaFileType(item)}</span>
                    <span>Category: {(item.folder || 'general').split('/').pop()}</span>
                    <span>{formatFileSize(Number(item.file_size || 0))}</span>
                    {item.created_at && <time dateTime={item.created_at}>
                      Uploaded {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(item.created_at))}
                    </time>}
                    <span>{mediaPublicationLabel(item)}</span>
                    <span>
                      Usage: {(item.references || []).length
                        ? [...new Set(item.references.map((reference) => reference.label))].join(', ')
                        : 'No content links'}
                    </span>
                    {item.cleanup_pending && <span className="admin-status-badge is-warning">Cleanup pending</span>}
                    {item.resource_type === 'document' && !mediaHasVerifiedPdfDelivery(item) && (
                      <p className="admin-media-warning">Re-upload the original PDF through the CV manager before publishing or assigning it.</p>
                    )}
                    <div className="admin-media-card-actions">
                      {item.public_url && item.resource_type !== 'document' && (
                        <a className="button button-secondary" href={item.public_url} target="_blank" rel="noopener noreferrer">Preview</a>
                      )}
                      {mediaHasVerifiedPdfDelivery(item) && (
                        <a className="button button-secondary" href={item.public_url} target="_blank" rel="noopener noreferrer">Preview PDF</a>
                      )}
                      <button type="button" className="button button-secondary" onClick={() => openMediaUsage(item)}>View usage</button>
                      {item.resource_type === 'video' && (
                        <button
                          type="button"
                          className="button button-secondary"
                          onClick={() => startVideoEdit(item)}
                          disabled={busy || item.cleanup_pending}
                        >Edit video details</button>
                      )}
                      {item.resource_type === 'video' && !(item.references || []).length && (
                        <button type="button" onClick={() => toggleMediaPublication(item)} disabled={busy || item.cleanup_pending}>
                          {item.is_published ? 'Unpublish video' : 'Publish video'}
                        </button>
                      )}
                      <button type="button" onClick={() => deleteMedia(item.id)}>
                        {item.cleanup_pending ? 'Retry cleanup' : 'Delete'}
                      </button>
                    </div>
                    {editingVideoId === item.id && (
                      <form className="admin-media-video-editor" onSubmit={saveVideoDetails}>
                        <label>Public video title<input value={videoDraft.title} maxLength="150" onChange={(event) => setVideoDraft((draft) => ({ ...draft, title: event.target.value }))} required /></label>
                        <label>Description<textarea value={videoDraft.description} maxLength="2000" onChange={(event) => setVideoDraft((draft) => ({ ...draft, description: event.target.value }))} /></label>
                        <div className="admin-media-card-actions">
                          <button className="button" type="submit" disabled={busy}>Save video details</button>
                          <button className="button button-secondary" type="button" onClick={() => setEditingVideoId(null)}>Cancel</button>
                        </div>
                      </form>
                    )}
                  </div>
                </article>
              ))}
            </div> : <p className="admin-empty-state">{media.length ? 'No media matches these filters.' : 'No media uploaded yet.'}</p>}
            {mediaUsage && (
              <div className="admin-media-usage-backdrop" onMouseDown={(event) => {
                if (event.target === event.currentTarget) closeMediaUsage()
              }}>
                <section
                  className="admin-media-usage-dialog"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="admin-media-usage-title"
                >
                  <header className="admin-media-usage-header">
                    <div>
                      <h2 id="admin-media-usage-title">Media usage and safe actions</h2>
                      <p>Review every database reference before replacing or removing this asset.</p>
                    </div>
                    <button type="button" className="icon-button" aria-label="Close media usage" onClick={closeMediaUsage}><X /></button>
                  </header>
                  <div className="admin-media-usage-summary">
                    {mediaUsage.item.resource_type === 'video'
                      ? <video poster={mediaUsage.item.poster_url || undefined} controls preload="none">
                        {mediaUsage.item.webm_url && <source src={mediaUsage.item.webm_url} type="video/webm" />}
                        <source src={mediaUsage.item.public_url} type={mediaUsage.item.mime_type || 'video/mp4'} />
                      </video>
                      : mediaUsage.item.resource_type === 'document'
                        ? <div className="admin-document-preview">
                          <FileText />
                          <span>{mediaHasVerifiedPdfDelivery(mediaUsage.item) ? 'PDF' : 'PDF delivery needs repair'}</span>
                          {mediaHasVerifiedPdfDelivery(mediaUsage.item) && (
                            <a href={mediaUsage.item.public_url} target="_blank" rel="noopener noreferrer">Open PDF preview</a>
                          )}
                        </div>
                        : <img src={mediaUsage.item.public_url} alt={mediaUsage.item.alt_text?.en || mediaUsage.item.original_name || 'Selected media'} />}
                    <div>
                      <strong>{mediaUsage.item.original_name || mediaUsage.item.file_name}</strong>
                      <span>{mediaFileType(mediaUsage.item)}</span>
                      <span>{mediaPublicationLabel(mediaUsage.item)}</span>
                      <span>
                        {mediaUsageLoading
                          ? 'Checking database references…'
                          : `Used in ${mediaUsage.references.length} place${mediaUsage.references.length === 1 ? '' : 's'}.`}
                      </span>
                      {mediaUsage.item.cleanup_pending && <span className="admin-status-badge is-warning">Cloudinary cleanup needs retry</span>}
                    </div>
                  </div>

                  {!mediaUsageLoading && (
                    <div className="admin-media-usage-list">
                      {mediaUsage.references.length === 0
                        ? <p>This media has no database references. Deletion is allowed after confirmation.</p>
                        : mediaUsage.references.map((reference, index) => {
                          const relatedId = reference.ownerId || reference.recordId
                          const relatedProject = reference.target === 'project'
                            ? projects.find((project) => project.id === relatedId)
                            : null
                          const relatedCertification = reference.target === 'certification'
                            ? certifications.find((certification) => certification.id === reference.recordId)
                            : null
                          const relatedResume = reference.target === 'resume'
                            ? resumes.find((resume) => resume.id === reference.recordId)
                            : null
                          const relatedName = relatedProject?.title?.en
                            || relatedProject?.title
                            || relatedCertification?.name?.en
                            || relatedCertification?.name
                            || relatedResume?.title
                            || reference.recordName
                            || reference.recordId
                          const canOpen = Boolean(
                            relatedProject || relatedCertification || relatedResume
                            || reference.target === 'profile',
                          )
                          return (
                            <article className="admin-media-usage-row" key={`${reference.table}-${reference.column}-${reference.recordId}-${index}`}>
                              <div>
                                <strong>{reference.label}</strong>
                                <span>{relatedName || 'Related record'}</span>
                                <span>
                                  {reference.isPublished === null
                                    ? 'Publication status not applicable'
                                    : reference.isPublished && reference.ownerIsPublished !== false
                                      ? 'Published'
                                      : 'Draft or unpublished'}
                                </span>
                                <small>{reference.table}.{reference.column}</small>
                              </div>
                              {canOpen
                                ? <button type="button" className="button button-secondary" onClick={() => {
                                  closeMediaUsage()
                                  openMediaReferenceEditor(reference)
                                }}>Open related editor</button>
                                : <span className="admin-media-usage-note">Use the owning record workflow to remove or replace this reference.</span>}
                            </article>
                          )
                        })}
                    </div>
                  )}

                  <div className="admin-media-usage-replacement">
                    {mediaUsage.item.resource_type === 'document'
                      && mediaUsage.references.some((reference) => reference.table === 'resumes')
                      ? <p>This PDF is linked to a CV. Replace it through the CV manager so the CV version and publication state stay consistent.</p>
                      : <>
                    <input
                      ref={mediaReplaceInputRef}
                      type="file"
                      hidden
                      accept={mediaUsage.item.resource_type === 'document'
                        ? 'application/pdf'
                        : mediaUsage.item.resource_type === 'video'
                          ? 'video/mp4,video/webm,video/quicktime'
                          : 'image/jpeg,image/png,image/webp,image/gif'}
                      onChange={(event) => {
                        const file = event.target.files?.[0] || null
                        setMediaReplacementFile(file)
                        setMediaReplacementPreviewFile(file)
                      }}
                    />
                    {mediaReplacementFile && (
                      <div className="admin-media-replacement-preview">
                        {mediaReplacementFile.type.startsWith('image/')
                          ? <img src={mediaReplacementPreview} alt="Selected replacement preview" />
                          : mediaReplacementFile.type.startsWith('video/')
                            ? <video src={mediaReplacementPreview} controls />
                            : <span><FileText /> {mediaReplacementFile.name}</span>}
                        <div>
                          <strong>{mediaReplacementFile.name}</strong>
                          {mediaReplacementProgress != null && <progress max="100" value={mediaReplacementProgress}>{mediaReplacementProgress}%</progress>}
                        </div>
                      </div>
                    )}
                    <div className="admin-media-usage-actions">
                      <button
                        type="button"
                        className="button button-secondary"
                        onClick={() => mediaReplaceInputRef.current?.click()}
                        disabled={busy || mediaUsageLoading}
                      >
                        <Upload /> Choose replacement
                      </button>
                      {mediaReplacementFile && (
                        <button type="button" className="button" onClick={replaceMediaAsset} disabled={busy}>
                          {busy
                            ? 'Replacing…'
                            : mediaUsage.references.length > 0
                              ? `Replace in ${mediaUsage.references.length} place${mediaUsage.references.length === 1 ? '' : 's'}`
                              : 'Replace media asset'}
                        </button>
                      )}
                      <button type="button" className="button button-secondary" onClick={closeMediaUsage}>Cancel</button>
                    </div>
                    <p>Replacing updates all listed database references. Deletion remains blocked until references are removed through their owning editors.</p>
                      </>}
                  </div>
                </section>
              </div>
            )}
          </div>
        )}

        {tab === 'contacts' && (
          <section className="admin-contacts-workspace">
            <div className="admin-table-card">
              <div className="admin-skill-table-heading">
                <div><h2>Contact inbox</h2><p>Messages submitted through the public portfolio. New messages are treated as unread; changing status marks work in progress without deleting the message.</p></div>
                <span className="admin-skill-count">{contactTotal} messages</span>
              </div>
              <form className="admin-record-filters" onSubmit={(event) => {
                event.preventDefault()
                setContactSearch(contactQuery.trim())
                setContactPage(1)
              }}>
                <label><Search aria-hidden="true" /><input type="search" value={contactQuery} onChange={(event) => setContactQuery(event.target.value)} placeholder="Search name, email, or subject" aria-label="Search contact messages" /></label>
                <label><span>Status</span><select value={contactStatusFilter} onChange={(event) => {
                  setContactStatusFilter(event.target.value)
                  setContactPage(1)
                }}><option value="all">All messages</option><option value="new">New · unread</option><option value="in_progress">In progress</option><option value="closed">Closed</option><option value="spam">Spam</option></select></label>
                <button className="button button-secondary" type="submit">Search</button>
              </form>
              {contactLoadError && <p className="admin-error" role="alert">{contactLoadError}</p>}
              {contactLoading ? <p className="admin-empty-state" role="status">Loading contact messages…</p>
                : contactMessages.length ? (
                  <div className="admin-contact-list">
                    {contactMessages.map((message) => (
                      <article className="admin-contact-card" key={message.id}>
                        <div className="admin-contact-heading">
                          <div>
                            <h3>{message.subject || 'No subject'}</h3>
                            <p><strong>{message.sender_name}</strong> · <a href={`mailto:${message.sender_email}`}>{message.sender_email}</a></p>
                          </div>
                          <time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString()}</time>
                        </div>
                        <p className="admin-contact-message">{message.message}</p>
                        <div className="admin-contact-actions">
                          <span className={`admin-skill-status${message.status === 'new' ? ' is-new' : ''}`}>
                            {message.status === 'new' ? 'New · unread' : message.status.replace('_', ' ')}
                          </span>
                          {message.replied_at && <small>Replied {new Date(message.replied_at).toLocaleDateString()}</small>}
                          <label>Status
                            <select value={message.status} disabled={busy} onChange={(event) => updateContactStatus(message, event.target.value)}>
                              <option value="new">New · unread</option>
                              <option value="in_progress">In progress</option>
                              <option value="closed">Closed</option>
                              <option value="spam">Spam</option>
                            </select>
                          </label>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : <p className="admin-empty-state" role="status">{contactSearch || contactStatusFilter !== 'all' ? 'No contact messages match these filters.' : 'No contact messages have been received yet.'}</p>}
              <div className="admin-pagination" aria-label="Contact message pages">
                <span>Page {contactPage} of {Math.max(1, Math.ceil(contactTotal / contactPageSize))}</span>
                <div>
                  <button type="button" className="button button-secondary" disabled={contactPage <= 1 || contactLoading} onClick={() => setContactPage((page) => page - 1)}>Previous</button>
                  <button type="button" className="button button-secondary" disabled={contactPage >= Math.ceil(contactTotal / contactPageSize) || contactLoading} onClick={() => setContactPage((page) => page + 1)}>Next</button>
                </div>
              </div>
            </div>
          </section>
        )}

        {tab === 'notifications' && (
          <div className="admin-table-card">
            <button className="button button-secondary" type="button" onClick={readAllNotifications}>Mark all read</button>
            {notifications.map((item) => (
              <div className={`admin-list-row ${item.is_read ? '' : 'unread'}`} key={item.id}>
                <div><strong>{item.title}</strong><span>{item.body}</span></div>
                {!item.is_read && <button type="button" onClick={() => markNotificationRead(item.id)}>Mark read</button>}
              </div>
            ))}
          </div>
        )}

        {tab === 'messages' && (
          <div className="admin-messages-layout">
            <div className="admin-table-card">
              <form className="admin-inline-form" onSubmit={createConversation}>
                <input value={conversationSubject} onChange={(event) => setConversationSubject(event.target.value)} placeholder="New conversation subject" />
                <button className="button" type="submit">Create</button>
              </form>
              {conversations.map((conversation) => (
                <button className={`admin-conversation ${conversationId === conversation.id ? 'active' : ''}`} type="button" key={conversation.id} onClick={() => openConversation(conversation.id)}>
                  {conversation.subject}
                </button>
              ))}
            </div>
            <div className="admin-table-card admin-chat">
              {messages.map((message) => <div className="admin-chat-message" key={message.id}><span>{message.message_body}</span></div>)}
              {conversationId && (
                <form className="admin-inline-form" onSubmit={sendMessage}>
                  <input value={messageText} onChange={(event) => setMessageText(event.target.value)} placeholder="Write a message" />
                  <button className="button" type="submit" disabled={busy}>Send</button>
                </form>
              )}
            </div>
          </div>
        )}

        {tab === 'cv' && (
          <div className="admin-cv-layout">
            <input
              ref={cvReplaceInputRef}
              type="file"
              accept="application/pdf,.pdf"
              hidden
              onChange={(event) => {
                const resume = resumes.find((item) => item.id === replaceCvId)
                const file = event.target.files?.[0] || null
                event.target.value = ''
                replaceCv(resume, file)
              }}
            />
            {cvReplacementDraft && (
              <div className="admin-cv-draft">
                <strong>Replacing CV with {cvReplacementDraft.file.name}</strong>
                <progress max="100" value={cvReplacementDraft.progress}>
                  {cvReplacementDraft.progress}% uploaded
                </progress>
                {cvReplacementDraft.error && <p className="admin-error">{cvReplacementDraft.error}</p>}
                {cvReplacementDraft.error && (
                  <button
                    className="button button-secondary"
                    type="button"
                    disabled={busy}
                    onClick={() => replaceCv(
                      resumes.find((item) => item.id === cvReplacementDraft.resumeId),
                      cvReplacementDraft.file,
                    )}
                  >
                    Retry replacement
                  </button>
                )}
              </div>
            )}
            <form className="admin-editor admin-cv-uploader" onSubmit={uploadCv}>
              <h2>Upload CV documents</h2>
              <p>Add one or more role-specific PDF CVs. Each PDF will be saved as an independent record.</p>
              <label
                className={`admin-cv-dropzone ${cvDragActive ? 'is-active' : ''}`}
                onDragEnter={(event) => { event.preventDefault(); setCvDragActive(true) }}
                onDragOver={(event) => event.preventDefault()}
                onDragLeave={() => setCvDragActive(false)}
                onDrop={(event) => {
                  event.preventDefault()
                  setCvDragActive(false)
                  addCvFiles(event.dataTransfer.files)
                }}
              >
                <Upload />
                <strong>Drag and drop PDF CVs here</strong>
                <span>or browse files from your device</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  multiple
                  onChange={(event) => addCvFiles(event.target.files)}
                />
              </label>

              {cvDrafts.map((draft) => (
                <article className="admin-cv-draft" key={draft.id}>
                  <div className="admin-cv-draft-heading">
                    <div>
                      <strong>{draft.file.name}</strong>
                      <small>{Math.max(1, Math.round(draft.file.size / 1024))} KB · {draft.status}</small>
                    </div>
                    {draft.status !== 'uploading' && (
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Remove ${draft.file.name}`}
                        onClick={() => setCvDrafts((items) => items.filter((item) => item.id !== draft.id))}
                      >
                        <X />
                      </button>
                    )}
                  </div>
                  {draft.status === 'error' && <p className="admin-error">{draft.error}</p>}
                  {draft.status === 'uploading' && (
                    <progress max="100" value={cvUploadProgress[draft.id] || 0}>
                      {cvUploadProgress[draft.id] || 0}% uploaded
                    </progress>
                  )}
                  {draft.status !== 'uploading' && draft.status !== 'uploaded' && (
                    <div className="admin-editor-grid">
                      <label>CV title<input value={draft.title} onChange={(event) => setCvDrafts((items) => items.map((item) => item.id === draft.id ? { ...item, title: event.target.value } : item))} /></label>
                      <label>Job position<input value={draft.position} onChange={(event) => setCvDrafts((items) => items.map((item) => item.id === draft.id ? { ...item, position: event.target.value } : item))} /></label>
                      <label>Department<input value={draft.department} onChange={(event) => setCvDrafts((items) => items.map((item) => item.id === draft.id ? { ...item, department: event.target.value } : item))} /></label>
                      <label>Display order<input type="number" min="0" value={draft.display_order} onChange={(event) => setCvDrafts((items) => items.map((item) => item.id === draft.id ? { ...item, display_order: event.target.value } : item))} /></label>
                      <label>Description<textarea value={draft.description} onChange={(event) => setCvDrafts((items) => items.map((item) => item.id === draft.id ? { ...item, description: event.target.value } : item))} /></label>
                      <label className="admin-checkbox"><input type="checkbox" checked={draft.is_featured} onChange={(event) => setCvDrafts((items) => items.map((item) => item.id === draft.id ? { ...item, is_featured: event.target.checked } : item))} /> Featured/default CV</label>
                      <label className="admin-checkbox"><input type="checkbox" checked={draft.is_published} onChange={(event) => setCvDrafts((items) => items.map((item) => item.id === draft.id ? { ...item, is_published: event.target.checked } : item))} /> Publish immediately</label>
                    </div>
                  )}
                </article>
              ))}

              {cvDrafts.length > 0 && (
                <div className="admin-skill-form-actions">
                  <button className="button" type="submit" disabled={busy}><Upload /> Upload {cvDrafts.length} CV{cvDrafts.length === 1 ? '' : 's'}</button>
                  <button className="button button-secondary" type="button" onClick={() => setCvDrafts([])} disabled={busy}>Clear</button>
                </div>
              )}
            </form>

            <form className="admin-editor" onSubmit={assignExistingCv}>
              <h2>Use an existing Media Library PDF</h2>
              <p>Unassigned PDF assets can be linked here without uploading a duplicate file.</p>
              <div className="admin-editor-grid">
                <label>PDF asset
                  <select value={existingCvMediaId} onChange={(event) => {
                    const mediaId = event.target.value
                    const asset = media.find((item) => item.id === mediaId)
                    setExistingCvMediaId(mediaId)
                    setExistingCvTitle(asset?.original_name?.replace(/\.pdf$/i, '') || '')
                  }}>
                    <option value="">Choose an unassigned PDF</option>
                    {media
                      .filter((item) => mediaHasVerifiedPdfDelivery(item)
                        && !(item.references || []).some((reference) => reference.table === 'resumes'))
                      .map((item) => (
                        <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>
                      ))}
                  </select>
                </label>
                <label>CV title<input value={existingCvTitle} onChange={(event) => setExistingCvTitle(event.target.value)} required /></label>
              </div>
              <button className="button" type="submit" disabled={busy || !existingCvMediaId}>Link PDF as draft CV</button>
            </form>

            <section className="admin-table-card admin-cv-manager">
              <div className="admin-skill-table-heading">
                <div>
                  <h2>CV library</h2>
                  <p>Search, edit, publish, feature, replace, or remove individual CV records.</p>
                </div>
                <span className="admin-skill-count">{resumes.length} CV{resumes.length === 1 ? '' : 's'}</span>
              </div>
              <div className="admin-skill-filters">
                <label><Search /> Search CVs<input value={cvQuery} onChange={(event) => setCvQuery(event.target.value)} placeholder="Title, position, or department" /></label>
                <label>Status<select value={cvStatusFilter} onChange={(event) => setCvStatusFilter(event.target.value)}><option value="all">All CVs</option><option value="published">Published</option><option value="draft">Draft</option></select></label>
              </div>

              {editingCvId && (
                <form className="admin-editor admin-cv-edit" onSubmit={saveCvMetadata}>
                  <h3>Edit CV metadata</h3>
                  <div className="admin-editor-grid">
                    <label>CV title<input value={cvDraft.title} onChange={(event) => setCvDraft((item) => ({ ...item, title: event.target.value }))} /></label>
                    <label>Job position<input value={cvDraft.position} onChange={(event) => setCvDraft((item) => ({ ...item, position: event.target.value }))} /></label>
                    <label>Department<input value={cvDraft.department} onChange={(event) => setCvDraft((item) => ({ ...item, department: event.target.value }))} /></label>
                    <label>Display order<input type="number" min="0" value={cvDraft.display_order} onChange={(event) => setCvDraft((item) => ({ ...item, display_order: event.target.value }))} /></label>
                    <label>Description<textarea value={cvDraft.description} onChange={(event) => setCvDraft((item) => ({ ...item, description: event.target.value }))} /></label>
                    <label>Version<input value={cvDraft.version || ''} onChange={(event) => setCvDraft((item) => ({ ...item, version: event.target.value }))} /></label>
                    <label className="admin-checkbox"><input type="checkbox" checked={cvDraft.is_featured} onChange={(event) => setCvDraft((item) => ({ ...item, is_featured: event.target.checked }))} /> Featured/default CV</label>
                    <label className="admin-checkbox"><input type="checkbox" checked={cvDraft.is_published} onChange={(event) => setCvDraft((item) => ({ ...item, is_published: event.target.checked }))} /> Published</label>
                  </div>
                  <div className="admin-skill-form-actions">
                    <button className="button" type="submit" disabled={busy}>Save CV</button>
                    <button className="button button-secondary" type="button" onClick={() => setEditingCvId(null)}>Cancel</button>
                  </div>
                </form>
              )}

              <div className="admin-cv-list">
                {resumes
                  .filter((resume) => resumeMatchesFilter(resume, cvQuery, cvStatusFilter))
                  .map((resume) => (
                    <article className="admin-cv-row" key={resume.id}>
                      <div className="admin-cv-icon"><FileText /></div>
                      <div className="admin-cv-details">
                        <strong>{resume.title}</strong>
                        <span>{resume.position || 'Position not set'} · {resume.department || 'Department not set'}</span>
                        {resume.description && <p className="prose-copy-sm">{resume.description}</p>}
                        <small>{resume.original_name || 'PDF'} · {resume.download_count || 0} downloads · order {resume.display_order ?? 0}</small>
                        {!mediaHasVerifiedPdfDelivery(resume) && (
                          <p className="admin-media-warning">Delivery is unavailable. Use Replace to re-upload the original PDF; the existing CV record will be retained.</p>
                        )}
                      </div>
                      <div className="admin-cv-actions">
                        <span className={`admin-status-badge ${resume.is_published && mediaHasVerifiedPdfDelivery(resume) ? 'is-published' : 'is-warning'}`}>
                          {!mediaHasVerifiedPdfDelivery(resume)
                            ? 'Unavailable · repair required'
                            : resume.is_published ? 'Published' : 'Draft'}
                        </span>
                        {resume.is_primary && <span className="admin-status-badge">Featured</span>}
                        <button type="button" className="icon-button" aria-label={`Edit ${resume.title}`} onClick={() => startCvEdit(resume)}><Pencil /></button>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={`Replace ${resume.title}`}
                          disabled={busy}
                          onClick={() => {
                            setReplaceCvId(resume.id)
                            cvReplaceInputRef.current?.click()
                          }}
                        >
                          <Upload />
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={`${resume.is_published ? 'Unpublish' : 'Publish'} ${resume.title}`}
                          disabled={busy || (!mediaHasVerifiedPdfDelivery(resume) && !resume.is_published)}
                          onClick={() => toggleCvPublication(resume)}
                        >
                          {resume.is_published ? <EyeOff /> : <Eye />}
                        </button>
                        {mediaHasVerifiedPdfDelivery(resume) && <a className="icon-button" aria-label={`Open ${resume.title}`} href={resume.public_url} target="_blank" rel="noopener noreferrer"><ExternalLink /></a>}
                        <button type="button" className="icon-button" aria-label={`Delete ${resume.title}`} onClick={() => deleteCv(resume)}><Trash2 /></button>
                      </div>
                    </article>
                  ))}
                {resumes.length > 0
                  && resumes.filter((resume) => resumeMatchesFilter(resume, cvQuery, cvStatusFilter)).length === 0
                  && <p className="admin-empty-state">No CVs match this search and status filter.</p>}
                {!resumes.length && <p className="admin-empty-state">No CV documents have been uploaded yet.</p>}
              </div>
            </section>
          </div>
        )}
        {contentPreview && (
          <div
            className="admin-image-lightbox"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setContentPreview(null)
            }}
          >
            <section className="admin-image-lightbox-panel admin-content-preview" role="dialog" aria-modal="true" aria-labelledby="admin-content-preview-title">
              <button type="button" className="admin-image-lightbox-close" autoFocus onClick={() => setContentPreview(null)} aria-label="Close content preview"><X /></button>
              <p className="eyebrow">{contentPreview.type === 'blog' ? 'Article preview' : contentPreview.type === 'service' ? 'Service preview' : 'Testimonial preview'}</p>
              {contentPreview.image && <img className="admin-content-preview-image" src={contentPreview.image} alt="" />}
              <h2 id="admin-content-preview-title">{contentPreview.title || 'Untitled'}</h2>
              {contentPreview.description && <p className="prose-copy">{contentPreview.description}</p>}
              {contentPreview.type === 'testimonial' && <blockquote>{contentPreview.body}</blockquote>}
              {contentPreview.type === 'blog' && contentPreview.body && <div className="admin-content-preview-body">{contentPreview.body}</div>}
              {contentPreview.type === 'service' && contentPreview.icon && <small>Icon: {contentPreview.icon}</small>}
            </section>
          </div>
        )}
        {previewScreenshot && (
          <div
            className="admin-image-lightbox"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setPreviewScreenshot(null)
            }}
          >
            <section className="admin-image-lightbox-panel" role="dialog" aria-modal="true" aria-labelledby="admin-image-lightbox-title">
              <button type="button" className="admin-image-lightbox-close" autoFocus onClick={() => setPreviewScreenshot(null)} aria-label="Close screenshot preview"><X /></button>
              <header className="admin-image-lightbox-heading">
                <div>
                  <h2 id="admin-image-lightbox-title">{skillText(previewScreenshot.media.title) || 'Project screenshot'}</h2>
                  <p>{previewScreenshot.projectTitle} · {previewScreenshot.media.screenshot_type || 'Other'} · {previewScreenshot.index + 1} of {previewScreenshot.items.length}</p>
                  {skillText(previewScreenshot.media.description) && <p className="prose-copy-sm">{skillText(previewScreenshot.media.description)}</p>}
                </div>
              </header>
              <div className="admin-image-lightbox-stage">
                {previewScreenshot.media.public_url
                  ? <img src={previewScreenshot.media.public_url} alt={skillText(previewScreenshot.media.title) || skillText(previewScreenshot.media.caption) || 'Project screenshot'} style={{ transform: `scale(${previewZoom})` }} />
                  : <p>Image preview is unavailable.</p>}
              </div>
              <footer className="admin-image-lightbox-controls">
                <button type="button" onClick={() => moveScreenshotPreview(-1)} disabled={previewScreenshot.index <= 0} aria-label="Previous screenshot"><ArrowLeft /></button>
                <button type="button" onClick={() => setPreviewZoom((zoom) => Math.max(1, Number((zoom - 0.25).toFixed(2))))} disabled={previewZoom <= 1} aria-label="Zoom out"><ZoomOut /></button>
                <output aria-live="polite">{Math.round(previewZoom * 100)}%</output>
                <button type="button" onClick={() => setPreviewZoom((zoom) => Math.min(3, Number((zoom + 0.25).toFixed(2))))} disabled={previewZoom >= 3} aria-label="Zoom in"><ZoomIn /></button>
                <button type="button" onClick={() => moveScreenshotPreview(1)} disabled={previewScreenshot.index >= previewScreenshot.items.length - 1} aria-label="Next screenshot"><ArrowLeft className="is-flipped" /></button>
              </footer>
            </section>
          </div>
        )}
      </section>
    </main>
  )
}
