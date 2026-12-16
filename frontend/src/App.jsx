import { AnimatePresence, MotionConfig } from 'framer-motion'
import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Spinner } from './components/ui'
import Admin from './pages/Admin'
import Booked from './pages/Booked'
import Home from './pages/Home'
import Nearby from './pages/Nearby'
import NotFound from './pages/NotFound'
import Review from './pages/Review'

// MapLibre and the tour viewer are large: load those pages only when someone opens them.
const MapPage = lazy(() => import('./pages/MapPage'))
const HouseTour = lazy(() => import('./pages/HouseTour'))
const MyBooking = lazy(() => import('./pages/MyBooking'))

/** Scroll to the #hash target once the new route has rendered, otherwise to the top. */
function useScrollOnNavigate(location) {
  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0 })
      return
    }
    const id = decodeURIComponent(location.hash.slice(1))
    let tries = 0
    const timer = setInterval(() => {
      const el = document.getElementById(id)
      if (el || ++tries > 20) {
        clearInterval(timer)
        el?.scrollIntoView({ block: 'start' })
      }
    }, 50)
    return () => clearInterval(timer)
  }, [location.pathname, location.hash])
}

function RouteFallback() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <Spinner label="Loading page" />
    </div>
  )
}

export default function App() {
  const location = useLocation()
  useScrollOnNavigate(location)
  return (
    <MotionConfig reducedMotion="user">
      <Layout>
        <AnimatePresence mode="wait">
          <Suspense fallback={<RouteFallback />} key={location.pathname}>
            <Routes location={location}>
              <Route path="/" element={<Home />} />
              <Route path="/map" element={<MapPage />} />
              <Route path="/tour" element={<Navigate to="/map" replace />} />
              <Route path="/house" element={<HouseTour />} />
              <Route path="/nearby" element={<Nearby />} />
              <Route path="/gallery" element={<Navigate to="/house" replace />} />
              <Route path="/my-booking" element={<MyBooking />} />
              <Route path="/booked/:reference" element={<Booked />} />
              <Route path="/review/:token" element={<Review />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AnimatePresence>
      </Layout>
    </MotionConfig>
  )
}
