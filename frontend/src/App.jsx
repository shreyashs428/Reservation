import { AnimatePresence, MotionConfig } from 'framer-motion'
import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Skeleton } from './components/ui'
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

// Shimmering outline of a page while its code loads.
function RouteFallback() {
  return (
    <div className="container-page min-h-[60vh] py-10 sm:py-14">
      <p role="status" className="sr-only">Loading page</p>
      <div aria-hidden className="max-w-3xl">
        <Skeleton className="h-3 w-28 rounded-full" />
        <Skeleton className="mt-4 h-9 w-3/4 sm:h-11" />
        <Skeleton className="mt-3 h-4 w-1/2" />
      </div>
      <div aria-hidden className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={i === 2 ? 'hidden lg:block' : i === 1 ? 'hidden sm:block' : undefined}>
            <Skeleton className="h-44 w-full rounded-2xl" />
            <Skeleton className="mt-3 h-4 w-2/3" />
            <Skeleton className="mt-2 h-4 w-1/2" />
          </div>
        ))}
      </div>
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
