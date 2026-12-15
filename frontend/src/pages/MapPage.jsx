import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  Box,
  CalendarDays,
  Compass,
  ExternalLink,
  Home,
  Info,
  Layers,
  LocateFixed,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Satellite,
  ZoomOut,
} from 'lucide-react'
import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react'
import { useFullscreen } from '../components/map/useFullscreen'
import { supportsWebGL2 } from '../components/map/webgl'
import { ButtonLink, Card, Page, PageHeader, Spinner, cx } from '../components/ui'
import { CITY_CENTRE, distanceKm, formatKm } from '../lib/geo'
import { useT } from '../lib/i18n'
import { useConfig } from '../lib/useConfig'

const MapScene = lazy(() => import('../components/map/MapScene'))

/** Sample coordinates: farmland on the western edge of Ahmedabad. Not the real farmhouse. */
export const SAMPLE_LOCATION = { lng: 72.4046, lat: 23.0712, label: 'Farmland west of Ahmedabad' }

const STRINGS = {
  en: {
    doc_title: '3D map · {name}',
    eyebrow: '3D map',
    title: 'See where you will stay',
    description: 'Fly in over the farmland and look around a 3D model of the plot: the house, verandah, lawn and compound wall.',
    sample_badge: 'Sample location',
    sample_note: 'This pin is a sample location for the demo. The exact address is shared once your stay is confirmed.',
    loading: 'Loading the map…',
    map: 'Map',
    satellite: 'Satellite',
    orbit_on: 'Stop rotating',
    orbit_off: 'Rotate',
    view_3d: '3D',
    view_2d: '2D',
    recenter: 'Back to the house',
    zoom_out: 'Show the area',
    fullscreen: 'Full screen',
    exit_fullscreen: 'Exit full screen',
    open_maps: 'Open in Google Maps',
    fail_title: "The 3D map can't load here",
    fail_body: 'Your browser or connection could not show the map. You can still see the sample location in Google Maps.',
    hint: 'Drag to move. Two fingers (or right-click) to tilt and turn.',
    legend: 'On the model',
    l_house: 'House',
    l_roof: 'Tiled roof',
    l_verandah: 'Verandah',
    l_lawn: 'Lawn',
    l_pool: 'Pool',
    l_gazebo: 'Gazebo',
    from_city: 'From the city centre',
    drive: 'About {min} min by car',
    like: 'Like the setting?',
    check_dates: 'Check dates',
    house_tour: 'Walk through the house',
    explore: 'Explore nearby',
  },
  hi: {
    doc_title: '3D मैप · {name}',
    eyebrow: '3D मैप',
    title: 'देखिए आप कहाँ ठहरेंगे',
    description: 'खेतों के ऊपर से उड़कर आइए और प्लॉट का 3D मॉडल देखिए: घर, बरामदा, लॉन और चारदीवारी।',
    sample_badge: 'नमूना लोकेशन',
    sample_note: 'यह पिन डेमो के लिए एक नमूना लोकेशन है। ठहरना पक्का होने के बाद सही पता बताया जाता है।',
    loading: 'मैप लोड हो रहा है…',
    map: 'मैप',
    satellite: 'सैटेलाइट',
    orbit_on: 'घुमाना रोकें',
    orbit_off: 'घुमाएँ',
    recenter: 'घर पर वापस',
    zoom_out: 'आस-पास देखें',
    fullscreen: 'फ़ुल स्क्रीन',
    exit_fullscreen: 'फ़ुल स्क्रीन बंद करें',
    open_maps: 'Google Maps में खोलें',
    fail_title: '3D मैप यहाँ लोड नहीं हो सका',
    fail_body: 'आपका ब्राउज़र या कनेक्शन मैप नहीं दिखा सका। नमूना लोकेशन Google Maps में देख सकते हैं।',
    hint: 'खिसकाने के लिए खींचें। झुकाने और घुमाने के लिए दो उँगलियाँ।',
    legend: 'मॉडल में',
    l_house: 'घर',
    l_roof: 'खपरैल छत',
    l_verandah: 'बरामदा',
    l_lawn: 'लॉन',
    l_pool: 'पूल',
    l_gazebo: 'गज़ेबो',
    from_city: 'शहर के बीच से',
    drive: 'कार से लगभग {min} मिनट',
    like: 'जगह पसंद आई?',
    check_dates: 'तारीखें देखें',
    house_tour: 'घर के अंदर घूमें',
    explore: 'आस-पास घूमें',
  },
  gu: {
    doc_title: '3D નકશો · {name}',
    eyebrow: '3D નકશો',
    title: 'જુઓ તમે ક્યાં રોકાશો',
    description: 'ખેતરો ઉપરથી ઊડીને આવો અને પ્લૉટનું 3D મૉડલ જુઓ: ઘર, ઓસરી, લૉન અને કમ્પાઉન્ડ વૉલ.',
    sample_badge: 'નમૂનાનું લોકેશન',
    sample_note: 'આ પિન ડેમો માટેનું નમૂનાનું લોકેશન છે. રોકાણ પાકું થયા પછી ચોક્કસ સરનામું જણાવવામાં આવે છે.',
    loading: 'નકશો લોડ થાય છે…',
    map: 'નકશો',
    satellite: 'સેટેલાઇટ',
    orbit_on: 'ફેરવવાનું બંધ કરો',
    orbit_off: 'ફેરવો',
    recenter: 'ઘર પર પાછા',
    zoom_out: 'આસપાસ જુઓ',
    fullscreen: 'ફુલ સ્ક્રીન',
    exit_fullscreen: 'ફુલ સ્ક્રીન બંધ કરો',
    open_maps: 'Google Maps માં ખોલો',
    fail_title: '3D નકશો અહીં લોડ ન થયો',
    fail_body: 'તમારું બ્રાઉઝર અથવા કનેક્શન નકશો બતાવી ન શક્યું. નમૂનાનું લોકેશન Google Maps માં જોઈ શકો છો.',
    hint: 'ખસેડવા માટે ખેંચો. નમાવવા અને ફેરવવા બે આંગળીઓ.',
    legend: 'મૉડલમાં',
    l_house: 'ઘર',
    l_roof: 'નળિયાંની છત',
    l_verandah: 'ઓસરી',
    l_lawn: 'લૉન',
    l_pool: 'પૂલ',
    l_gazebo: 'ગઝેબો',
    from_city: 'શહેરના કેન્દ્રથી',
    drive: 'કારમાં આશરે {min} મિનિટ',
    like: 'જગ્યા ગમી?',
    check_dates: 'તારીખો જુઓ',
    house_tour: 'ઘરની અંદર ફરો',
    explore: 'આસપાસ ફરો',
  },
}

