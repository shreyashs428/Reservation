import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  Box,
  CalendarDays,
  Car,
  Compass,
  ExternalLink,
  Home,
  Info,
  Layers,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Navigation,
  Pause,
  Play,
  Ruler,
  Satellite,
} from 'lucide-react'
import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { useFullscreen } from '../components/map/useFullscreen'
import { supportsWebGL2 } from '../components/map/webgl'
import { ButtonLink, Card, Page, PageHeader, Spinner, cx } from '../components/ui'
import { LOCATION, googleDirectionsUrl } from '../config/location'
import { distanceKm, formatKm } from '../lib/geo'
import { useT } from '../lib/i18n'
import { roadRoute } from '../lib/route'

const MapScene = lazy(() => import('../components/map/MapScene'))

const STRINGS = {
  en: {
    doc_title: '3D map · {name}',
    eyebrow: '3D map',
    title: 'Find us on the map',
    description: 'A 3D satellite view of the location. Share your location to see how far you are and get directions.',
    placeholder_badge: 'Approximate pin',
    placeholder_note: 'This pin is approximate for now. The exact spot will be updated soon.',
    loading: 'Loading the map…',
    map: 'Map',
    satellite: 'Satellite',
    orbit_on: 'Stop rotating',
    orbit_off: 'Rotate',
    recenter: 'Back to the location',
    show_both: 'Distance from current location',
    start_journey: 'Start the journey',
    locating: 'Finding you…',
    fullscreen: 'Full screen',
    exit_fullscreen: 'Exit full screen',
    fail_title: "The 3D map can't load here",
    fail_body: 'Your browser or connection could not show the map. You can still get directions in Google Maps.',
    hint: 'Drag to move. Two fingers (or right-click) to tilt and turn.',
    loc_title: 'Your location',
    loc_ask: 'Share your location to see the distance and the route from where you are.',
    loc_button: 'Use my location',
    loc_asking: 'Waiting for your browser…',
    loc_retry: 'Try again',
    loc_denied: 'Location is blocked for this site. Allow it in your browser settings, or get directions without it.',
    loc_unsupported: "Your browser can't share its location. You can still get directions.",
    loc_error: "We couldn't find your location. Check that location is on, then try again.",
    loc_ok: 'Location found',
    straight: 'Straight-line distance',
    by_road: 'By road',
    by_road_time: 'about {min} min by car',
    road_unknown: 'Road route not available, showing a straight line.',
    directions: 'Directions in Google Maps',
    check_dates: 'Check dates',
    house_tour: 'Walk through the house',
    explore: 'Explore nearby',
  },
  hi: {
    doc_title: '3D मैप · {name}',
    eyebrow: '3D मैप',
    title: 'मैप पर हमें खोजिए',
    description: 'जगह का 3D सैटेलाइट नज़ारा। अपनी लोकेशन शेयर करें, दूरी देखें और रास्ता पाएँ।',
    placeholder_badge: 'अनुमानित पिन',
    placeholder_note: 'यह पिन अभी अनुमानित है। सही जगह जल्द अपडेट की जाएगी।',
    loading: 'मैप लोड हो रहा है…',
    map: 'मैप',
    satellite: 'सैटेलाइट',
    orbit_on: 'घुमाना रोकें',
    orbit_off: 'घुमाएँ',
    recenter: 'जगह पर वापस जाएँ',
    show_both: 'मौजूदा लोकेशन से दूरी',
    start_journey: 'सफ़र शुरू करें',
    locating: 'आपको खोज रहे हैं…',
    fullscreen: 'फ़ुल स्क्रीन',
    exit_fullscreen: 'फ़ुल स्क्रीन बंद करें',
    fail_title: '3D मैप यहाँ लोड नहीं हो सका',
    fail_body: 'आपका ब्राउज़र या कनेक्शन मैप नहीं दिखा सका। आप फिर भी Google Maps में रास्ता देख सकते हैं।',
    hint: 'खींचकर घुमाएँ। झुकाने और मोड़ने के लिए दो उँगलियाँ (या राइट-क्लिक) इस्तेमाल करें।',
    loc_title: 'आपकी लोकेशन',
    loc_ask: 'अपनी लोकेशन शेयर करें, ताकि आपसे दूरी और रास्ता दिख सके।',
    loc_button: 'मेरी लोकेशन इस्तेमाल करें',
    loc_asking: 'ब्राउज़र के जवाब का इंतज़ार…',
    loc_retry: 'फिर से कोशिश करें',
    loc_denied: 'इस साइट के लिए लोकेशन बंद है। ब्राउज़र सेटिंग में इसे चालू करें, या इसके बिना रास्ता देखें।',
    loc_unsupported: 'आपका ब्राउज़र लोकेशन शेयर नहीं कर सकता। आप फिर भी रास्ता देख सकते हैं।',
    loc_error: 'आपकी लोकेशन नहीं मिली। लोकेशन चालू है, यह जाँचकर फिर कोशिश करें।',
    loc_ok: 'लोकेशन मिल गई',
    straight: 'सीधी दूरी',
    by_road: 'सड़क से',
    by_road_time: 'कार से लगभग {min} मिनट',
    road_unknown: 'सड़क का रास्ता नहीं मिला, सीधी रेखा दिखाई जा रही है।',
    directions: 'Google Maps में रास्ता',
    check_dates: 'तारीखें देखें',
    house_tour: 'घर का टूर',
    explore: 'आसपास घूमें',
  },
  gu: {
    doc_title: '3D નકશો · {name}',
    eyebrow: '3D નકશો',
    title: 'નકશા પર અમને શોધો',
    description: 'જગ્યાનો 3D સેટેલાઇટ દૃશ્ય. તમારું લોકેશન શેર કરો, અંતર જુઓ અને રસ્તો મેળવો.',
    placeholder_badge: 'અંદાજિત પિન',
    placeholder_note: 'આ પિન હાલ અંદાજિત છે. સાચી જગ્યા જલ્દી અપડેટ થશે.',
    loading: 'નકશો લોડ થઈ રહ્યો છે…',
    map: 'નકશો',
    satellite: 'સેટેલાઇટ',
    orbit_on: 'ફેરવવાનું બંધ કરો',
    orbit_off: 'ફેરવો',
    recenter: 'જગ્યા પર પાછા જાઓ',
    show_both: 'હાલના લોકેશનથી અંતર',
    start_journey: 'સફર શરૂ કરો',
    locating: 'તમને શોધી રહ્યા છીએ…',
    fullscreen: 'ફુલ સ્ક્રીન',
    exit_fullscreen: 'ફુલ સ્ક્રીન બંધ કરો',
    fail_title: '3D નકશો અહીં લોડ ન થયો',
    fail_body: 'તમારું બ્રાઉઝર કે કનેક્શન નકશો બતાવી શક્યું નહીં. તમે છતાં Google Mapsમાં રસ્તો જોઈ શકો છો.',
    hint: 'ખસેડવા માટે ખેંચો. નમાવવા અને ફેરવવા બે આંગળી (કે રાઇટ-ક્લિક) વાપરો.',
    loc_title: 'તમારું લોકેશન',
    loc_ask: 'તમારાથી અંતર અને રસ્તો જોવા માટે તમારું લોકેશન શેર કરો.',
    loc_button: 'મારું લોકેશન વાપરો',
    loc_asking: 'બ્રાઉઝરના જવાબની રાહ…',
    loc_retry: 'ફરી પ્રયાસ કરો',
    loc_denied: 'આ સાઇટ માટે લોકેશન બંધ છે. બ્રાઉઝર સેટિંગમાં ચાલુ કરો, અથવા તેના વગર રસ્તો જુઓ.',
    loc_unsupported: 'તમારું બ્રાઉઝર લોકેશન શેર કરી શકતું નથી. તમે છતાં રસ્તો જોઈ શકો છો.',
    loc_error: 'તમારું લોકેશન મળ્યું નહીં. લોકેશન ચાલુ છે તે તપાસી ફરી પ્રયાસ કરો.',
    loc_ok: 'લોકેશન મળ્યું',
    straight: 'સીધું અંતર',
    by_road: 'રસ્તા દ્વારા',
    by_road_time: 'કારથી આશરે {min} મિનિટ',
    road_unknown: 'રસ્તાનો માર્ગ મળ્યો નહીં, સીધી રેખા બતાવીએ છીએ.',
    directions: 'Google Mapsમાં રસ્તો',
    check_dates: 'તારીખો જુઓ',
    house_tour: 'ઘરની ટૂર',
    explore: 'આસપાસ ફરો',
  },
}

class SceneBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    this.props.onFail?.(error)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function useDocumentTitle(title) {
  useEffect(() => {
    const previous = document.title
    document.title = title
    return () => {
      document.title = previous
    }
  }, [title])
}

function ToolButton({ label, onClick, active, children, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cx(
        'inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-medium shadow-sm ring-1 backdrop-blur transition',
        active ? 'bg-forest-700 text-white ring-forest-800' : 'bg-white/90 text-ink ring-black/10 hover:bg-white',
        className,
      )}
    >
      {children}
    </button>
  )
}

/** Browser geolocation with explicit states: idle, asking, ok, denied, unsupported, error. */
function useVisitorLocation() {
  const [status, setStatus] = useState(() => (typeof navigator !== 'undefined' && navigator.geolocation ? 'idle' : 'unsupported'))
  const [pos, setPos] = useState(null)

  const ask = useCallback(() => {
    if (!navigator.geolocation) {
      setStatus('unsupported')
      return
    }
    setStatus('asking')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPos({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy })
        setStatus('ok')
      },
      (err) => setStatus(err?.code === 1 ? 'denied' : 'error'),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    )
  }, [])

  return { status, pos, ask }
}

export default function MapPage() {
  const name = LOCATION.name
  const t = useT(STRINGS)
  const reducedMotion = useReducedMotion()
  useDocumentTitle(t('doc_title', { name }))

  const frame = useRef(null)
  const scene = useRef(null)
  const { isFullscreen, mode, toggle } = useFullscreen(frame)
  const [state, setState] = useState(() => (supportsWebGL2() ? 'loading' : 'failed'))
  const [satellite, setSatellite] = useState(true)
  const [orbiting, setOrbiting] = useState(false)
  const [is3d, setIs3d] = useState(true)
  const [route, setRoute] = useState(null) // { km, minutes } from the road router, or 'none'
  const { status, pos, ask } = useVisitorLocation()
  // Set when the visitor pressed "Distance from current location" before their position was known.
  const wantOverview = useRef(false)
  const [asked, setAsked] = useState(false)
  const showDistance = () => {
    setAsked(true)
    scene.current?.setOrbit(false)
    setOrbiting(false)
    if (pos) {
      scene.current?.fitBoth(pos)
    } else {
      wantOverview.current = true
      ask()
    }
  }

  const center = [LOCATION.lng, LOCATION.lat]
  const straightKm = pos ? distanceKm(pos, LOCATION) : null
  const directions = googleDirectionsUrl(LOCATION, pos)

  // Ask for the visitor's location as soon as the page opens; the button retries.
  useEffect(() => {
    ask()
  }, [ask])

  useEffect(() => {
    const id = setTimeout(() => scene.current?.resize(), 60)
    return () => clearTimeout(id)
  }, [isFullscreen])

  // Once both the map and the visitor's position are known: marker, line, then the road route.
  useEffect(() => {
    if (state !== 'ready' || !pos) return undefined
    let cancelled = false
    scene.current?.setUser(pos)
    scene.current?.setRoute([[pos.lng, pos.lat], center])
    if (wantOverview.current) {
      wantOverview.current = false
      scene.current?.fitBoth(pos)
    }
    setRoute(null)
    roadRoute(pos, LOCATION).then((r) => {
      if (cancelled) return
      if (r) {
        scene.current?.setRoute(r.coordinates)
        setRoute({ km: r.km, minutes: r.minutes })
      } else {
        setRoute('none')
      }
    })
    return () => {
      cancelled = true
    }
    // center is derived from the fixed LOCATION.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, pos])

  const stopOrbit = () => {
    scene.current?.setOrbit(false)
    setOrbiting(false)
  }
  const toggleOrbit = () => {
    const next = !orbiting
    scene.current?.setOrbit(next)
    setOrbiting(next)
  }
  const toggleSatellite = () => {
    const next = !satellite
    scene.current?.setSatellite(next)
    setSatellite(next)
  }
  const toggle3d = () => {
    const next = !is3d
    scene.current?.setPitch3D(next)
    setIs3d(next)
  }

  const locMessage = {
    idle: t('loc_ask'),
    asking: t('loc_asking'),
    denied: t('loc_denied'),
    unsupported: t('loc_unsupported'),
    error: t('loc_error'),
  }[status]

  return (
    <Page className="container-page py-8 sm:py-14">
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />

      <div
        ref={frame}
        className={cx(
          'relative mt-6 overflow-hidden bg-sand-100 sm:mt-8',
          mode === 'expanded'
            ? 'fixed inset-0 z-[60] rounded-none'
            : isFullscreen
              ? 'h-full w-full'
              : 'h-[68svh] min-h-[380px] rounded-3xl shadow-[0_20px_60px_-25px_rgba(63,28,20,0.45)] ring-1 ring-black/5 sm:h-[560px]',
        )}
      >
        {state !== 'failed' && (
          <SceneBoundary onFail={() => setState('failed')}>
            <Suspense fallback={null}>
              <MapScene
                ref={scene}
                center={center}
                label={`${name}, ${LOCATION.address}`}
                satellite={satellite}
                reducedMotion={!!reducedMotion}
                onReady={() => setState('ready')}
                onFail={() => setState('failed')}
                onUserMove={stopOrbit}
              />
            </Suspense>
          </SceneBoundary>
        )}

        <AnimatePresence>
          {state === 'loading' && (
            <motion.div
              key="loading"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 grid place-items-center bg-gradient-to-br from-sand-100 via-sand-50 to-forest-50"
            >
              <div className="flex flex-col items-center gap-3 text-sm text-ink-muted">
                <motion.span
                  animate={reducedMotion ? undefined : { y: [0, -10, 0] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="grid h-14 w-14 place-items-center rounded-2xl bg-forest-700 text-white shadow-lg"
                >
                  <MapIcon aria-hidden className="h-7 w-7" />
                </motion.span>
                <span className="flex items-center gap-2">
                  <Spinner className="h-4 w-4" /> {t('loading')}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {state === 'failed' && (
          <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-sand-100 to-forest-50 p-6 text-center">
            <div className="max-w-sm">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-forest-700 shadow">
                <MapIcon aria-hidden className="h-6 w-6" />
              </span>
              <h2 className="mt-4 font-display text-xl font-semibold text-ink">{t('fail_title')}</h2>
              <p className="mt-2 text-sm leading-6 text-ink-muted">{t('fail_body')}</p>
              <a href={directions} target="_blank" rel="noreferrer" className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-forest-700 px-4 text-sm font-medium text-white">
                <Navigation aria-hidden className="h-4 w-4" /> {t('directions')}
              </a>
            </div>
          </div>
        )}

        {/* Top left: the two main actions, then the location's name */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="absolute left-3 top-3 flex max-w-[calc(100%-4rem)] flex-col items-start gap-2 sm:left-4 sm:top-4"
        >
          {state === 'ready' && (
            <button
              type="button"
              onClick={showDistance}
              disabled={status === 'asking'}
              data-testid="distance-button"
              className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl bg-white/95 px-3.5 text-sm font-semibold text-ink shadow-md ring-1 ring-black/10 backdrop-blur transition hover:bg-white disabled:opacity-70"
            >
              {status === 'asking' ? <Spinner className="h-4 w-4" /> : <Ruler aria-hidden className="h-4 w-4 text-forest-700" />}
              <span className="truncate">{status === 'asking' ? t('locating') : t('show_both')}</span>
              {pos && straightKm != null && (
                <span className="shrink-0 whitespace-nowrap rounded-full bg-forest-50 px-2 py-0.5 text-xs font-semibold text-forest-800">{formatKm(straightKm)}</span>
              )}
            </button>
          )}
          <a
            href={directions}
            target="_blank"
            rel="noreferrer"
            data-testid="journey-button"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-clay-600 px-3.5 text-sm font-semibold text-white shadow-md ring-1 ring-clay-700 transition hover:bg-clay-700"
          >
            <Navigation aria-hidden className="h-4 w-4" />
            <span className="truncate">{t('start_journey')}</span>
            <ExternalLink aria-hidden className="h-3.5 w-3.5 opacity-80" />
          </a>
          {asked && ['denied', 'error', 'unsupported'].includes(status) && (
            <p className="max-w-[16rem] rounded-xl bg-white/95 px-3 py-2 text-xs leading-5 text-clay-800 shadow-sm ring-1 ring-black/10">
              {{ denied: t('loc_denied'), error: t('loc_error'), unsupported: t('loc_unsupported') }[status]}
            </p>
          )}
          <div className="pointer-events-none mt-1 rounded-xl bg-white/90 px-3 py-1.5 shadow-sm ring-1 ring-black/10 backdrop-blur">
            {LOCATION.placeholder && (
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-marigold-700">
                <Info aria-hidden className="h-3 w-3" /> {t('placeholder_badge')}
              </span>
            )}
            <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <MapPin aria-hidden className="h-3.5 w-3.5 shrink-0 text-clay-600" /> <span className="truncate">{name}</span>
            </span>
          </div>
        </motion.div>

        {state === 'ready' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute bottom-3 left-3 right-10 flex flex-wrap items-center gap-2 sm:bottom-4 sm:left-4 sm:right-14"
          >
            <div className="inline-flex rounded-xl bg-white/90 p-1 shadow-sm ring-1 ring-black/10 backdrop-blur" role="group" aria-label={t('map')}>
              {[
                [true, Satellite, t('satellite')],
                [false, MapIcon, t('map')],
              ].map(([value, Icon, label]) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label}
                  aria-pressed={satellite === value}
                  onClick={() => satellite !== value && toggleSatellite()}
                  className={cx(
                    'inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition',
                    satellite === value ? 'bg-forest-700 text-white' : 'text-ink hover:bg-sand-100',
                  )}
                >
                  <Icon aria-hidden className="h-4 w-4" />
                  <span className="hidden min-[400px]:inline">{label}</span>
                </button>
              ))}
            </div>
            <ToolButton label={is3d ? '2D' : '3D'} onClick={toggle3d}>
              {is3d ? <Layers aria-hidden className="h-4 w-4" /> : <Box aria-hidden className="h-4 w-4" />}
              <span className="text-xs font-semibold">{is3d ? '2D' : '3D'}</span>
            </ToolButton>
            <ToolButton label={orbiting ? t('orbit_on') : t('orbit_off')} onClick={toggleOrbit} active={orbiting} className="max-[399px]:hidden">
              {orbiting ? <Pause aria-hidden className="h-4 w-4" /> : <Play aria-hidden className="h-4 w-4" />}
            </ToolButton>
            <ToolButton label={t('recenter')} onClick={() => scene.current?.recenter()}>
              <MapPin aria-hidden className="h-4 w-4" />
            </ToolButton>
            <ToolButton label={isFullscreen ? t('exit_fullscreen') : t('fullscreen')} onClick={toggle}>
              {isFullscreen ? <Minimize2 aria-hidden className="h-4 w-4" /> : <Maximize2 aria-hidden className="h-4 w-4" />}
            </ToolButton>
          </motion.div>
        )}
      </div>

      <p className="mt-3 text-center text-xs text-ink-subtle sm:text-left">{t('hint')}</p>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <Card className="p-5 md:col-span-2" data-testid="distance-card">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-forest-50 text-forest-700">
              <LocateFixed aria-hidden className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-semibold text-ink">{status === 'ok' ? t('loc_ok') : t('loc_title')}</h2>

              {status !== 'ok' && (
                <>
                  <p className="mt-1 text-sm leading-6 text-ink-subtle" role="status">{locMessage}</p>
                  {status !== 'unsupported' && (
                    <button
                      type="button"
                      onClick={ask}
                      disabled={status === 'asking'}
                      className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl bg-forest-700 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-forest-800 disabled:opacity-60"
                    >
                      {status === 'asking' ? <Spinner className="h-4 w-4" /> : <LocateFixed aria-hidden className="h-4 w-4" />}
                      {status === 'idle' || status === 'asking' ? t('loc_button') : t('loc_retry')}
                    </button>
                  )}
                </>
              )}

              {status === 'ok' && straightKm != null && (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                      <Ruler aria-hidden className="h-3.5 w-3.5" /> {t('straight')}
                    </p>
                    <p className="mt-1 font-display text-3xl font-semibold text-ink" data-testid="straight-km">{formatKm(straightKm)}</p>
                  </div>
                  <div className="rounded-2xl bg-sand-50 p-4 ring-1 ring-sand-200">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                      <Car aria-hidden className="h-3.5 w-3.5" /> {t('by_road')}
                    </p>
                    {route && route !== 'none' ? (
                      <>
                        <p className="mt-1 font-display text-3xl font-semibold text-ink">{formatKm(route.km)}</p>
                        <p className="text-sm text-ink-muted">{t('by_road_time', { min: route.minutes })}</p>
                      </>
                    ) : route === 'none' ? (
                      <p className="mt-2 text-sm text-ink-muted">{t('road_unknown')}</p>
                    ) : (
                      <p className="mt-3"><Spinner className="h-5 w-5" /></p>
                    )}
                  </div>
                </motion.div>
              )}

              {LOCATION.placeholder && <p className="mt-4 text-xs leading-5 text-marigold-800">{t('placeholder_note')}</p>}
            </div>
          </div>
        </Card>

        <Card className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-2">
            <ButtonLink to="/#book" variant="primary">
              <CalendarDays aria-hidden /> {t('check_dates')} <ArrowRight aria-hidden />
            </ButtonLink>
            <ButtonLink to="/house" variant="secondary">
              <Home aria-hidden /> {t('house_tour')}
            </ButtonLink>
            <ButtonLink to="/nearby" variant="secondary">
              <Compass aria-hidden /> {t('explore')}
            </ButtonLink>
          </div>
        </Card>
      </div>
    </Page>
  )
}
