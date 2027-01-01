const adminTabPermissions = {
  overview: 'dashboard.view',
  profile: 'profile.view',
  skills: 'skills.manage',
  projects: 'projects.manage',
  services: 'services.manage',
  education: 'education.manage',
  experience: 'experience.manage',
  certifications: 'certifications.manage',
  blog: 'blog.manage',
  testimonials: 'testimonials.manage',
  media: 'media.manage',
  contacts: 'contact.manage',
  notifications: 'notifications.manage',
  messages: 'messaging.manage',
  cv: 'media.manage',
  settings: 'settings.manage',
}

export function hasAdminPermission(admin, permission) {
  return admin?.permissions?.includes('*') === true
    || admin?.permissions?.includes(permission) === true
}

export function canViewAdminTab(admin, tab) {
  if (tab === 'security') return Boolean(admin)
  if (tab === 'profile') {
    return hasAdminPermission(admin, 'profile.view')
      || hasAdminPermission(admin, 'profile.update')
  }
  const permission = adminTabPermissions[tab]
  return permission ? hasAdminPermission(admin, permission) : false
}

export function firstAllowedAdminTab(admin) {
  return [
    'overview',
    'profile',
    'skills',
    'projects',
    'services',
    'education',
    'experience',
    'certifications',
    'blog',
    'testimonials',
    'media',
    'contacts',
    'notifications',
    'messages',
    'cv',
    'settings',
    'security',
  ].find((tab) => canViewAdminTab(admin, tab)) || 'security'
}
