import { createContext, useContext } from 'react'

export const LANGUAGE_KEY = 'muxarro.language'
export const LanguageContext = createContext(null)

/** The site language ('pt' or 'en') and its setter, shared by every page. */
export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('useLanguage must be used within a LanguageProvider.')
  return context
}
