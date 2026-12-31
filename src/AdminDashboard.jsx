import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, BarChart3, Bell, CheckCircle2, ExternalLink, Eye, EyeOff, FileText,
  FolderKanban, LogOut, Mail, Pencil, Plus, Search, ShieldCheck, Trash2, Upload, Users, X,
  ZoomIn, ZoomOut,
} from 'lucide-react'
import { adminApi } from './api/adminApi'
import { canViewAdminTab, firstAllowedAdminTab, hasAdminPermission } from './utils/adminPermissions'
import { submitAdminForm } from './utils/adminFormSubmission'
import {
  nextSkillDisplayOrder,
} from './utils/skillDisplayOrder'
import { skillFormPayload } from './utils/skillFormPayload'
import { buildProjectEditPayload, projectDraftFromRecord } from './utils/projectEditPayload'
import { createResumeDraft, resumeMatchesFilter, resumePayloadFromDraft } from './utils/resumeManagement'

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
  const [manualSkillDisplayOrder, setManualSkillDisplayOrder] = useState(null)
  const [editingSkillId, setEditingSkillId] = useState(null)
  const [skillQuery, setSkillQuery] = useState('')
  const [skillCategoryFilter, setSkillCategoryFilter] = useState('')
  const [projects, setProjects] = useState([])
  const [projectCategories, setProjectCategories] = useState([])
  const [projectQuery, setProjectQuery] = useState('')
  const [editingProjectId, setEditingProjectId] = useState(null)
  const [projectDraft, setProjectDraft] = useState({})
  const [editingProjectOriginal, setEditingProjectOriginal] = useState(null)
  const [projectFormVisible, setProjectFormVisible] = useState(true)
  const [projectCoverFile, setProjectCoverFile] = useState(null)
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
  const [editingCertificationId, setEditingCertificationId] = useState(null)
  const [certificationDraft, setCertificationDraft] = useState({})
  const [certificateImageFile, setCertificateImageFile] = useState(null)
  const [certificatePdfFile, setCertificatePdfFile] = useState(null)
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
  const [galleryPreviews, syncGalleryPreviews] = useLocalFilePreviews()
  const [projectEditCoverPreview, setProjectEditCoverPreviewFile] = useLocalFilePreview()
  const [screenshotReplacePreview, setScreenshotReplacePreviewFile] = useLocalFilePreview()
  const [mediaReplacementPreview, setMediaReplacementPreviewFile] = useLocalFilePreview()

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
      .catch(() => {
        if (cancelled) return
        if (window.location.pathname === '/admin') {
          window.location.replace('/admin/login')
          return
        }
        setAuthStatus('signed-out')
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (authStatus !== 'authenticated' || !admin) return

    const requests = []
    const addRequest = (permission, request, apply) => {
      if (hasAdminPermission(admin, permission)) requests.push({ request, apply })
    }
    addRequest('dashboard.view', () => adminApi.dashboard(), setDashboard)
    addRequest('profile.view', () => adminApi.profile(), (payload) => setProfile(payload.item || payload || {}))
    addRequest('skills.manage', () => adminApi.skillCategories(), (payload) => setSkillCategories(payload.items || []))
    addRequest('skills.manage', () => adminApi.skills(), (payload) => setSkills(payload.items || []))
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
        if (result.status === 'fulfilled') requests[index].apply(result.value)
        else failures.push(result.reason.message)
      })
      if (failures.length) setError(failures.join(' '))
    })
  }, [authStatus, admin])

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
      formElement.reset()
      setProjectCoverFile(null)
      setProjectScreenshotFiles([])
      setSuccess('Project created successfully!')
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
        setProjectScreenshotFiles([])
        setProjectFormVisible(false)
        setSuccess('Project created successfully!')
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

  const deleteProject = async (id) => {
    if (!window.confirm('Delete this project?')) return
    setBusy(true)
    setError('')
    try {
      await adminApi.deleteProject(id)
      setProjects((items) => items.filter((item) => item.id !== id))
      setSuccess('Project deleted.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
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

  const toggleProjectPublication = async (project) => {
    setBusy(true)
    setError('')
    try {
      await adminApi.updateProject(project.id, { is_published: !project.is_published })
      setProjects((await adminApi.projects()).items || [])
      setSuccess(project.is_published ? 'Project unpublished.' : 'Project published.')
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

  const saveCertification = async (event) => {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const shouldPublishCertification = form.get('is_published') === 'on'
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      let imageMediaId = form.get('image_media_id') || null
      let pdfMediaId = form.get('pdf_media_id') || null
      if (certificateImageFile) {
        const uploaded = await adminApi.uploadMedia(certificateImageFile, 'certifications', form.get('name'))
        imageMediaId = uploaded.item.id
      }
      if (certificatePdfFile) {
        const uploaded = await adminApi.uploadMedia(certificatePdfFile, 'certifications', form.get('name'))
        pdfMediaId = uploaded.item.id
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
      formElement.reset()
      setCertificateImageFile(null)
      setCertificatePdfFile(null)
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
    setCertificationDraft({
      name: typeof certification.name === 'string' ? certification.name : certification.name?.en || '',
      slug: certification.slug || '',
      issuing_organization: certification.issuing_organization || '',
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
      media_id: certification.media_id || null,
      original_image_media_id: certification.image_media_id || null,
      original_pdf_media_id: certification.pdf_media_id || null,
      clear_certificate_image: false,
      clear_certificate_pdf: false,
    })
  }

  const saveCertificationEdit = async (event) => {
    event.preventDefault()
    if (!editingCertificationId) return
    setBusy(true)
    setError('')
    try {
      const payload = {
        name: certificationDraft.name,
        slug: certificationDraft.slug,
        issuing_organization: certificationDraft.issuing_organization,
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
        const uploaded = await adminApi.uploadMedia(certificateImageFile, 'certifications', certificationDraft.name)
        imageMediaId = uploaded.item.id
      }
      if (certificatePdfFile) {
        const uploaded = await adminApi.uploadMedia(certificatePdfFile, 'certifications', certificationDraft.name)
        pdfMediaId = uploaded.item.id
      }
      payload.image_media_id = imageMediaId
      payload.pdf_media_id = pdfMediaId
      const imageChanged = Boolean(certificateImageFile)
        || certificationDraft.clear_certificate_image
        || certificationDraft.image_media_id !== certificationDraft.original_image_media_id
      const pdfChanged = Boolean(certificatePdfFile)
        || certificationDraft.clear_certificate_pdf
        || certificationDraft.pdf_media_id !== certificationDraft.original_pdf_media_id
      if (imageChanged || pdfChanged) {
        if (certificationDraft.media_id === certificationDraft.original_image_media_id) {
          payload.media_id = imageMediaId || pdfMediaId
        } else if (certificationDraft.media_id === certificationDraft.original_pdf_media_id) {
          payload.media_id = pdfMediaId || imageMediaId
        } else if (!certificationDraft.media_id) {
          payload.media_id = imageMediaId || pdfMediaId
        }
      }
      await adminApi.updateCertification(editingCertificationId, payload)
      setCertifications((await adminApi.certifications()).items || [])
      setEditingCertificationId(null)
      setCertificateImageFile(null)
      setCertificatePdfFile(null)
      setSuccess('Certification updated.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const toggleCertificationPublication = async (certification) => {
    setBusy(true)
    setError('')
    try {
      await adminApi.updateCertification(certification.id, { is_published: !certification.is_published })
      setCertifications((await adminApi.certifications()).items || [])
      setSuccess(certification.is_published ? 'Certification unpublished.' : 'Certification published.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const deleteCertification = async (certification) => {
    if (!window.confirm(`Delete "${typeof certification.name === 'string' ? certification.name : certification.name?.en}"?`)) return
    setBusy(true)
    setError('')
    try {
      await adminApi.deleteCertification(certification.id)
      setCertifications((items) => items.filter((item) => item.id !== certification.id))
      setSuccess('Certification deleted.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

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
    return <main className="admin-shell"><section className="admin-panel"><p className="admin-status">Checking live session…</p></section></main>
  }

  if (authStatus === 'signed-out') {
    return (
      <main className="admin-shell">
        <a className="admin-back-link" href="/"><ArrowLeft /> Back to portfolio</a>
        <section className="admin-panel" aria-labelledby="admin-title">
          <div className="admin-heading-icon"><ShieldCheck /></div>
          <p className="eyebrow">Private administration</p>
          <h1 id="admin-title">SBH administrator</h1>
          <p className="admin-intro">Sign in with the database-backed administrator account.</p>
          <form className="admin-form" onSubmit={signIn}>
            <label htmlFor="admin-email">Email</label>
            <input id="admin-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <label htmlFor="admin-password">Password</label>
            <div className="password-field">
              <input id="admin-password" type={showLoginPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
              <button className="password-visibility" type="button" aria-label={showLoginPassword ? 'Hide password' : 'Show password'} aria-pressed={showLoginPassword} onClick={() => setShowLoginPassword((visible) => !visible)}>
                {showLoginPassword ? <EyeOff /> : <Eye />}
              </button>
            </div>
            <button className="button" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          </form>
          <a className="admin-forgot-link" href="/admin/forgot-password">Forgot password?</a>
          <p className="admin-privacy-note">Authorized administrators only. Public administrator registration is disabled.</p>
          {error && <p className="admin-error" role="alert">{error}</p>}
        </section>
      </main>
    )
  }

  const allTabs = [
    ['overview', 'Overview', <BarChart3 key="overview-icon" />],
    ['profile', 'Profile', <Users key="profile-icon" />],
    ['skills', 'Skills', <Plus key="skills-icon" />],
    ['projects', 'Projects', <FolderKanban key="projects-icon" />],
    ['certifications', 'Certifications', <ShieldCheck key="certifications-icon" />],
    ['media', 'Media', <Upload key="media-icon" />],
    ['notifications', 'Notifications', <Bell key="notifications-icon" />],
    ['messages', 'Messages', <Mail key="messages-icon" />],
    ['cv', 'CV', <FileText key="cv-icon" />],
    ['security', 'Security', <ShieldCheck key="security-icon" />],
  ]
  const tabs = allTabs.filter(([id]) => canViewAdminTab(admin, id))
  const canUpdateProfile = hasAdminPermission(admin, 'profile.update')
  const editingSkill = skills.find((skill) => skill.id === editingSkillId) || null
  const editingProject = projects.find((project) => project.id === editingProjectId) || null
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
  const statCards = stats ? [
    { label: 'Projects', value: stats.projects, detail: `${stats.published_projects} published · ${stats.draft_projects} drafts` },
    { label: 'Skills', value: stats.skills, detail: `${stats.skill_categories} categories` },
    { label: 'Education', value: stats.education },
    { label: 'Experience', value: stats.experience },
    { label: 'Certifications', value: stats.certifications },
    { label: 'Services', value: stats.services },
    { label: 'Blog posts', value: stats.blog_posts, detail: `${stats.published_blog_posts} published · ${stats.draft_blog_posts} drafts` },
    { label: 'Contact messages', value: stats.contacts, detail: `${stats.unread_contacts} new` },
    { label: 'Media assets', value: stats.media },
    { label: 'Published CVs', value: stats.published_cvs },
    { label: 'Unread notifications', value: stats.unread_notifications },
  ] : []
  const greeting = DASHBOARD_RENDERED_AT.getHours() < 12
    ? 'Good morning'
    : DASHBOARD_RENDERED_AT.getHours() < 18
      ? 'Good afternoon'
      : 'Good evening'

  return (
    <main className="admin-dashboard">
      <aside className="admin-sidebar">
        <a className="brand" href="/"><span>SBH</span>.</a>
        <div className="admin-user"><strong>{admin?.name}</strong><small>{admin?.email}</small></div>
        <nav aria-label="Admin sections">
          {tabs.map(([id, label, icon]) => (
            <button type="button" className={tab === id ? 'active' : ''} key={id} onClick={() => selectTab(id)}>
              {icon}<span>{label}</span>
            </button>
          ))}
          <a className="admin-portfolio-link" href={PUBLIC_PORTFOLIO_URL} target="_blank" rel="noopener noreferrer" aria-label="View My Portfolio" title="View My Portfolio">
            <ExternalLink /><span>View My Portfolio</span>
          </a>
        </nav>
        <button className="admin-logout" type="button" onClick={signOut} disabled={busy}><LogOut /> Sign out</button>
      </aside>

      <section className="admin-workspace">
        <header className="admin-workspace-header">
          <div><p className="eyebrow">Live administration</p><h1>{tabs.find(([id]) => id === tab)?.[1]}</h1></div>
          <a className="admin-header-portfolio" href={PUBLIC_PORTFOLIO_URL} target="_blank" rel="noopener noreferrer">
            <ExternalLink /> View My Portfolio
          </a>
          {success && <p className="admin-success" role="status"><CheckCircle2 /> {success}</p>}
          {error && <p className="admin-error" role="alert">{error}</p>}
        </header>

        {tab === 'overview' && (
          dashboard ? (
            <div className="admin-overview">
              <section className="admin-welcome-card">
                <div>
                  <p className="admin-breadcrumb">Workspace <span>/</span> Overview</p>
                  <p className="eyebrow">{greeting}, {admin?.name?.split(' ')[0] || 'administrator'}</p>
                  <h2>Your portfolio at a glance</h2>
                  <p>Manage your published work, review incoming messages, and keep your portfolio up to date.</p>
                </div>
                <time dateTime={DASHBOARD_RENDERED_AT.toISOString()}>
                  {DASHBOARD_DATE_FORMATTER.format(DASHBOARD_RENDERED_AT)}
                </time>
                {tabs.length > 1 && (
                  <div className="admin-quick-actions" aria-label="Quick actions">
                    {hasAdminPermission(admin, 'projects.manage') && <button className="button" type="button" onClick={() => selectTab('projects')}><Plus /> Add project</button>}
                    {hasAdminPermission(admin, 'skills.manage') && <button className="button button-secondary" type="button" onClick={() => selectTab('skills')}><Plus /> Add skill</button>}
                    {hasAdminPermission(admin, 'media.manage') && <button className="button button-secondary" type="button" onClick={() => selectTab('media')}><Upload /> Upload media</button>}
                    {canUpdateProfile && <button className="button button-secondary" type="button" onClick={() => selectTab('profile')}><Users /> Edit profile</button>}
                  </div>
                )}
              </section>

              <section className="admin-stat-grid" aria-label="Portfolio statistics">
                {statCards.map((item) => (
                  <article className="admin-stat" key={item.label}>
                    <span>{item.label}</span>
                    <strong>{item.value ?? 0}</strong>
                    {item.detail && <small>{item.detail}</small>}
                  </article>
                ))}
              </section>

              <div className="admin-overview-columns">
                <section className="admin-overview-card">
                  <div className="admin-card-heading">
                    <div><p className="eyebrow">Portfolio</p><h2>Published skills by category</h2></div>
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
                  ) : <p className="admin-empty-state">No active skill categories yet.</p>}
                </section>

                <section className="admin-overview-card">
                  <div className="admin-card-heading">
                    <div><p className="eyebrow">System</p><h2>Service health</h2></div>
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
                    <div><p className="eyebrow">Inbox</p><h2>Contact messages · last 6 months</h2></div>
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
                  ) : <p className="admin-empty-state">No contact message activity yet.</p>}
                </section>

                <section className="admin-overview-card">
                  <div className="admin-card-heading">
                    <div><p className="eyebrow">Growth</p><h2>Content added · last 6 months</h2></div>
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
                  ) : <p className="admin-empty-state">No recent content additions.</p>}
                </section>

                <section className="admin-overview-card">
                  <div className="admin-card-heading">
                    <div><p className="eyebrow">Audit log</p><h2>Recent administration activity</h2></div>
                  </div>
                  {dashboard.activity?.length ? (
                    <div className="admin-activity-list">
                      {dashboard.activity.map((item) => (
                        <article className="admin-activity-row" key={item.id}>
                          <span className="admin-activity-marker" aria-hidden="true" />
                          <div>
                            <strong>{item.action.replace(/[._]/g, ' ')}</strong>
                            <p>{item.entity_type || 'system'} · {item.actor || 'Administrator'}</p>
                          </div>
                          <time dateTime={item.created_at}>{formatAuditTimestamp(item.created_at)}</time>
                        </article>
                      ))}
                    </div>
                  ) : <p className="admin-empty-state">Administrative activity will appear here.</p>}
                </section>
              </div>
            </div>
          ) : error ? (
            <p className="admin-empty-state" role="status">Dashboard data is unavailable. Check the error above and retry.</p>
          ) : (
            <p className="admin-empty-state" role="status">Loading live dashboard data…</p>
          )
        )}

        {tab === 'security' && (
          <form className="admin-editor" onSubmit={changePassword}>
            <h2>Change admin password</h2>
            <p>Use a unique password of at least 20 characters and no more than 72 UTF-8 bytes. A password manager can generate and store it for you.</p>
            <label>Current password<input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label>
            <label>New password<input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={20} maxLength={72} required /></label>
            <label>Confirm new password<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={20} maxLength={72} required /></label>
            <button className="button" type="submit" disabled={busy}>Change password</button>
          </form>
        )}

        {tab === 'profile' && (
          <form className="admin-editor" onSubmit={saveProfile}>
            <fieldset className="admin-project-section">
              <legend>Profile image</legend>
              {media.find((item) => item.id === profile.profile_image_id)?.public_url && (
                <div className="admin-project-cover-frame">
                  <img
                    src={media.find((item) => item.id === profile.profile_image_id).public_url}
                    alt="Selected profile image"
                  />
                </div>
              )}
              <p className="admin-project-section-help">Choose an uploaded image from the Media Library. Upload new files there first.</p>
              {canUpdateProfile && <label>Profile image
                <select
                  value={profile.profile_image_id || ''}
                  onChange={(event) => setProfile({ ...profile, profile_image_id: event.target.value || null })}
                >
                  <option value="">No profile image</option>
                  {media.filter((item) => item.resource_type === 'image').map((item) => (
                    <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>
                  ))}
                </select>
              </label>}
            </fieldset>
            <label>Full name<input value={profile.full_name || ''} onChange={(event) => setProfile({ ...profile, full_name: event.target.value })} required readOnly={!canUpdateProfile} /></label>
            <label>Headline<input value={profile.headline?.en || ''} onChange={(event) => setProfile({ ...profile, headline: { en: event.target.value } })} readOnly={!canUpdateProfile} /></label>
            <label>Biography<textarea value={profile.biography?.en || ''} onChange={(event) => setProfile({ ...profile, biography: { en: event.target.value } })} readOnly={!canUpdateProfile} /></label>
            <div className="admin-editor-grid">
              <label>Location<input value={profile.location || ''} onChange={(event) => setProfile({ ...profile, location: event.target.value })} readOnly={!canUpdateProfile} /></label>
              <label>Email<input type="email" value={profile.contact_email || ''} onChange={(event) => setProfile({ ...profile, contact_email: event.target.value })} readOnly={!canUpdateProfile} /></label>
              <label>Phone<input value={profile.contact_phone || ''} onChange={(event) => setProfile({ ...profile, contact_phone: event.target.value })} readOnly={!canUpdateProfile} /></label>
            </div>
            {canUpdateProfile && <button className="button" type="submit" disabled={busy}>Save profile</button>}
          </form>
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

        {tab === 'projects' && (
          <div className="admin-projects-workspace">
            {projectFormVisible && <form ref={projectFormRef} className="admin-editor admin-cv-uploader" onSubmit={saveProject} aria-busy={busy}>
              <h2>Add project</h2>
              <div className="admin-editor-grid">
                <label>Title<input name="title" required maxLength="255" /></label>
                <label>Unique slug<input name="slug" required maxLength="300" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" title="Use lowercase letters, numbers, and hyphens." placeholder="taskflow-project" /></label>
                <label>Short description<textarea name="short_description" /></label>
                <label>Full description<textarea name="full_description" /></label>
                <label>Problem statement<textarea name="problem_statement" /></label>
                <label>Challenge<textarea name="challenge" /></label>
                <label>Solution<textarea name="solution" /></label>
                <label>My role and contributions<textarea name="role_contributions" /></label>
                <label>Main features<textarea name="main_features" placeholder={"One feature per line"} /></label>
                <label>Live demo URL<input name="live_url" type="url" /></label>
                <label>GitHub repository<input name="source_code_url" type="url" /></label>
                <label>Display order<input name="display_order" type="number" defaultValue="0" min="0" /></label>
                <label>SEO title<input name="seo_title" /></label>
                <label>SEO description<textarea name="seo_description" /></label>
              </div>
              {projectCategories.length > 0 && (
                <label>Project categories
                  <select name="category_ids" multiple size={Math.min(projectCategories.length, 5)}>
                    {projectCategories.map((category) => (
                      <option value={category.id} key={category.id}>{typeof category.name === 'string' ? category.name : category.name?.en}</option>
                    ))}
                  </select>
                </label>
              )}
              <label>Choose an existing cover image
                <select name="cover_image_id" defaultValue="">
                  <option value="">No existing image selected</option>
                  {media.filter((item) => item.resource_type === 'image').map((item) => (
                    <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>
                  ))}
                </select>
              </label>
              <label>Or upload a new cover image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setProjectCoverFile(event.target.files?.[0] || null)} /></label>
              <label>Project screenshots<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => setProjectScreenshotFiles(Array.from(event.target.files || []))} /></label>
              <label className="admin-checkbox"><input name="is_featured" type="checkbox" /> Featured project</label>
              <label className="admin-checkbox"><input name="is_published" type="checkbox" defaultChecked /> Publish project</label>
              <button className="button" type="submit" disabled={busy}>{busy ? 'Saving project…' : 'Save project'}</button>
            </form>}

            <div className="admin-table-card" ref={projectListRef}>
              <div className="admin-skill-table-heading">
                <div><h2>Projects</h2><p>Manage project details, publishing, cover images, screenshots and display order.</p></div>
                {!projectFormVisible && <button className="button" type="button" onClick={() => {
                  setProjectFormVisible(true)
                  setError('')
                  setSuccess('')
                  requestAnimationFrame(() => projectFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
                }}><Plus /> Add project</button>}
              </div>
              <label className="admin-skill-search"><Search /><input value={projectQuery} onChange={(event) => setProjectQuery(event.target.value)} placeholder="Search projects" /></label>
              {editingProjectId && (
                <form className="admin-editor admin-cv-edit admin-project-editor" onSubmit={saveProjectEdit} aria-busy={busy}>
                  <nav className="admin-project-breadcrumbs" aria-label="Breadcrumb">
                    <ol><li>Admin</li><li>Projects</li><li aria-current="page">Edit project</li></ol>
                  </nav>
                  <header className="admin-project-editor-heading">
                    <div><p className="eyebrow">Project workspace</p><h2>{skillText(editingProject?.title) || 'Edit project'}</h2><p>Update project details, relationships, cover art and publishing settings.</p></div>
                    <button className="button button-secondary" type="button" disabled={busy} onClick={() => {
                      setEditingProjectId(null)
                      setEditingProjectOriginal(null)
                      setProjectEditCoverFile(null)
                      setProjectEditCoverPreviewFile(null)
                      setError('')
                    }}>Close editor</button>
                  </header>

                  <div className="admin-project-sections">
                    <fieldset className="admin-project-section">
                      <legend>Basic information</legend>
                      <div className="admin-project-fields">
                        <label>Title<input value={projectDraft.title || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, title: event.target.value }))} required maxLength="255" /></label>
                        <label>Unique slug<input value={projectDraft.slug || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, slug: event.target.value }))} required maxLength="300" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" title="Use lowercase letters, numbers, and hyphens." /></label>
                        <label className="is-wide">Short description<textarea value={projectDraft.short_description || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, short_description: event.target.value }))} maxLength="1000" /></label>
                      </div>
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>Project description</legend>
                      <div className="admin-project-fields"><label className="is-wide">Full description<textarea value={projectDraft.full_description || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, full_description: event.target.value }))} /></label></div>
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>Problem and solution</legend>
                      <div className="admin-project-fields">
                        <label>Problem statement<textarea value={projectDraft.problem_statement || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, problem_statement: event.target.value }))} /></label>
                        <label>Challenge<textarea value={projectDraft.challenge || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, challenge: event.target.value }))} /></label>
                        <label className="is-wide">Solution<textarea value={projectDraft.solution || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, solution: event.target.value }))} /></label>
                      </div>
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>Role and contributions</legend>
                      <div className="admin-project-fields"><label className="is-wide">My role and contributions<textarea value={projectDraft.role_contributions || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, role_contributions: event.target.value }))} /></label></div>
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>Features</legend>
                      <div className="admin-project-fields"><label className="is-wide">Main features · one per line<textarea value={projectDraft.main_features || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, main_features: event.target.value }))} placeholder="Inventory tracking&#10;Sales reporting" /></label></div>
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>Categories and technologies</legend>
                      <div className="admin-project-fields">
                        {projectCategories.length > 0 ? (
                          <label>Project categories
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
                        ) : <p className="admin-project-empty-note">No project categories are available.</p>}
                        <label>Technologies · comma separated<input value={projectDraft.technologies || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, technologies: event.target.value }))} placeholder="React, Node.js, PostgreSQL" /></label>
                      </div>
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>Links and SEO</legend>
                      <div className="admin-project-fields">
                        <label>Live demo URL<input type="url" value={projectDraft.live_url || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, live_url: event.target.value }))} /></label>
                        <label>GitHub repository<input type="url" value={projectDraft.source_code_url || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, source_code_url: event.target.value }))} /></label>
                        <label>SEO title<input value={projectDraft.seo_title || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, seo_title: event.target.value }))} maxLength="255" /></label>
                        <label>SEO description<textarea value={projectDraft.seo_description || ''} onChange={(event) => setProjectDraft((draft) => ({ ...draft, seo_description: event.target.value }))} maxLength="500" /></label>
                      </div>
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>Cover image</legend>
                      <p className="admin-project-section-help">The current image remains active unless its replacement upload and project save both succeed.</p>
                      {!projectDraft.remove_cover_image && (projectEditCoverPreview || editingProject?.cover_url) && (
                        <div className="admin-project-cover-frame">
                          <img
                            className={projectEditCropPosition === 'none' ? 'is-contained' : 'is-cropped'}
                            src={projectEditCoverPreview
                              || media.find((item) => item.id === projectDraft.cover_image_id)?.public_url
                              || editingProject.cover_url}
                            alt={projectEditCoverPreview ? 'Selected cover image preview' : 'Current project cover'}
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
                        <label>Choose an existing cover image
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
                            <option value="">No cover image</option>
                            {media.filter((item) => item.resource_type === 'image').map((item) => (
                              <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>
                            ))}
                          </select>
                        </label>
                        <label>Replace cover image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
                          const file = event.target.files?.[0] || null
                          setProjectEditCoverFile(file)
                          setProjectEditCoverPreviewFile(file)
                          if (file) setProjectDraft((draft) => ({ ...draft, remove_cover_image: false }))
                          event.target.value = ''
                        }} /></label>
                        {projectDraft.remove_cover_image && <p className="admin-project-section-help">The cover reference will be removed when the project is saved.</p>}
                        <label>Crop and focal position
                          <select value={projectEditCropPosition} onChange={(event) => setProjectEditCropPosition(event.target.value)} disabled={!projectEditCoverFile}>
                            <option value="none">Keep original framing</option>
                            <option value="center">Wide crop · center</option>
                            <option value="north">Wide crop · top</option>
                            <option value="south">Wide crop · bottom</option>
                            <option value="west">Wide crop · left</option>
                            <option value="east">Wide crop · right</option>
                          </select>
                        </label>
                      </div>
                      {projectEditCoverFile && <p className="admin-project-section-help">{projectEditCoverFile.name} · {formatFileSize(projectEditCoverFile.size)} · Previewed locally; saved after project update.</p>}
                      {projectEditCoverUploadProgress !== null && <progress max="100" value={projectEditCoverUploadProgress} aria-label="Uploading project cover image">{projectEditCoverUploadProgress}%</progress>}
                    </fieldset>

                    <fieldset className="admin-project-section">
                      <legend>Publishing and display settings</legend>
                      <div className="admin-project-publish-settings">
                        <label>Display order<input type="number" min="0" step="1" value={projectDraft.display_order ?? 0} onChange={(event) => setProjectDraft((draft) => ({ ...draft, display_order: event.target.value }))} /></label>
                        <label className="admin-checkbox"><input type="checkbox" checked={projectDraft.is_featured} onChange={(event) => setProjectDraft((draft) => ({ ...draft, is_featured: event.target.checked }))} /> Featured project</label>
                        <label className="admin-checkbox"><input type="checkbox" checked={projectDraft.is_published} onChange={(event) => setProjectDraft((draft) => ({ ...draft, is_published: event.target.checked }))} /> Published on the public portfolio</label>
                      </div>
                    </fieldset>
                  </div>

                  <footer className="admin-project-savebar">
                    <p>Changes update the existing project record; no duplicate project will be created.</p>
                    <div className="admin-skill-form-actions">
                      <button className="button" type="submit" disabled={busy}>{busy ? 'Saving project…' : 'Save project changes'}</button>
                      <button className="button button-secondary" type="button" disabled={busy} onClick={() => {
                        setEditingProjectId(null)
                        setEditingProjectOriginal(null)
                        setProjectEditCoverFile(null)
                        setProjectEditCoverPreviewFile(null)
                        requestAnimationFrame(() => projectListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
                      }}>Cancel</button>
                    </div>
                  </footer>
                </form>
              )}
              {projects
                .filter((project) => !projectQuery.trim() || JSON.stringify(project).toLowerCase().includes(projectQuery.trim().toLowerCase()))
                .map((project) => (
                  <div className="admin-cv-row" key={project.id}>
                    <div className="admin-cv-details">
                      <strong>{project.title?.en || project.title}</strong>
                      <span>{project.status} · {project.is_published ? 'Published' : 'Draft'}</span>
                      {(project.media || []).length > 0 && <small>{project.media.length} screenshot{project.media.length === 1 ? '' : 's'}</small>}
                    </div>
                    <div className="admin-cv-actions">
                      <button type="button" className="icon-button" aria-label={`Edit ${project.title?.en || project.title}`} onClick={() => startProjectEdit(project)}><Pencil /></button>
                      <button type="button" className="icon-button" aria-label={`${project.is_published ? 'Unpublish' : 'Publish'} ${project.title?.en || project.title}`} onClick={() => toggleProjectPublication(project)}>{project.is_published ? <EyeOff /> : <Eye />}</button>
                      <button type="button" className="icon-button" aria-label={`Delete ${project.title?.en || project.title}`} onClick={() => deleteProject(project.id)}><Trash2 /></button>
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

                    {tab === 'certifications' && (
                      <div className="admin-cv-layout">
                        <form className="admin-editor admin-cv-uploader" onSubmit={saveCertification}>
                          <h2>Add certification</h2>
                          <div className="admin-editor-grid">
                            <label>Certificate title<input name="name" required /></label>
                            <label>Unique slug<input name="slug" placeholder="full-stack-development" /></label>
                            <label>Issuing organization<input name="issuing_organization" /></label>
                            <label>Recipient name<input name="recipient_name" /></label>
                            <label>Credential ID<input name="credential_id" /></label>
                            <label>Verification URL<input name="credential_url" type="url" /></label>
                            <label>Issue date<input name="issue_date" type="date" /></label>
                            <label>Expiry date<input name="expiry_date" type="date" /></label>
                            <label>Description<textarea name="description" /></label>
                            <label>Learning outcomes<textarea name="learning_outcomes" placeholder="One outcome per line" /></label>
                            <label>Skills gained<textarea name="skills_gained" placeholder="One skill per line" /></label>
                            <label>Display order<input name="display_order" type="number" min="0" defaultValue="0" /></label>
                          </div>
                          <label>Certificate image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setCertificateImageFile(event.target.files?.[0] || null)} /></label>
                          <label>Or select an existing certificate image
                            <select name="image_media_id" defaultValue="">
                              <option value="">No image selected</option>
                              {media.filter((item) => item.resource_type === 'image').map((item) => (
                                <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>
                              ))}
                            </select>
                          </label>
                          <label>Certificate PDF<input type="file" accept="application/pdf,.pdf" onChange={(event) => setCertificatePdfFile(event.target.files?.[0] || null)} /></label>
                          <label>Or select an existing certificate PDF
                            <select name="pdf_media_id" defaultValue="">
                              <option value="">No PDF selected</option>
                              {media.filter((item) => mediaHasVerifiedPdfDelivery(item)).map((item) => (
                                <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>
                              ))}
                            </select>
                          </label>
                          <label className="admin-checkbox"><input name="is_featured" type="checkbox" /> Featured certificate</label>
                          <label className="admin-checkbox"><input name="is_published" type="checkbox" defaultChecked /> Publish certificate</label>
                          <button className="button" type="submit" disabled={busy}>Save certification</button>
                        </form>

                        <div className="admin-table-card">
                          <div className="admin-skill-table-heading">
                            <div><h2>Certifications</h2><p>Manage certificate details, media, credentials and publishing.</p></div>
                            <span className="admin-skill-count">{certifications.length} certificates</span>
                          </div>
                          <label className="admin-skill-search"><Search /><input value={certQuery} onChange={(event) => setCertQuery(event.target.value)} placeholder="Search certifications" /></label>
                          {editingCertificationId && (
                            <form className="admin-editor admin-cv-edit" onSubmit={saveCertificationEdit}>
                              <h3>Edit certification</h3>
                              <div className="admin-editor-grid">
                                <label>Certificate title<input value={certificationDraft.name || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, name: event.target.value }))} /></label>
                                <label>Unique slug<input value={certificationDraft.slug || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, slug: event.target.value }))} /></label>
                                <label>Issuing organization<input value={certificationDraft.issuing_organization || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, issuing_organization: event.target.value }))} /></label>
                                <label>Recipient name<input value={certificationDraft.recipient_name || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, recipient_name: event.target.value }))} /></label>
                                <label>Credential ID<input value={certificationDraft.credential_id || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, credential_id: event.target.value }))} /></label>
                                <label>Verification URL<input type="url" value={certificationDraft.credential_url || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, credential_url: event.target.value }))} /></label>
                                <label>Issue date<input type="date" value={certificationDraft.issue_date || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, issue_date: event.target.value }))} /></label>
                                <label>Expiry date<input type="date" value={certificationDraft.expiry_date || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, expiry_date: event.target.value }))} /></label>
                                <label>Description<textarea value={certificationDraft.description || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, description: event.target.value }))} /></label>
                                <label>Learning outcomes<textarea value={certificationDraft.learning_outcomes || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, learning_outcomes: event.target.value }))} /></label>
                                <label>Skills gained<textarea value={certificationDraft.skills_gained || ''} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, skills_gained: event.target.value }))} /></label>
                                <label>Display order<input type="number" min="0" value={certificationDraft.display_order ?? 0} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, display_order: event.target.value }))} /></label>
                              </div>
                              <label>Choose certificate image from Media Library
                                <select
                                  value={certificationDraft.clear_certificate_image ? '' : certificationDraft.image_media_id || ''}
                                  onChange={(event) => setCertificationDraft((draft) => ({
                                    ...draft,
                                    image_media_id: event.target.value || null,
                                    clear_certificate_image: !event.target.value,
                                  }))}
                                >
                                  <option value="">No certificate image</option>
                                  {media.filter((item) => item.resource_type === 'image').map((item) => (
                                    <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>
                                  ))}
                                </select>
                              </label>
                              <label>Or upload a replacement certificate image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
                                const file = event.target.files?.[0] || null
                                setCertificateImageFile(file)
                                if (file) setCertificationDraft((draft) => ({ ...draft, clear_certificate_image: false }))
                                event.target.value = ''
                              }} /></label>
                              {certificationDraft.clear_certificate_image && <p className="admin-project-section-help">The certificate image reference will be removed when saved.</p>}
                              <label>Choose certificate PDF from Media Library
                                <select
                                  value={certificationDraft.clear_certificate_pdf ? '' : certificationDraft.pdf_media_id || ''}
                                  onChange={(event) => setCertificationDraft((draft) => ({
                                    ...draft,
                                    pdf_media_id: event.target.value || null,
                                    clear_certificate_pdf: !event.target.value,
                                  }))}
                                >
                                  <option value="">No certificate PDF</option>
                                  {media.filter((item) => mediaHasVerifiedPdfDelivery(item)).map((item) => (
                                    <option value={item.id} key={item.id}>{item.original_name || item.file_name}</option>
                                  ))}
                                </select>
                              </label>
                              <label>Or upload a replacement certificate PDF<input type="file" accept="application/pdf,.pdf" onChange={(event) => {
                                const file = event.target.files?.[0] || null
                                setCertificatePdfFile(file)
                                if (file) setCertificationDraft((draft) => ({ ...draft, clear_certificate_pdf: false }))
                                event.target.value = ''
                              }} /></label>
                              {certificationDraft.clear_certificate_pdf && <p className="admin-project-section-help">The certificate PDF reference will be removed when saved.</p>}
                              <label className="admin-checkbox"><input type="checkbox" checked={certificationDraft.is_featured} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, is_featured: event.target.checked }))} /> Featured</label>
                              <label className="admin-checkbox"><input type="checkbox" checked={certificationDraft.is_published} onChange={(event) => setCertificationDraft((draft) => ({ ...draft, is_published: event.target.checked }))} /> Published</label>
                              <div className="admin-skill-form-actions"><button className="button" type="submit" disabled={busy}>Save certification</button><button className="button button-secondary" type="button" onClick={() => setEditingCertificationId(null)}>Cancel</button></div>
                            </form>
                          )}
                          {certifications
                            .filter((certification) => !certQuery.trim() || JSON.stringify(certification).toLowerCase().includes(certQuery.trim().toLowerCase()))
                            .map((certification) => (
                              <div className="admin-cv-row" key={certification.id}>
                                <div className="admin-cv-details">
                                  <strong>{certification.name?.en || certification.name}</strong>
                                  <span>{certification.issuing_organization || 'Issuing organization not set'} · {certification.is_published ? 'Published' : 'Draft'}</span>
                                </div>
                                <div className="admin-cv-actions">
                                  <button type="button" className="icon-button" aria-label={`Edit ${certification.name?.en || certification.name}`} onClick={() => startCertificationEdit(certification)}><Pencil /></button>
                                  <button type="button" className="icon-button" aria-label={`${certification.is_published ? 'Unpublish' : 'Publish'} ${certification.name?.en || certification.name}`} onClick={() => toggleCertificationPublication(certification)}>{certification.is_published ? <EyeOff /> : <Eye />}</button>
                                  <button type="button" className="icon-button" aria-label={`Delete ${certification.name?.en || certification.name}`} onClick={() => deleteCertification(certification)}><Trash2 /></button>
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
            </div>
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
                        {resume.description && <p>{resume.description}</p>}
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
                  {skillText(previewScreenshot.media.description) && <p>{skillText(previewScreenshot.media.description)}</p>}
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
