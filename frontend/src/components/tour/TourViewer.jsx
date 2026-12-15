/*
  Viewer shell for the 3D tour: frame, overlays, toolbar and fallbacks.
  This file stays free of three.js: the scene (and three.js with it) is
  imported lazily, so the frame and toolbar render before the model arrives.
*/
import { useReducedMotion } from 'framer-motion'
import { Info, Maximize2, Minimize2, Moon, Rotate3d, RotateCcw, Sun, Sunset } from 'lucide-react'
import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { useT } from '../../lib/i18n'
import { Button, IconButton, Segmented, Spinner, cx } from '../ui'
import { HOTSPOTS, LIGHTING_OPTIONS, SKY, VIEW_BUTTONS } from './presets'
import { useFullscreen } from './useFullscreen'
import { isWebGLError, supportsWebGL2 } from './webgl'

const POSTER = '/tour-poster.jpg'

// The scene brings three.js with it, so it loads in its own chunk.
const Scene = lazy(() => import('./TourScene'))
const ICONS = { day: Sun, sunset: Sunset, night: Moon }

const STRINGS = {
  en: {
    light_day: 'Day',
    light_sunset: 'Sunset',
    light_night: 'Night',
    lighting_on: '{name} lighting',
    lighting: 'Lighting',
    view_overview: 'Overview',
    view_gate: 'Gate view',
    view_aerial: 'Aerial view',
    view_side: 'Side view',
    view_entrance: 'Entrance view',
    btn_gate: 'Gate view',
    btn_aerial: 'Aerial',
    btn_side: 'Side',
    view_selected: '{name} selected',
    hotspot_gate: 'Main gate',
    hotspot_entrance: 'Entrance',
    move_here: '{name}: move the camera here',
    canvas: 'Illustrative 3D model of the farmhouse, its compound wall and main gate',
    poster_alt:
      'Still image of the illustrative 3D model: a single-storey house with a verandah, inside a walled plot with a main gate',
    no_webgl_title: 'The 3D view is not available in this browser',
    no_webgl_body:
      'Here is a still of the model instead. A recent Chrome, Safari, Edge or Firefox with hardware acceleration turned on can show the 3D view.',
    load_fail_title: 'The 3D model could not load',
    load_fail_body: 'Here is a still of the model instead. Check your connection and try again.',
    try_again: 'Try again',
    loading: 'Loading the 3D model',
    loading_dots: 'Loading the 3D model…',
    disclaimer: 'Illustrative model, not an exact replica',
    hint: 'Drag to look around · Scroll or pinch to zoom',
    viewer: '3D tour viewer',
    controls: '3D view controls',
    camera_views: 'Camera views',
    reset: 'Reset view',
    rotate_stop: 'Stop auto-rotate',
    rotate_start: 'Start auto-rotate',
    rotate: 'Auto-rotate',
    fullscreen: 'Full screen',
    fullscreen_exit: 'Exit full screen',
  },
  hi: {
    light_day: 'दिन',
    light_sunset: 'शाम',
    light_night: 'रात',
    lighting_on: '{name} की रोशनी',
    lighting: 'रोशनी',
    view_overview: 'पूरा नज़ारा',
    view_gate: 'गेट से नज़ारा',
    view_aerial: 'ऊपर से नज़ारा',
    view_side: 'बगल से नज़ारा',
    view_entrance: 'प्रवेश द्वार से नज़ारा',
    btn_gate: 'गेट से',
    btn_aerial: 'ऊपर से',
    btn_side: 'बगल से',
    view_selected: '{name} चुना गया',
    hotspot_gate: 'मुख्य गेट',
    hotspot_entrance: 'प्रवेश द्वार',
    move_here: '{name}: कैमरा यहाँ ले जाएँ',
    canvas: 'फ़ार्महाउस, उसकी चारदीवारी और मुख्य गेट का अंदाज़न 3D मॉडल',
    poster_alt:
      'अंदाज़न 3D मॉडल की तस्वीर: बरामदे वाला एक मंज़िला घर, चारदीवारी से घिरे प्लॉट में, मुख्य गेट के साथ',
    no_webgl_title: 'इस ब्राउज़र में 3D व्यू नहीं खुल सकता',
    no_webgl_body:
      'इसकी जगह मॉडल की एक तस्वीर दिखा रहे हैं। हार्डवेयर एक्सेलेरेशन चालू करके नया Chrome, Safari, Edge या Firefox इस्तेमाल करें, तो 3D व्यू दिखेगा।',
    load_fail_title: '3D मॉडल लोड नहीं हो सका',
    load_fail_body: 'इसकी जगह मॉडल की एक तस्वीर दिखा रहे हैं। अपना इंटरनेट कनेक्शन देखें और फिर से कोशिश करें।',
    try_again: 'फिर से कोशिश करें',
    loading: '3D मॉडल लोड हो रहा है',
    loading_dots: '3D मॉडल लोड हो रहा है…',
    disclaimer: 'अंदाज़न मॉडल, हूबहू नकल नहीं',
    hint: 'घुमाकर देखने के लिए खींचें · ज़ूम के लिए स्क्रॉल या पिंच करें',
    viewer: '3D टूर व्यूअर',
    controls: '3D व्यू के कंट्रोल',
    camera_views: 'कैमरा व्यू',
    reset: 'व्यू रीसेट करें',
    rotate_stop: 'अपने-आप घूमना बंद करें',
    rotate_start: 'अपने-आप घूमना शुरू करें',
    rotate: 'अपने-आप घुमाएँ',
    fullscreen: 'फ़ुल स्क्रीन',
    fullscreen_exit: 'फ़ुल स्क्रीन से बाहर निकलें',
  },
  gu: {
    light_day: 'દિવસ',
    light_sunset: 'સાંજ',
    light_night: 'રાત',
    lighting_on: '{name}નો પ્રકાશ',
    lighting: 'પ્રકાશ',
    view_overview: 'આખો નજારો',
    view_gate: 'ગેટ પરથી નજારો',
    view_aerial: 'ઉપરથી નજારો',
    view_side: 'બાજુથી નજારો',
    view_entrance: 'પ્રવેશદ્વાર પરથી નજારો',
    btn_gate: 'ગેટ પરથી',
    btn_aerial: 'ઉપરથી',
    btn_side: 'બાજુથી',
    view_selected: '{name} પસંદ કર્યો',
    hotspot_gate: 'મુખ્ય ગેટ',
    hotspot_entrance: 'પ્રવેશદ્વાર',
    move_here: '{name}: કૅમેરા અહીં લઈ જાઓ',
    canvas: 'ફાર્મહાઉસ, તેની કમ્પાઉન્ડ વૉલ અને મુખ્ય ગેટનું અંદાજિત 3D મૉડલ',
    poster_alt:
      'અંદાજિત 3D મૉડલનો ફોટો: ઓસરીવાળું એક માળનું ઘર, કમ્પાઉન્ડ વૉલથી ઘેરાયેલા પ્લૉટમાં, મુખ્ય ગેટ સાથે',
    no_webgl_title: 'આ બ્રાઉઝરમાં 3D વ્યૂ ખૂલી શકતો નથી',
    no_webgl_body:
      'તેના બદલે મૉડલનો એક ફોટો બતાવીએ છીએ. હાર્ડવેર એક્સિલરેશન ચાલુ કરીને નવું Chrome, Safari, Edge કે Firefox વાપરશો તો 3D વ્યૂ દેખાશે.',
    load_fail_title: '3D મૉડલ લોડ થઈ શક્યું નથી',
    load_fail_body: 'તેના બદલે મૉડલનો એક ફોટો બતાવીએ છીએ. તમારું ઇન્ટરનેટ કનેક્શન તપાસો અને ફરી પ્રયાસ કરો.',
    try_again: 'ફરી પ્રયાસ કરો',
    loading: '3D મૉડલ લોડ થઈ રહ્યું છે',
    loading_dots: '3D મૉડલ લોડ થઈ રહ્યું છે…',
    disclaimer: 'અંદાજિત મૉડલ, હૂબહૂ નકલ નથી',
    hint: 'ચારે બાજુ જોવા માટે ખેંચો · ઝૂમ માટે સ્ક્રોલ કે પિંચ કરો',
    viewer: '3D ટૂર વ્યૂઅર',
    controls: '3D વ્યૂના કંટ્રોલ',
    camera_views: 'કૅમેરા વ્યૂ',
    reset: 'વ્યૂ રીસેટ કરો',
    rotate_stop: 'આપમેળે ફરવાનું બંધ કરો',
    rotate_start: 'આપમેળે ફરવાનું શરૂ કરો',
    rotate: 'આપમેળે ફેરવો',
    fullscreen: 'ફુલ સ્ક્રીન',
    fullscreen_exit: 'ફુલ સ્ક્રીનમાંથી બહાર નીકળો',
  },
}

