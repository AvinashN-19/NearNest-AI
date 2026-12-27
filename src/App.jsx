import { useState, useEffect, useCallback } from 'react'
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { AppProvider } from './context/AppContext'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Toast from './components/Toast'
import PlaceDetailModal from './components/PlaceDetailModal'
import EmergencyFab from './components/EmergencyFab'
import ErrorBoundary from './components/ErrorBoundary'
import WelcomePage from './pages/WelcomePage'
import HomePage from './pages/HomePage'
import ExplorePage from './pages/ExplorePage'
import HotelsPage from './pages/HotelsPage'
import RestaurantsPage from './pages/RestaurantsPage'
import PlannerPage from './pages/PlannerPage'
import FavouritesPage from './pages/FavouritesPage'
import AboutPage from './pages/AboutPage'
import EmergencyPage from './pages/EmergencyPage'
import OfflineReturnPage from './pages/OfflineReturnPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import AccountPage from './pages/AccountPage'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

const GUEST_SESSION_KEY = 'nearnest_guest_session_v1'
const AUTH_CHROME_HIDDEN_PATHS = new Set([
  '/welcome',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
])

function readGuestSession() {
  try {
    return sessionStorage.getItem(GUEST_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

function EntryGate({ allowed, loading, children }) {
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#10251F]">
        <Loader2 className="h-8 w-8 animate-spin text-[#C69B60]" />
      </div>
    )
  }
  if (!allowed) {
    return <Navigate to="/welcome" replace />
  }
  return children
}

function AppShell() {
  const { pathname } = useLocation()
  const { isAuthenticated, loading } = useAuth()
  const [guestAccepted, setGuestAccepted] = useState(readGuestSession)

  // Clear guest flag when user signs in so logging out returns them to the welcome page
  useEffect(() => {
    if (isAuthenticated) {
      setGuestAccepted(false)
      try {
        sessionStorage.removeItem(GUEST_SESSION_KEY)
      } catch {}
    }
  }, [isAuthenticated])

  const handleContinueAsGuest = useCallback(() => {
    setGuestAccepted(true)
    try {
      sessionStorage.setItem(GUEST_SESSION_KEY, '1')
    } catch {}
  }, [])

  const hasAppAccess = isAuthenticated || guestAccepted
  const showWelcome =
    pathname === '/welcome' || (pathname === '/' && !hasAppAccess)
  const hideChrome = showWelcome || AUTH_CHROME_HIDDEN_PATHS.has(pathname)

  if (pathname === '/' && loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#10251F]">
        <Loader2 className="h-8 w-8 animate-spin text-[#C69B60]" />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F3EB] text-[#242A27]">
      <ScrollToTop />
      {!hideChrome && <Navbar />}
      <main className="flex-1">
        <ErrorBoundary resetKey={pathname}>
          <Routes>
            <Route
              path="/"
              element={
                showWelcome ? (
                  <WelcomePage onContinueAsGuest={handleContinueAsGuest} />
                ) : (
                  <HomePage />
                )
              }
            />
            <Route
              path="/welcome"
              element={<WelcomePage onContinueAsGuest={handleContinueAsGuest} />}
            />
            <Route
              path="/home"
              element={
                <EntryGate allowed={hasAppAccess} loading={loading}>
                  <HomePage />
                </EntryGate>
              }
            />
            <Route
              path="/explore"
              element={
                <EntryGate allowed={hasAppAccess} loading={loading}>
                  <ExplorePage />
                </EntryGate>
              }
            />
            <Route
              path="/hotels"
              element={
                <EntryGate allowed={hasAppAccess} loading={loading}>
                  <HotelsPage />
                </EntryGate>
              }
            />
            <Route
              path="/restaurants"
              element={
                <EntryGate allowed={hasAppAccess} loading={loading}>
                  <RestaurantsPage />
                </EntryGate>
              }
            />
            <Route
              path="/planner"
              element={
                <EntryGate allowed={hasAppAccess} loading={loading}>
                  <PlannerPage />
                </EntryGate>
              }
            />
            <Route
              path="/favourites"
              element={
                <EntryGate allowed={hasAppAccess} loading={loading}>
                  <FavouritesPage />
                </EntryGate>
              }
            />
            <Route path="/emergency" element={<EmergencyPage />} />
            <Route path="/return" element={<OfflineReturnPage />} />
            <Route
              path="/login"
              element={<LoginPage onContinueAsGuest={handleContinueAsGuest} />}
            />
            <Route
              path="/register"
              element={<RegisterPage onContinueAsGuest={handleContinueAsGuest} />}
            />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ForgotPasswordPage />} />
            <Route
              path="/account"
              element={
                <ProtectedRoute>
                  <AccountPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/about"
              element={
                <EntryGate allowed={hasAppAccess} loading={loading}>
                  <AboutPage />
                </EntryGate>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </main>
      {!hideChrome && <Footer />}
      {!hideChrome && <EmergencyFab />}
      <ErrorBoundary compact>
        <PlaceDetailModal />
      </ErrorBoundary>
      <Toast />
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <HashRouter>
          <AppShell />
        </HashRouter>
      </AppProvider>
    </AuthProvider>
  )
}
