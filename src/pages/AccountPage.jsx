import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import NewsletterPageLayout from '../components/NewsletterPageLayout.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { useRequest } from '../hooks/useRequest.js'
import { copy } from '../i18n/copy.jsx'
import { errorMessage } from '../i18n/errors.js'

function AccountPage() {
  const [language, setLanguage] = useState('pt')
  const adminRequest = useRequest()
  const cleanup = useRequest()
  const { user, isAdmin, logout, requestAdminAccess, cleanupUsers } = useAuth()
  const navigate = useNavigate()
  const page = copy[language].authPages

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  function handleCleanupUsers() {
    if (!window.confirm(page.cleanupConfirmation)) return
    cleanup.run(cleanupUsers)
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
      {!isAdmin && (
        <>
          <button
            className="button button-newsletter newsletter-submit"
            type="button"
            onClick={() => adminRequest.run(requestAdminAccess)}
            disabled={adminRequest.isSending || adminRequest.isDone}
          >
            {adminRequest.isSending ? page.sending : page.requestAdmin}
          </button>
          {adminRequest.isDone && <p className="newsletter-notice" role="status">{page.adminRequestSent}</p>}
          {adminRequest.error && <p className="newsletter-notice newsletter-notice-failed" role="alert">{errorMessage(language, adminRequest.error)}</p>}
        </>
      )}
      {isAdmin && (
        <>
          <button
            className="button button-newsletter newsletter-submit"
            type="button"
            onClick={handleCleanupUsers}
            disabled={cleanup.isSending}
          >
            {cleanup.isSending ? page.sending : page.cleanupUsers}
          </button>
          {cleanup.isDone && (
            <p className="newsletter-notice" role="status">
              {page.cleanupComplete(cleanup.result.deletedCount, cleanup.result.preservedCount)}
            </p>
          )}
          {cleanup.error && <p className="newsletter-notice newsletter-notice-failed" role="alert">{errorMessage(language, cleanup.error)}</p>}
        </>
      )}
      <button className="button button-coral newsletter-submit" type="button" onClick={handleLogout}>
        {page.logout}
      </button>
    </NewsletterPageLayout>
  )
}

export default AccountPage
