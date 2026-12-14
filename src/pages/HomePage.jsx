import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Countdown from '../components/Countdown.jsx'
import { HeaderTools, SiteHeader, logoSrc } from '../components/SiteChrome.jsx'
import { eventMapUrl, instagramUrl, voteDate } from '../campaign.js'
import { copy } from '../i18n/copy.jsx'

function HomePage() {
  const [language, setLanguage] = useState('pt')
  const [copied, setCopied] = useState(false)
  const t = copy[language]

  useEffect(() => {
    document.documentElement.lang = language === 'pt' ? 'pt-PT' : 'en'
    document.title = t.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.description)
  }, [language, t.description, t.title])

  async function shareCampaign() {
    const shareData = {
      title: t.shareTitle,
      text: t.shareText,
      url: window.location.href,
    }

    if (navigator.share) {
      await navigator.share(shareData)
      return
    }

    await navigator.clipboard.writeText(shareData.url)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2400)
  }

  return (
    <main className="home-page" id="home">
      <SiteHeader language={language} homeHref="#home">
        <nav aria-label={t.navigationLabel}>
          <a href="#why">{t.whyNav}</a>
          <a href="#action">{t.actionNav}</a>
        </nav>
        <HeaderTools language={language} setLanguage={setLanguage}>
          <Link className="header-link" to="/learn-more">{t.learnMore}</Link>
        </HeaderTools>
      </SiteHeader>

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-message">
          <p className="hero-brand">{t.heroBrand}</p>
          <div>
            <h1 id="hero-title">{t.heroTitle}<small>{t.heroPlace}</small></h1>
            <p className="hero-lead">{t.heroLead}</p>
          </div>
        </div>

        <div className="hero-event">
          <Countdown target={voteDate} label={t.countdownLabel} units={t.countdownUnits}>
            <p className="hero-event-label">{t.voteLabel}</p>
          </Countdown>
          <div className="ticket">
            <div className="ticket-day">{t.eventDay}</div>
            <div className="ticket-time">{t.eventTime}</div>
            <hr />
            <div className="ticket-place">{t.eventPlace}</div>
            <div className="ticket-why">{t.eventWhy}</div>
          </div>
          <a className="hero-go" href={eventMapUrl} target="_blank" rel="noopener noreferrer">
            {t.eventCta} <span aria-hidden="true">→</span>
          </a>
        </div>
      </section>

      <div className="wrap case-section" id="why">
        <header className="case-top">
          <img src={logoSrc} alt={t.projectName} />
          <p>{t.placeLine}</p>
        </header>

        <section className="manifesto" aria-label={t.stamp}>
          <div>
            <p className="stamp"><i aria-hidden="true">STOP</i> {t.stamp}</p>
            <h2>{t.manifestoTitle}</h2>
          </div>
          <aside>
            {t.manifestoCopy.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          </aside>
        </section>

        <section className="arguments" aria-label={t.argumentsLabel}>
          {t.arguments.map((argument, index) => (
            <article className="argument" key={argument.id}>
              <span className="argument-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <h3>{argument.title}</h3>
              <p>{argument.text}</p>
            </article>
          ))}
        </section>

        <ul className="facts" aria-label={t.factsLabel}>
          {t.facts.map((fact) => (
            <li key={fact.id}><b>{fact.value}</b><span>{fact.label}</span></li>
          ))}
        </ul>
      </div>

      <section className="share-section" id="action" aria-labelledby="share-title">
        <div className="wrap">
          <h2 id="share-title">{t.shareHeading}</h2>
          <p>{t.shareCopy}</p>
          <div className="share-buttons">
            <button className="button button-coral" type="button" onClick={shareCampaign}>
              {copied ? t.copied : t.share}
            </button>
            <Link className="button button-newsletter" to="/newsletter-subscribe">{t.newsletter}</Link>
            <a className="button button-newsletter" href={instagramUrl} target="_blank" rel="noopener noreferrer">
              {t.instagram}
            </a>
          </div>
          <p className="share-tags">{t.shareTags}</p>
        </div>
      </section>

      <footer className="site-footer">
        <a className="footer-mark" href="#home" aria-label={t.homeLabel}>
          <img className="wordmark-logo" src={logoSrc} alt="" />
        </a>
        <p>{t.footerTagline}</p>
        <Link to="/learn-more">{t.learnMore}</Link>
        <Link className="account-login-link" to="/login">{t.accountLogin}</Link>
        <a href="#home">{t.backToTop} ↑</a>
      </footer>
    </main>
  )
}

export default HomePage
