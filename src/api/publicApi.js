import { certificationDeliveryPath } from '../utils/certificationManagement.js'

const API_BASE = (
  import.meta.env.VITE_API_BASE_URL
  || (import.meta.env.DEV ? 'http://localhost:4000/api/v1' : '')
).replace(/\/+$/, '')

async function request(path, options = {}) {
  if (!API_BASE) {
    throw new Error('Public API is not configured. Set VITE_API_BASE_URL to the deployed backend API URL.')
  }

  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: { Accept: 'application/json', ...options.headers },
    ...options,
  })

  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    throw new Error('The public API returned an unsupported response.')
  }

  const payload = await response.json()
  if (!response.ok) {
    throw new Error(payload.error || 'The public API request failed.')
  }
  return payload
}

export const publicApi = {
  contact: (body) => request('/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  content: (language = 'en') => request(`/public/profile?language=${encodeURIComponent(language)}`),
  profile: (language = 'en') => request(`/public/profile?language=${encodeURIComponent(language)}`),
  settings: (language = 'en') => request(`/public/settings?language=${encodeURIComponent(language)}`),
  navigation: () => request('/public/navigation'),
  socialLinks: () => request('/public/social-links'),
  pageSections: (language = 'en') => request(`/public/page-sections?language=${encodeURIComponent(language)}`),
  skills: (params = {}) => {
    const query = new URLSearchParams(params).toString()
    return request(`/public/skills${query ? `?${query}` : ''}`)
  },
  skillCategories: () => request('/public/skill-categories'),
  projects: (params = {}) => {
    const query = new URLSearchParams(params).toString()
    return request(`/public/projects${query ? `?${query}` : ''}`, { cache: 'no-store' })
  },
  videos: () => request('/public/videos', { cache: 'no-store' }),
  project: (slug, language = 'en') => request(`/public/projects/${encodeURIComponent(slug)}?language=${encodeURIComponent(language)}`, { cache: 'no-store' }),
  education: (language = 'en') => request(`/public/education?language=${encodeURIComponent(language)}`),
  experience: (language = 'en') => request(`/public/experience?language=${encodeURIComponent(language)}`),
  certifications: (language = 'en') => request(`/public/certifications?language=${encodeURIComponent(language)}`),
  certification: (slug, language = 'en') => request(`/public/certifications/${encodeURIComponent(slug)}?language=${encodeURIComponent(language)}`),
  certificationDeliveryUrl: (slug, action) => {
    if (!API_BASE) throw new Error('Public API is not configured.')
    return `${API_BASE}${certificationDeliveryPath(slug, action)}`
  },
  services: (params = {}) => {
    const query = new URLSearchParams(params).toString()
    return request(`/public/services${query ? `?${query}` : ''}`)
  },
  testimonials: (language = 'en') => request(`/public/testimonials?language=${encodeURIComponent(language)}`),
  blog: (params = {}) => {
    const query = new URLSearchParams(params).toString()
    return request(`/public/blog${query ? `?${query}` : ''}`)
  },
  article: (slug, language = 'en') => request(`/public/blog/${encodeURIComponent(slug)}?language=${encodeURIComponent(language)}`),
  resume: (language = 'en') => request(`/public/resume?language=${encodeURIComponent(language)}`),
  resumes: () => request('/public/resumes'),
  resumeDownloadUrl: (id, preview = false) => {
    if (!API_BASE) {
      throw new Error('Public API is not configured. Set VITE_API_BASE_URL to the deployed backend API URL.')
    }
    const action = preview ? 'preview' : 'download'
    return `${API_BASE}/public/resumes/${encodeURIComponent(id)}/${action}`
  },
  animations: () => request('/public/animations'),
}
