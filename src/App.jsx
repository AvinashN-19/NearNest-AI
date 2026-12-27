import { useEffect } from 'react'
import { HashRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Toast from './components/Toast'
import PlaceDetailModal from './components/PlaceDetailModal'
import EmergencyFab from './components/EmergencyFab'
import ErrorBoundary from './components/ErrorBoundary'
import HomePage from './pages/HomePage'
import ExplorePage from './pages/ExplorePage'
import HotelsPage from './pages/HotelsPage'
import RestaurantsPage from './pages/RestaurantsPage'
import PlannerPage from './pages/PlannerPage'
import FavouritesPage from './pages/FavouritesPage'
import AboutPage from './pages/AboutPage'
import EmergencyPage from './pages/EmergencyPage'
import OfflineReturnPage from './pages/OfflineReturnPage'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function AppShell() {
  const { pathname } = useLocation()
  return (
    <div className="flex min-h-screen flex-col bg-[#F6F3EB] text-[#242A27]">
      <ScrollToTop />
      <Navbar />
      <main className="flex-1">
        <ErrorBoundary resetKey={pathname}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="/hotels" element={<HotelsPage />} />
            <Route path="/restaurants" element={<RestaurantsPage />} />
            <Route path="/planner" element={<PlannerPage />} />
            <Route path="/favourites" element={<FavouritesPage />} />
            <Route path="/emergency" element={<EmergencyPage />} />
            <Route path="/return" element={<OfflineReturnPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </ErrorBoundary>
      </main>
      <Footer />
      <EmergencyFab />
      <ErrorBoundary compact>
        <PlaceDetailModal />
      </ErrorBoundary>
      <Toast />
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <HashRouter>
        <AppShell />
      </HashRouter>
    </AppProvider>
  )
}
