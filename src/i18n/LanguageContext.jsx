import { useCallback, useEffect, useMemo, useState } from 'react'
import { translations } from '../data/translations'
import { pageTranslations } from '../data/pageTranslations'
import { getInitialLanguage, LanguageContext, persistLanguage, supportedLanguages } from './language'

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(getInitialLanguage)
  const setLanguage = useCallback((nextLanguage) => {
    if (supportedLanguages.includes(nextLanguage)) setLanguageState(nextLanguage)
  }, [])

  useEffect(() => {
    persistLanguage(language)
    document.documentElement.lang = language
    document.documentElement.dataset.language = language
  }, [language])

  useEffect(() => {
    const syncLanguage = (event) => {
      if (event.key !== 'language') return
      setLanguageState(supportedLanguages.includes(event.newValue) ? event.newValue : 'en')
    }
    window.addEventListener('storage', syncLanguage)
    return () => window.removeEventListener('storage', syncLanguage)
  }, [])

  const value = useMemo(() => ({
    language,
    setLanguage,
    t: {
      ...translations[language],
      pages: pageTranslations[language],
    },
  }), [language, setLanguage])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function LanguageSelector({ language, setLanguage, labels, className = 'language-switch' }) {
  const ariaLabel = labels.selectLanguage || labels.label
  return (
    <label className={className}>
      <select aria-label={ariaLabel} value={language} onChange={(event) => setLanguage(event.target.value)}>
        <option value="en">{labels.english}</option>
        <option value="am">{labels.amharic}</option>
        <option value="ti">{labels.tigrinya}</option>
        <option value="om">{labels.oromo}</option>
      </select>
    </label>
  )
}
