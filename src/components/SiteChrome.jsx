import { Link } from 'react-router-dom'
import AdminBroadcastLink from './AdminBroadcastLink.jsx'
import { copy } from '../i18n/copy.jsx'

const logoSrc = `${import.meta.env.BASE_URL}logo02_muxarro.png`

/** Red octagon with a white rim. Used in the header, the arguments and the footer. */
export function Octagon({ children = 'STOP', className = '' }) {
  return <span className={`octagon ${className}`.trim()} aria-hidden="true">{children}</span>
}

export function Wordmark({ language, to = '/', href }) {
  const t = copy[language]
  const content = (
    <>
      <Octagon />
      <span className="wordmark-text">{t.brandName}<span className="wordmark-period">.</span></span>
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

/** Footer emblem (stop sign over MEGARESORT / SANTO ISIDORO) with a row of links underneath. */
export function SiteFooter({ language, homeHref, children }) {
  const t = copy[language]
  const emblem = (
    <>
      <Octagon />
      <span className="emblem-title" aria-hidden="true">Megaresort</span>
      <span className="emblem-sub" aria-hidden="true">Santo Isidoro</span>
    </>
  )

  return (
    <footer className="site-footer">
      {homeHref
        ? <a className="emblem" href={homeHref} aria-label={t.homeLabel}>{emblem}</a>
        : <Link className="emblem" to="/" aria-label={t.homeLabel}>{emblem}</Link>}
      <p className="footer-tagline">{t.footerTagline}</p>
      <nav className="footer-links" aria-label={t.navigationLabel}>{children}</nav>
    </footer>
  )
}

export { logoSrc }
