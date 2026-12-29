import { Navigate, useLocation } from 'react-router-dom'

/**
 * The site used HashRouter until December 2026, so emails and shared posts
 * link to addresses like /#/unsubscribe?token=abc. Sends those to the real page.
 */
function LegacyHashRedirect({ children }) {
  const { hash } = useLocation()
  if (!/^#[\\/]/.test(hash)) return children

  // Exactly one leading slash: "//host" would be read as another site.
  return <Navigate to={`/${hash.replace(/^#[\\/]+/, '')}`} replace />
}

export default LegacyHashRedirect
