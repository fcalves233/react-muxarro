import HomePage from './pages/HomePage.jsx'
import NewsletterBroadcastPage from './pages/NewsletterBroadcastPage.jsx'
import NewsletterSubscribePage from './pages/NewsletterSubscribePage.jsx'

function App() {
  const path = window.location.pathname.replace(/\/+$/, '')
  if (path.endsWith('/newsletter-broadcast')) return <NewsletterBroadcastPage />
  if (path.endsWith('/newsletter-subscribe')) return <NewsletterSubscribePage />
  return <HomePage />
}

export default App
