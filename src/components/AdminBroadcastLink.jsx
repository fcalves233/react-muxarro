import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import { copy } from '../i18n/copy.jsx'

function AdminBroadcastLink({ language }) {
  const { isAdmin } = useAuth()

  if (!isAdmin) return null

  return (
    <Link className="admin-broadcast-link" to="/newsletter-broadcast">
      {copy[language].authPages.broadcast}
      <span aria-hidden="true">↗</span>
    </Link>
  )
}

export default AdminBroadcastLink
