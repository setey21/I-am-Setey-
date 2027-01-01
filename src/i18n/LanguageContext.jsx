import { useEffect, useMemo, useState } from 'react'
import { translations } from '../data/translations'
import { pageTranslations } from '../data/pageTranslations'
import { getInitialLanguage, LanguageContext, persistLanguage } from './language'

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(getInitialLanguage)

  useEffect(() => {
    persistLanguage(language)
    document.documentElement.lang = language
  }, [language])

  const value = useMemo(() => ({
    language,
    setLanguage,
    t: {
      ...(translations[language] || translations.en),
      pages: pageTranslations[language] || pageTranslations.en,
    },
  }), [language])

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
