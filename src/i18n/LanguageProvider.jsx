import { useCallback, useEffect, useMemo, useState } from 'react'
import { LANGUAGE_KEY, LanguageContext } from './useLanguage.js'

const LANGUAGES = ['pt', 'en']

/** The saved choice, else the browser language; Portuguese unless the browser asks for English. */
function initialLanguage() {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY)
    if (LANGUAGES.includes(saved)) return saved
  } catch {
    // Storage can be blocked (private mode, strict cookie settings).
  }
  return navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'pt'
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(initialLanguage)

  const setLanguage = useCallback((next) => {
    if (!LANGUAGES.includes(next)) return
    setLanguageState(next)
    try {
      localStorage.setItem(LANGUAGE_KEY, next)
    } catch {
      // Not saved; the choice still holds until the tab closes.
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = language === 'pt' ? 'pt-PT' : 'en'
  }, [language])

  const value = useMemo(() => ({ language, setLanguage }), [language, setLanguage])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
