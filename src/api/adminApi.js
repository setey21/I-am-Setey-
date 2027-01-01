const API_BASE = '/api/v1'

const contentMutationPath = /^\/admin\/(profile|settings|skill|project|education|experience|certification|service|testimonial|blog|social|resume)|^\/media\/[^/]+/
const sessionErrors = new Set(['Authentication required.', 'Session is invalid or expired.'])

function redirectForExpiredSession(path, status, payload) {
  if (path === '/auth/session'
    || status !== 401
    || !sessionErrors.has(payload?.error)
    || typeof window === 'undefined') return
  const locationPath = window.location.pathname
  if (locationPath.startsWith('/admin') && locationPath !== '/admin/login') {
    window.location.replace('/admin/login')
  }
}

function announceContentChange() {
  if (typeof BroadcastChannel === 'undefined') return
  const channel = new BroadcastChannel('sbh-portfolio-content')
  channel.postMessage({ type: 'published-content-updated' })
  channel.close()
}

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: 'include',
      headers: { Accept: 'application/json', ...options.headers },
      ...options,
    })
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('Could not reach the admin API. Check that the frontend proxy and backend are available.')
    }
    throw error
  }

  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json') ? await response.json() : {}
  if (!response.ok) {
    redirectForExpiredSession(path, response.status, payload)
    const error = new Error(payload.error || 'The backend request failed.')
    error.status = response.status
    error.payload = payload
    throw error
  }
  const method = (options.method || 'GET').toUpperCase()
  if (method !== 'GET' && contentMutationPath.test(path)) announceContentChange()
  return payload
}

