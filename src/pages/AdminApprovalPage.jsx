import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import NewsletterPageLayout from '../components/NewsletterPageLayout.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { useRequest } from '../hooks/useRequest.js'
import { copy } from '../i18n/copy.jsx'
import { errorMessage } from '../i18n/errors.js'

/**
 * Opened from the admin-request email, behind an admin-only route. Opening it
 * only reads the request; the role changes when a signed-in admin presses the button.
 */
function AdminApprovalPage() {
  const [language, setLanguage] = useState('pt')
  const [searchParams] = useSearchParams()
  const approvalToken = searchParams.get('token')
  const { getAdminApproval, approveAdmin } = useAuth()
  const lookup = useRequest()
  const approval = useRequest()
  const t = copy[language]
  const page = t.adminApproval
  const runLookup = lookup.run

  useEffect(() => {
    if (approvalToken) runLookup(() => getAdminApproval(approvalToken))
  }, [approvalToken, getAdminApproval, runLookup])

  const error = approval.error ?? lookup.error
  const expiresAt = lookup.result && new Date(lookup.result.expiresAt)
    .toLocaleString(language === 'pt' ? 'pt-PT' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })

  return (
    <NewsletterPageLayout
      language={language}
      setLanguage={setLanguage}
      title={page.title}
      description={page.description}
      eyebrow={page.eyebrow}
      heading={page.heading}
      intro={page.intro}
      backHome={t.authPages.backHome}
      showLoginLink={false}
    >
      {!approvalToken && <p className="newsletter-notice newsletter-notice-failed" role="alert">{page.missingToken}</p>}
      {lookup.isSending && <p className="newsletter-notice" role="status">{page.loading}</p>}
      {lookup.result && (
        <dl className="account-details">
          <div><dt>{page.requester}</dt><dd>{lookup.result.email}</dd></div>
          <div><dt>{page.expires}</dt><dd>{expiresAt}</dd></div>
        </dl>
      )}
      {error && <p className="newsletter-notice newsletter-notice-failed" role="alert">{errorMessage(language, error)}</p>}
      {approval.isDone && <p className="newsletter-notice" role="status">{page.approved(approval.result.email)}</p>}
      {lookup.result && !approval.isDone && (
        <button
          className="button button-coral newsletter-submit"
          type="button"
          onClick={() => approval.run(() => approveAdmin(approvalToken))}
          disabled={approval.isSending}
        >
          {approval.isSending ? t.authPages.sending : page.approve}
        </button>
      )}
    </NewsletterPageLayout>
  )
}

export default AdminApprovalPage
