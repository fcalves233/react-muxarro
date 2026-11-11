import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import NewsletterPageLayout from '../components/NewsletterPageLayout.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { copy } from '../i18n/copy.jsx'

function AccountPage() {
  const [language, setLanguage] = useState('pt')
  const [isRequestingAdmin, setIsRequestingAdmin] = useState(false)
  const [adminRequestStatus, setAdminRequestStatus] = useState('')
  const [adminRequestError, setAdminRequestError] = useState('')
  const [isCleaningUsers, setIsCleaningUsers] = useState(false)
  const [cleanupStatus, setCleanupStatus] = useState('')
  const [cleanupError, setCleanupError] = useState('')
  const { user, logout, requestAdminAccess, cleanupUsers } = useAuth()
  const navigate = useNavigate()
  const page = copy[language].authPages

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  async function handleAdminRequest() {
    setIsRequestingAdmin(true)
    setAdminRequestStatus('')
    setAdminRequestError('')

    try {
      await requestAdminAccess()
      setAdminRequestStatus(page.adminRequestSent)
    } catch (error) {
      if (error.message === 'not-configured') {
        setAdminRequestError(page.notConfigured)
      } else if (error.message === 'session-expired') {
        setAdminRequestError(page.sessionExpired)
      } else {
        setAdminRequestError(error.message)
      }
    } finally {
      setIsRequestingAdmin(false)
    }
  }

  async function handleCleanupUsers() {
    if (!window.confirm(page.cleanupConfirmation)) return

    setIsCleaningUsers(true)
    setCleanupStatus('')
    setCleanupError('')

    try {
      const result = await cleanupUsers()
      setCleanupStatus(page.cleanupComplete(result.deletedCount, result.preservedCount))
    } catch (error) {
      if (error.message === 'not-configured') {
        setCleanupError(page.notConfigured)
      } else if (error.message === 'session-expired') {
        setCleanupError(page.sessionExpired)
      } else {
        setCleanupError(error.message)
      }
    } finally {
      setIsCleaningUsers(false)
    }
  }

  return (
    <NewsletterPageLayout
      language={language}
      setLanguage={setLanguage}
      title={page.account.title}
      description={page.account.description}
      eyebrow={page.account.eyebrow}
      heading={page.account.heading}
      intro={page.account.intro}
      backHome={page.backHome}
      showLoginLink={false}
    >
      <dl className="account-details">
        <div><dt>{page.emailLabel}</dt><dd>{user.email}</dd></div>
        <div><dt>{page.roleLabel}</dt><dd>{user.role}</dd></div>
      </dl>
      {user.role.toLowerCase() !== 'admin' && (
        <>
          <button
            className="button button-newsletter newsletter-submit"
            type="button"
            onClick={handleAdminRequest}
            disabled={isRequestingAdmin || Boolean(adminRequestStatus)}
          >
            {isRequestingAdmin ? page.sending : page.requestAdmin}
          </button>
          {adminRequestStatus && <p className="newsletter-notice" role="status">{adminRequestStatus}</p>}
          {adminRequestError && <p className="newsletter-notice newsletter-notice-failed" role="alert">{adminRequestError}</p>}
        </>
      )}
      {user.role.toLowerCase() === 'admin' && (
        <>
          <button
            className="button button-newsletter newsletter-submit"
            type="button"
            onClick={handleCleanupUsers}
            disabled={isCleaningUsers}
          >
            {isCleaningUsers ? page.sending : page.cleanupUsers}
          </button>
          {cleanupStatus && <p className="newsletter-notice" role="status">{cleanupStatus}</p>}
          {cleanupError && <p className="newsletter-notice newsletter-notice-failed" role="alert">{cleanupError}</p>}
        </>
      )}
      <button className="button button-coral newsletter-submit" type="button" onClick={handleLogout}>
        {page.logout}
      </button>
    </NewsletterPageLayout>
  )
}

export default AccountPage
