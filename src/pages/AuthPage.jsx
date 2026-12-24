import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import NewsletterPageLayout from '../components/NewsletterPageLayout.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { copy } from '../i18n/copy.jsx'
import { errorMessage } from '../i18n/errors.js'

function AuthPage({ mode }) {
  const [language, setLanguage] = useState('pt')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { isAuthenticated, isConfigured, sessionExpired, login, signup } = useAuth()
  const location = useLocation()
  const page = copy[language].authPages
  const isSignup = mode === 'signup'
  const content = page[mode]

  // Return to the page that sent the user here. Keep the query string: the admin
  // approval page carries its token there.
  const from = location.state?.from
  const destination = from?.pathname?.startsWith('/') && !from.pathname.startsWith('//')
    ? from.pathname + (from.search ?? '')
    : '/account'

  // Also handles the redirect right after a successful login or signup.
  if (isAuthenticated) return <Navigate to={destination} replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError(null)
    setIsSubmitting(true)

    try {
      if (isSignup) {
        await signup(email, password)
      } else {
        await login(email, password)
      }
    } catch (requestError) {
      setError(requestError)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <NewsletterPageLayout
      language={language}
      setLanguage={setLanguage}
      title={content.title}
      description={content.description}
      eyebrow={content.eyebrow}
      heading={content.heading}
      intro={content.intro}
      backHome={page.backHome}
    >
      <form className="newsletter-form" onSubmit={handleSubmit}>
        <label htmlFor="auth-email">{page.emailLabel}</label>
        <input
          id="auth-email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          maxLength={254}
        />
        <label htmlFor="auth-password">{page.passwordLabel}</label>
        <input
          id="auth-password"
          name="password"
          type="password"
          autoComplete={isSignup ? 'new-password' : 'current-password'}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
          minLength={isSignup ? 8 : undefined}
          maxLength={128}
        />
        {!isConfigured && <p className="newsletter-notice newsletter-notice-failed" role="status">{page.notConfigured}</p>}
        {sessionExpired && !error && <p className="newsletter-notice" role="status">{copy[language].errors['session-invalid']}</p>}
        {error && <p className="newsletter-notice newsletter-notice-failed" role="alert">{errorMessage(language, error)}</p>}
        <button className="button button-coral newsletter-submit" type="submit" disabled={isSubmitting || !isConfigured}>
          {isSubmitting ? page.sending : content.submit}
          <span aria-hidden="true">↗</span>
        </button>
      </form>
      <p className="auth-switch">
        {isSignup ? page.haveAccount : page.needAccount}{' '}
        <Link to={isSignup ? '/login' : '/signup'}>{isSignup ? page.loginLink : page.signupLink}</Link>
      </p>
    </NewsletterPageLayout>
  )
}

export default AuthPage
