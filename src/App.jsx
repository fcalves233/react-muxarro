import { Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage.jsx'
import NewsletterBroadcastPage from './pages/NewsletterBroadcastPage.jsx'
import NewsletterSubscribePage from './pages/NewsletterSubscribePage.jsx'

function App() {
  return (
    <Routes>
      <Route path="/newsletter-broadcast" element={<NewsletterBroadcastPage />} />
      <Route path="/newsletter-subscribe" element={<NewsletterSubscribePage />} />
      <Route path="*" element={<HomePage />} />
    </Routes>
  )
}

export default App
