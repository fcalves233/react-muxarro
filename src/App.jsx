// Shared styles first, so each page's own stylesheet can override them.
import './App.css'
import { Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext.jsx'
import ProtectedRoute from './auth/ProtectedRoute.jsx'
import LegacyHashRedirect from './components/LegacyHashRedirect.jsx'
import { LanguageProvider } from './i18n/LanguageProvider.jsx'
import AccountPage from './pages/AccountPage.jsx'
import AdminApprovalPage from './pages/AdminApprovalPage.jsx'
import AuthPage from './pages/AuthPage.jsx'
import HomePage from './pages/HomePage.jsx'
import LearnMorePage from './pages/LearnMorePage.jsx'
import NewsletterBroadcastPage from './pages/NewsletterBroadcastPage.jsx'
import NewsletterSubscribePage from './pages/NewsletterSubscribePage.jsx'
import PresentationPage from './pages/PresentationPage.jsx'
import UnsubscribePage from './pages/UnsubscribePage.jsx'

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <LegacyHashRedirect>
          <Routes>
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/signup" element={<AuthPage mode="signup" />} />
            <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
            <Route path="/newsletter-broadcast" element={<ProtectedRoute requiredRole="admin"><NewsletterBroadcastPage /></ProtectedRoute>} />
            <Route path="/newsletter-subscribe" element={<NewsletterSubscribePage />} />
            <Route path="/unsubscribe" element={<UnsubscribePage />} />
            <Route path="/admin/approve" element={<ProtectedRoute requiredRole="admin"><AdminApprovalPage /></ProtectedRoute>} />
            <Route path="/learn-more" element={<LearnMorePage />} />
            <Route path="/presentation" element={<PresentationPage />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </LegacyHashRedirect>
      </AuthProvider>
    </LanguageProvider>
  )
}

export default App
