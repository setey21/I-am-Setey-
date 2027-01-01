export const THEME_STORAGE_KEY = 'theme'

export function normalizeTheme(value) {
  return value === 'dark' ? 'dark' : 'light'
}

export function getInitialTheme(storage) {
  try {
    const savedTheme = (storage || globalThis.localStorage).getItem(THEME_STORAGE_KEY)
    return savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : 'light'
  } catch {
    return 'light'
  }
}

export function persistTheme(theme, storage) {
  try {
    const preferenceStorage = storage || globalThis.localStorage
    preferenceStorage.setItem(THEME_STORAGE_KEY, normalizeTheme(theme))
    return true
  } catch {
    return false
  }
}

export function applyTheme(theme, root = globalThis.document?.documentElement) {
  const selectedTheme = normalizeTheme(theme)
  if (!root) return selectedTheme

  root.dataset.theme = selectedTheme
  root.classList.toggle('dark', selectedTheme === 'dark')
  root.ownerDocument?.querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', selectedTheme === 'dark' ? '#1F2022' : '#FFFFFF')
  return selectedTheme
}
