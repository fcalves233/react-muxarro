import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import NewsletterPageLayout from '../components/NewsletterPageLayout.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { copy } from '../i18n/copy.jsx'

function AccountPage() {
  const [language, setLanguage] = useState('pt')
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const page = copy[language].authPages

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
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
    >
      <dl className="account-details">
        <div><dt>{page.emailLabel}</dt><dd>{user.email}</dd></div>
        <div><dt>{page.roleLabel}</dt><dd>{user.role}</dd></div>
      </dl>
      {user.role.toLowerCase() === 'admin' && (
        <Link className="button button-newsletter newsletter-submit" to="/newsletter-broadcast">
          {page.broadcast}
          <span aria-hidden="true">↗</span>
        </Link>
      )}
      <button className="button button-coral newsletter-submit" type="button" onClick={handleLogout}>
        {page.logout}
      </button>
    </NewsletterPageLayout>
  )
}

export default AccountPage