/** Catches failures while loading or running the scene. */
class SceneBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) {
    return { error }
  }
  componentDidCatch(error) {
    this.props.onError?.(error)
  }
  render() {
    return this.state.error ? null : this.props.children
  }
}

function Poster({ className }) {
  const t = useT(STRINGS)
  return (
    <img
      src={POSTER}
      alt={t('poster_alt')}
      className={cx('absolute inset-0 h-full w-full object-cover', className)}
    />
  )
}

/** Shown instead of the canvas when WebGL is missing, or the model could not load. */
function Fallback({ kind, onRetry }) {
  const t = useT(STRINGS)
  const webgl = kind === 'webgl'
  return (
    <div className="absolute inset-0">
      <Poster />
      <div className="absolute inset-x-3 bottom-3 sm:inset-x-auto sm:left-4 sm:bottom-4 sm:max-w-sm">
        <div role="status" className="rounded-xl border border-line bg-surface/95 p-4 shadow-md backdrop-blur-sm">
          <p className="text-sm font-semibold text-ink">
            {webgl ? t('no_webgl_title') : t('load_fail_title')}
          </p>
          <p className="mt-1 text-[13px] leading-5 text-ink-muted">
            {webgl ? t('no_webgl_body') : t('load_fail_body')}
          </p>
          {!webgl && (
            <Button size="sm" variant="secondary" className="mt-3" onClick={onRetry}>
              <RotateCcw aria-hidden />
              {t('try_again')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function TourViewer() {
  const t = useT(STRINGS)
  const reducedMotion = !!useReducedMotion()
  const frameRef = useRef(null)
  const { mode, isFullscreen, toggle: toggleFullscreen } = useFullscreen(frameRef)

  const [webgl] = useState(() => supportsWebGL2())
  const [failure, setFailure] = useState(webgl ? null : 'webgl')
  const [ready, setReady] = useState(false)
  const [interacted, setInteracted] = useState(false)

  const [lighting, setLighting] = useState('day')
  const [view, setView] = useState({ key: 'overview', nonce: 0, instant: true })
  const [atPreset, setAtPreset] = useState('overview') // cleared once the user moves the camera
  const [autoRotate, setAutoRotate] = useState(!reducedMotion)
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    if (reducedMotion) setAutoRotate(false)
  }, [reducedMotion])

  const goTo = useCallback((key) => {
    setView((v) => ({ key, nonce: v.nonce + 1 }))
    setAtPreset(key)
    setAutoRotate(false)
    setInteracted(true)
    setAnnouncement(t('view_selected', { name: t(`view_${key}`) }))
  }, [t])

  const onInteract = useCallback(() => {
    setInteracted(true)
    setAtPreset(null)
    setAutoRotate(false)
  }, [])

  const onReady = useCallback(() => setReady(true), [])
  const onContextLost = useCallback(() => setFailure('webgl'), [])

  const onError = useCallback((error) => setFailure(isWebGLError(error) ? 'webgl' : 'load'), [])

  // Browsers remember a failed module request, so a fresh page load is the dependable retry.
  const retry = () => window.location.reload()

  const changeLighting = (value) => {
    setLighting(value)
    setAnnouncement(t('lighting_on', { name: t(`light_${value}`) }))
  }

  const lightingOptions = LIGHTING_OPTIONS.map((o) => ({ ...o, label: t(`light_${o.value}`), icon: ICONS[o.value] }))
  // Text for the in-scene hotspots and the canvas, in the guest's language.
  const sceneLabels = {
    ...Object.fromEntries(HOTSPOTS.map((h) => [h.id, t(`hotspot_${h.id}`)])),
    moveHere: (name) => t('move_here', { name }),
    canvas: t('canvas'),
  }

  const expanded = mode === 'expanded'
  const night = lighting === 'night'

  return (
    <section aria-label={t('viewer')}>
      <div
        ref={frameRef}
        className={cx(
          'flex flex-col overflow-hidden bg-surface',
          isFullscreen ? 'h-full w-full' : 'rounded-xl border border-line shadow-xs',
          expanded && 'fixed inset-0 z-[80] h-dvh',
        )}
      >
        {/* Canvas area */}
        <div
          className={cx(
            'relative isolate w-full transition-colors duration-500',
            isFullscreen ? 'min-h-0 flex-1' : 'aspect-square sm:aspect-[4/3] lg:aspect-[16/9]',
          )}
          style={{ backgroundColor: SKY[lighting] }}
        >
          {failure ? (
            <Fallback kind={failure} onRetry={retry} />
          ) : (
            <SceneBoundary onError={onError}>
              <Suspense fallback={null}>
                <div className="absolute inset-0 touch-none">
                  <Scene
                    lighting={lighting}
                    view={view}
                    autoRotate={autoRotate}
                    reducedMotion={reducedMotion}
                    onReady={onReady}
                    onInteract={onInteract}
                    onSelectView={goTo}
                    onContextLost={onContextLost}
                    labels={sceneLabels}
                  />
                </div>
              </Suspense>
            </SceneBoundary>
          )}

          {/* Loading state */}
          {!failure && (
            <div
              aria-hidden={ready}
              className={cx(
                'pointer-events-none absolute inset-0 grid place-items-center transition-opacity duration-500',
                ready ? 'opacity-0' : 'opacity-100',
              )}
              style={{ backgroundColor: SKY[lighting] }}
            >
              {!ready && (
                <div className="flex items-center gap-2.5 rounded-lg bg-surface/90 px-3.5 py-2 text-sm text-ink-muted shadow-sm ring-1 ring-line">
                  <Spinner label={t('loading')} />
                  {t('loading_dots')}
                </div>
              )}
            </div>
          )}

          {/* Disclaimer, always visible */}
          <p
            className={cx(
              'pointer-events-none absolute left-3 top-3 z-30 inline-flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium ring-1 backdrop-blur-sm',
              night ? 'bg-sand-900/75 text-sand-100 ring-white/10' : 'bg-surface/90 text-ink-muted ring-line',
            )}
          >
            <Info aria-hidden className="h-3.5 w-3.5 shrink-0" />
            {t('disclaimer')}
          </p>

          {/* Hint, until the first drag or zoom */}
          {!failure && (
            <p
              aria-hidden={interacted}
              className={cx(
                'pointer-events-none absolute inset-x-0 bottom-3 z-30 mx-auto w-fit max-w-[calc(100%-1.5rem)] rounded-full px-3 py-1.5 text-center text-xs font-medium transition-opacity duration-700',
                night ? 'bg-sand-900/75 text-sand-100' : 'bg-sand-900/70 text-white',
                ready && !interacted ? 'opacity-100' : 'opacity-0',
              )}
            >
              {t('hint')}
            </p>
          )}
        </div>

        {/* Toolbar */}
        {!failure && (
          <div
            role="toolbar"
            aria-label={t('controls')}
            className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line bg-surface px-3 py-2.5"
          >
            <Segmented label={t('lighting')} size="sm" options={lightingOptions} value={lighting} onChange={changeLighting} />

            <div role="group" aria-label={t('camera_views')} className="order-last flex min-w-0 basis-full items-center gap-1 overflow-x-auto no-scrollbar sm:order-none sm:basis-auto">
              {VIEW_BUTTONS.map((b) => (
                <Button
                  key={b.value}
                  size="sm"
                  variant={atPreset === b.value ? 'secondary' : 'ghost'}
                  aria-pressed={atPreset === b.value}
                  onClick={() => goTo(b.value)}
                >
                  {t(`btn_${b.value}`)}
                </Button>
              ))}
              <Button size="sm" variant="ghost" onClick={() => goTo('overview')}>
                <RotateCcw aria-hidden />
                {t('reset')}
              </Button>
            </div>

            <div className="ml-auto flex items-center gap-1">
              <Button
                size="sm"
                variant={autoRotate ? 'secondary' : 'ghost'}
                aria-pressed={autoRotate}
                onClick={() => setAutoRotate((v) => !v)}
                title={autoRotate ? t('rotate_stop') : t('rotate_start')}
              >
                <Rotate3d aria-hidden />
                <span className="hidden min-[400px]:inline">{t('rotate')}</span>
                <span className="sr-only min-[400px]:hidden">{t('rotate')}</span>
              </Button>
              <IconButton
                size="sm"
                variant="ghost"
                icon={isFullscreen ? Minimize2 : Maximize2}
                label={isFullscreen ? t('fullscreen_exit') : t('fullscreen')}
                onClick={toggleFullscreen}
              />
            </div>
          </div>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </section>
  )
}
