import { createContext, useContext } from 'react'

export const LanguageContext = createContext(null)
export const supportedLanguages = ['en', 'am', 'ti', 'om']

export function getInitialLanguage(storage) {
  try {
    const savedLanguage = (storage || globalThis.localStorage).getItem('language')
    return supportedLanguages.includes(savedLanguage) ? savedLanguage : 'en'
  } catch {
    return 'en'
  }
}

export function persistLanguage(language, storage) {
  if (!supportedLanguages.includes(language)) return false
  try {
    (storage || globalThis.localStorage).setItem('language', language)
    return true
  } catch {
    return false
  }
}

export function useLanguage() {
  const value = useContext(LanguageContext)
  if (!value) throw new Error('useLanguage must be used within a LanguageProvider.')
  return value
}
