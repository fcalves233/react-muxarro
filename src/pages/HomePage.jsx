import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Countdown from '../components/Countdown.jsx'
import LandscapeDrawing from '../components/LandscapeDrawing.jsx'
import { HeaderTools, Octagon, SiteFooter, SiteHeader } from '../components/SiteChrome.jsx'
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
      try {
        await navigator.share(shareData)
      } catch {
        // The share sheet was closed; nothing to do.
      }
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
          <Link to="/learn-more">{t.learnMore}</Link>
        </nav>
        <HeaderTools language={language} setLanguage={setLanguage}>
          <a className="header-cta" href="#action">{t.headerCta} <span aria-hidden="true">↗</span></a>
        </HeaderTools>
      </SiteHeader>

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-left">
          <LandscapeDrawing className="hero-land" />
          <div className="hero-signpost">
            <span className="hero-pole" aria-hidden="true" />
            <Octagon className="hero-sign" />
          </div>
          <h1 id="hero-title"><span className="visually-hidden">Stop </span>Megaresort<small>Santo Isidoro</small></h1>
          <p className="lead">{t.heroLead}</p>
        </div>

        <div className="hero-right">
          <h2>{t.callTitle}</h2>
          <p className="intro">{t.intro}</p>
          <div className="event">
            <div className="event-when">{t.eventDay}<br /><span className="event-time">{t.eventTime}</span></div>
            <div className="event-where">{t.eventPlace}</div>
            <a className="event-route" href={eventMapUrl} target="_blank" rel="noopener noreferrer">
              {t.eventRoute} <span aria-hidden="true">→</span>
            </a>
            <div className="event-call">{t.eventCall}</div>
            <Countdown
              target={voteDate}
              label={t.countdownLabel}
              units={t.countdownUnits}
              fallback={<p className="countdown-over">{t.voteOver}</p>}
            >
              <p className="countdown-label">{t.voteLabel}</p>
            </Countdown>
          </div>
          <p className="speak">{t.speak}</p>
        </div>
      </section>

      <section className="middle-band" id="why">
        <div className="wrap middle">
          <section className="manifesto" aria-labelledby="manifesto-title">
            <h2 id="manifesto-title">{t.bigLine}</h2>
          </section>

          <section className="args" aria-label={t.argumentsLabel}>
            {t.arguments.map((argument, index) => (
              <article className="arg" key={argument.id}>
                <Octagon>{index + 1}</Octagon>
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

          <p className="density">{t.density}</p>

          <section className="sources" aria-labelledby="sources-title">
            <h3 id="sources-title">{t.sourcesTitle}</h3>
            <ul>
              {t.sources.map((source) => (
                <li key={source.id}><a href={source.href} target="_blank" rel="noopener noreferrer">{source.label}</a></li>
              ))}
            </ul>
            <p className="sources-more"><Link to="/learn-more">{t.learnMore} <span aria-hidden="true">→</span></Link></p>
          </section>
        </div>
      </section>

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

      <SiteFooter language={language} homeHref="#home">
        <Link to="/learn-more">{t.learnMore}</Link>
        <Link className="account-login-link" to="/login">{t.accountLogin}</Link>
        <a href="#home">{t.backToTop} ↑</a>
      </SiteFooter>
    </main>
  )
}

export default HomePage