const LEGEND = [
  ['l_house', '#f1e6d2'],
  ['l_roof', '#a64d34'],
  ['l_verandah', '#e6d3b3'],
  ['l_lawn', '#7f9c5a'],
  ['l_pool', '#5aa5c8'],
  ['l_gazebo', '#c4805f'],
]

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

export default function MapPage() {
  const { config } = useConfig()
  const name = config?.property_name || '74, Vrindavan'
  const t = useT(STRINGS)
  const reducedMotion = useReducedMotion()
  useDocumentTitle(t('doc_title', { name }))

  const frame = useRef(null)
  const scene = useRef(null)
  const { isFullscreen, mode, toggle } = useFullscreen(frame)
  const [state, setState] = useState(() => (supportsWebGL2() ? 'loading' : 'failed'))
  const [satellite, setSatellite] = useState(false)
  const [orbiting, setOrbiting] = useState(false)
  const [is3d, setIs3d] = useState(true)

  const center = [SAMPLE_LOCATION.lng, SAMPLE_LOCATION.lat]
  const km = distanceKm(CITY_CENTRE, SAMPLE_LOCATION)
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${SAMPLE_LOCATION.lat},${SAMPLE_LOCATION.lng}`

  useEffect(() => {
    // Let the map fill its new frame after entering or leaving full screen.
    const id = setTimeout(() => scene.current?.resize(), 60)
    return () => clearTimeout(id)
  }, [isFullscreen])

  const onReady = () => {
    setState('ready')
    if (!reducedMotion) {
      setTimeout(() => {
        scene.current?.setOrbit(true)
        setOrbiting(true)
      }, 4400)
    }
  }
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
                reducedMotion={!!reducedMotion}
                onReady={onReady}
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
              <a href={mapsUrl} target="_blank" rel="noreferrer" className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-forest-700 px-4 text-sm font-medium text-white">
                <ExternalLink aria-hidden className="h-4 w-4" /> {t('open_maps')}
              </a>
            </div>
          </div>
        )}

        {/* Sample-location badge */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="pointer-events-none absolute left-3 top-3 max-w-[70%] rounded-2xl bg-white/90 px-3 py-2 shadow-sm ring-1 ring-black/10 backdrop-blur sm:left-4 sm:top-4"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-marigold-700">
            <Info aria-hidden className="h-3.5 w-3.5" /> {t('sample_badge')}
          </span>
          <span className="mt-0.5 block truncate text-sm font-medium text-ink">{name}</span>
        </motion.div>

        {state === 'ready' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-center gap-2 sm:inset-x-4 sm:bottom-4 sm:justify-start"
          >
            <div className="inline-flex rounded-xl bg-white/90 p-1 shadow-sm ring-1 ring-black/10 backdrop-blur" role="group" aria-label={t('map')}>
              {[
                [false, MapIcon, t('map')],
                [true, Satellite, t('satellite')],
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
            <ToolButton label={orbiting ? t('orbit_on') : t('orbit_off')} onClick={toggleOrbit} active={orbiting}>
              {orbiting ? <Pause aria-hidden className="h-4 w-4" /> : <Play aria-hidden className="h-4 w-4" />}
            </ToolButton>
            <ToolButton label={is3d ? '2D' : '3D'} onClick={toggle3d}>
              {is3d ? <Layers aria-hidden className="h-4 w-4" /> : <Box aria-hidden className="h-4 w-4" />}
              <span className="text-xs font-semibold">{is3d ? '2D' : '3D'}</span>
            </ToolButton>
            <ToolButton label={t('recenter')} onClick={() => scene.current?.recenter()}>
              <LocateFixed aria-hidden className="h-4 w-4" />
            </ToolButton>
            <ToolButton label={t('zoom_out')} onClick={() => scene.current?.zoomOut()} className="max-[399px]:hidden">
              <ZoomOut aria-hidden className="h-4 w-4" />
            </ToolButton>
            <ToolButton label={isFullscreen ? t('exit_fullscreen') : t('fullscreen')} onClick={toggle}>
              {isFullscreen ? <Minimize2 aria-hidden className="h-4 w-4" /> : <Maximize2 aria-hidden className="h-4 w-4" />}
            </ToolButton>
          </motion.div>
        )}
      </div>

      <p className="mt-3 text-center text-xs text-ink-subtle sm:text-left">{t('hint')}</p>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <Card className="p-5 md:col-span-2">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-marigold-50 text-marigold-700">
              <Info aria-hidden className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-ink">{t('sample_badge')}</h2>
              <p className="mt-1 text-sm leading-6 text-ink-subtle">{t('sample_note')}</p>
              <h3 className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-subtle">{t('legend')}</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {LEGEND.map(([key, color]) => (
                  <li key={key} className="inline-flex items-center gap-1.5 rounded-full bg-sand-50 px-2.5 py-1 text-xs text-ink-muted ring-1 ring-sand-200">
                    <span className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10" style={{ background: color }} />
                    {t(key)}
                  </li>
                ))}
              </ul>
              <a href={mapsUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-forest-700 hover:underline">
                <ExternalLink aria-hidden className="h-4 w-4" /> {t('open_maps')}
              </a>
            </div>
          </div>
        </Card>
        <Card className="flex flex-col gap-4 p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">{t('from_city')}</p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink">{formatKm(km * 1.3)}</p>
            <p className="text-sm text-ink-muted">{t('drive', { min: Math.round((km * 1.3) / 0.45) })}</p>
          </div>
          <div className="mt-auto flex flex-col gap-2">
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