function uploadRequest(path, form, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_BASE}${path}`)
    xhr.withCredentials = true
    xhr.setRequestHeader('Accept', 'application/json')
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100))
      }
    })
    xhr.addEventListener('error', () => {
      reject(new Error('Network error; retry the upload after checking your connection.'))
    })
    xhr.addEventListener('load', () => {
      let payload
      try {
        payload = JSON.parse(xhr.responseText)
      } catch {
        reject(new Error('The admin API returned an invalid upload response.'))
        return
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        redirectForExpiredSession(path, xhr.status, payload)
        const error = new Error(payload.error || 'The media upload could not be completed.')
        error.status = xhr.status
        error.payload = payload
        reject(error)
        return
      }
      announceContentChange()
      resolve(payload)
    })
    xhr.send(form)
  })
}

export const adminApi = {
  login: (email, password) => request('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }),
  forgotPassword: (email) => request('/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  }),
  resetPassword: (token, newPassword) => request('/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, newPassword }),
  }),
  session: () => request('/auth/session'),
  status: () => request('/auth/status'),
  logout: () => request('/auth/logout', { method: 'POST' }),
  password: (currentPassword, newPassword) => request('/auth/password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newPassword }),
  }),
  dashboard: () => request('/admin/dashboard'),
  profile: () => request('/admin/profile'),
  updateProfile: (body) => request('/admin/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  skillCategories: () => request('/admin/skill-categories'),
  createSkillCategory: (body) => request('/admin/skill-categories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  skills: () => request('/admin/skills'),
  createSkill: (body) => request('/admin/skills', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  updateSkill: (id, body) => request(`/admin/skills/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  deleteSkill: (id) => request(`/admin/skills/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  projectCategories: () => request('/admin/project-categories'),
  projects: () => request('/admin/projects'),
  saveProject: (body) => request('/admin/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  updateProject: (id, body) => request(`/admin/projects/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  deleteProject: (id) => request(`/admin/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  addProjectMedia: (id, body) => request(`/admin/projects/${encodeURIComponent(id)}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  reorderProjectMedia: (id, items) => request(`/admin/projects/${encodeURIComponent(id)}/media/reorder`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  }),
  deleteProjectMedia: (projectId, mediaRowId) => request(
    `/admin/projects/${encodeURIComponent(projectId)}/media/${encodeURIComponent(mediaRowId)}`,
    { method: 'DELETE' },
  ),
  updateProjectMedia: (projectId, mediaRowId, body) => request(
    `/admin/projects/${encodeURIComponent(projectId)}/media/${encodeURIComponent(mediaRowId)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
  ),
  updateProjectTechnologies: (id, items) => request(`/admin/projects/${encodeURIComponent(id)}/technologies`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  }),
  education: () => request('/admin/education'),
  createEducation: (body) => request('/admin/education', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  updateEducation: (id, body) => request(`/admin/education/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  deleteEducation: (id) => request(`/admin/education/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  experience: () => request('/admin/experience'),
  createExperience: (body) => request('/admin/experience', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  updateExperience: (id, body) => request(`/admin/experience/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  deleteExperience: (id) => request(`/admin/experience/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  settings: () => request('/admin/settings'),
  updateSetting: (key, value) => request(`/admin/settings/${encodeURIComponent(key)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ value }),
  }),
  contactMessages: (search = '', status = 'all', page = 1) => request(
    `/admin/contact-messages?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}&page=${page}`,
  ),
  updateContactMessageStatus: (id, status) => request(`/admin/contact-messages/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  }),
  certifications: () => request('/admin/certifications'),
  certificationPdfPreviewUrl: (mediaId) => (
    mediaId
      ? `${API_BASE}/admin/certifications/media/${encodeURIComponent(mediaId)}/preview`
      : null
  ),
  createCertification: (body) => request('/admin/certifications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  updateCertification: (id, body) => request(`/admin/certifications/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  deleteCertification: (id) => request(`/admin/certifications/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  services: () => request('/admin/services'),
  createService: (body) => request('/admin/services', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  updateService: (id, body) => request(`/admin/services/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  deleteService: (id) => request(`/admin/services/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  blog: () => request('/admin/blog'),
  blogCategories: () => request('/admin/blog-categories'),
  createBlogPost: (body) => request('/admin/blog', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  updateBlogPost: (id, body) => request(`/admin/blog/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  deleteBlogPost: (id) => request(`/admin/blog/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  testimonials: () => request('/admin/testimonials'),
  createTestimonial: (body) => request('/admin/testimonials', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  updateTestimonial: (id, body) => request(`/admin/testimonials/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  deleteTestimonial: (id) => request(`/admin/testimonials/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  media: (search = '') => request(`/media${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  uploadMedia: async (file, folder, altText, onProgress, projectId, cropPosition) => {
    const form = new FormData()
    form.append('file', file)
    form.append('folder', folder)
    form.append('alt_text', altText || '')
    if (projectId) form.append('project_id', projectId)
    if (cropPosition) form.append('crop_position', cropPosition)
    return uploadRequest('/media', form, onProgress)
  },
  resumes: () => request('/admin/resumes'),
  publishResume: (body) => request('/admin/resumes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  updateResume: (id, body) => request(`/admin/resumes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  deleteResume: (id) => request(`/admin/resumes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  deleteMedia: (id) => request(`/media/${id}`, { method: 'DELETE' }),
  mediaReferences: (id) => request(`/media/${encodeURIComponent(id)}/references`),
  setMediaPublication: (id, isPublished) => request(`/media/${encodeURIComponent(id)}/publication`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_published: isPublished }),
  }),
  updateVideoDetails: (id, body) => request(`/media/${encodeURIComponent(id)}/details`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  replaceMedia: (id, file, altText, onProgress) => {
    const form = new FormData()
    form.append('file', file)
    form.append('alt_text', altText || '')
    return uploadRequest(`/media/${encodeURIComponent(id)}/replace`, form, onProgress)
  },
  notifications: (unread = false) => request(`/notifications${unread ? '?unread=true' : ''}`),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: 'POST' }),
  readAllNotifications: () => request('/notifications/read-all', { method: 'POST' }),
  conversations: () => request('/conversations'),
  createConversation: (subject) => request('/conversations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subject }),
  }),
  conversationMessages: (id) => request(`/conversations/${id}/messages`),
  sendConversationMessage: (id, message_body) => request(`/conversations/${id}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message_body }),
  }),
}
