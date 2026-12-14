import { Link } from 'react-router-dom'
import AdminBroadcastLink from './AdminBroadcastLink.jsx'
import { copy } from '../i18n/copy.jsx'

const logoSrc = `${import.meta.env.BASE_URL}logo02_muxarro.png`

export function Wordmark({ language, to = '/', href }) {
  const t = copy[language]
  const content = (
    <>
      <img className="wordmark-logo" src={logoSrc} alt="" />
      <span className="wordmark-text">{t.projectName}<span className="wordmark-period">.</span></span>
    </>
  )

  return href
    ? <a className="wordmark" href={href} aria-label={t.homeLabel}>{content}</a>
    : <Link className="wordmark" to={to} aria-label={t.homeLabel}>{content}</Link>
}

export function LanguageSwitch({ language, setLanguage }) {
  return (
    <div className="language-switch" role="group" aria-label={copy[language].languageLabel}>
      <button type="button" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
      <button type="button" aria-pressed={language === 'pt'} onClick={() => setLanguage('pt')}>PT</button>
    </div>
  )
}

export function SiteHeader({ language, className = '', homeHref, children }) {
  return (
    <header className={`site-header ${className}`.trim()}>
      <Wordmark language={language} href={homeHref} />
      {children}
    </header>
  )
}

export function HeaderTools({ language, setLanguage, children }) {
  return (
    <div className="header-tools">
      <AdminBroadcastLink language={language} />
      {setLanguage && <LanguageSwitch language={language} setLanguage={setLanguage} />}
      {children}
    </div>
  )
}

export { logoSrc }
