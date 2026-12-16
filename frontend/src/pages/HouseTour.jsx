import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Info, Map as MapIcon, Pause, Play } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ButtonLink, Card, Page, PageHeader, cx } from '../components/ui'
import { TOUR_ROOMS as ROOMS } from '../data/tour'
import { useT } from '../lib/i18n'
import { useConfig } from '../lib/useConfig'

const SLIDE_MS = 6500


const STRINGS = {
  en: {
    doc_title: 'House tour · {name}',
    eyebrow: 'House tour',
    title: 'Step inside',
    description: 'Walk room by room through a farmhouse like ours: from the gate to the verandah swing and the garden at sunset.',
    sample_title: 'Sample photos',
    sample_body: 'These are freely licensed photos of similar homes, used to show the feel of a stay. They are not photos of the actual farmhouse.',
    room_of: 'Room {n} of {total}',
    prev: 'Previous room',
    next: 'Next room',
    play: 'Play the walkthrough',
    pause: 'Pause the walkthrough',
    plan: 'Floor plan',
    plan_hint: 'Tap a room to go there.',
    credits: 'Photo credits',
    credit_line: 'Photo by {author} on Unsplash',
    license: 'All photos: Unsplash License, free to use.',
    swipe: 'Swipe or use the arrow keys',
    like: 'Ready to stay?',
    check_dates: 'Check dates',
    see_map: 'See it on the 3D map',
    r_arrive: 'Arrival',
    r_arrive_d: 'Pull in past the gate to a quiet house set back from the road, with space to park and stretch your legs.',
    r_door: 'Front door',
    r_door_d: 'A carved wooden door with a scalloped arch welcomes you in.',
    r_verandah: 'Verandah',
    r_verandah_d: 'The family favourite: chairs and a swing in the shade for morning tea and long evening chats.',
    r_living: 'Living room',
    r_living_d: 'Soft sofas, warm light and room for everyone to gather after a day out.',
    r_dining: 'Dining',
    r_dining_d: 'A long wooden table for shared meals and late-night card games.',
    r_kitchen: 'Kitchen',
    r_kitchen_d: 'A rustic kitchen with the basics to cook a family meal or warm up a takeaway.',
    r_bedroom: 'Bedroom',
    r_bedroom_d: 'Calm, simple bedrooms with fresh linen for a good night’s sleep.',
    r_bathroom: 'Bathroom',
    r_bathroom_d: 'Clean bathrooms with hot water, towels and the essentials.',
    r_nook: 'Reading nook',
    r_nook_d: 'A bench by a big window: the best seat in the house for a book or a nap.',
    r_garden: 'Garden at sunset',
    r_garden_d: 'End the day outside as the sun drops behind the fields.',
  },
  hi: {
    doc_title: 'घर का टूर · {name}',
    eyebrow: 'घर का टूर',
    title: 'अंदर आइए',
    description: 'हमारे जैसे फ़ार्महाउस में कमरा-दर-कमरा घूमिए: गेट से बरामदे के झूले और शाम के बगीचे तक।',
    sample_title: 'नमूना तस्वीरें',
    sample_body: 'ये मिलते-जुलते घरों की मुफ़्त लाइसेंस वाली तस्वीरें हैं, ठहरने का एहसास दिखाने के लिए। ये असली फ़ार्महाउस की तस्वीरें नहीं हैं।',
    room_of: 'कमरा {n} / {total}',
    prev: 'पिछला कमरा',
    next: 'अगला कमरा',
    play: 'टूर चलाएँ',
    pause: 'टूर रोकें',
    plan: 'नक्शा',
    plan_hint: 'किसी कमरे पर टैप करें।',
    credits: 'फ़ोटो क्रेडिट',
    credit_line: '{author} की फ़ोटो, Unsplash पर',
    license: 'सभी फ़ोटो: Unsplash लाइसेंस, इस्तेमाल के लिए मुफ़्त।',
    swipe: 'स्वाइप करें या ऐरो की दबाएँ',
    like: 'ठहरने के लिए तैयार?',
    check_dates: 'तारीखें देखें',
    see_map: '3D मैप पर देखें',
    r_arrive: 'पहुँचना',
    r_door: 'मुख्य दरवाज़ा',
    r_verandah: 'बरामदा',
    r_living: 'बैठक',
    r_dining: 'डाइनिंग',
    r_kitchen: 'रसोई',
    r_bedroom: 'शयनकक्ष',
    r_bathroom: 'बाथरूम',
    r_nook: 'पढ़ने का कोना',
    r_garden: 'शाम का बगीचा',
  },
  gu: {
    doc_title: 'ઘરની ટૂર · {name}',
    eyebrow: 'ઘરની ટૂર',
    title: 'અંદર આવો',
    description: 'અમારા જેવા ફાર્મહાઉસમાં રૂમે-રૂમ ફરો: ગેટથી ઓસરીના હીંચકા અને સાંજના બગીચા સુધી.',
    sample_title: 'નમૂનાના ફોટા',
    sample_body: 'આ મળતાં ઘરોના મફત લાઇસન્સવાળા ફોટા છે, રોકાણનો અહેસાસ બતાવવા માટે. આ અસલ ફાર્મહાઉસના ફોટા નથી.',
    room_of: 'રૂમ {n} / {total}',
    prev: 'પાછલો રૂમ',
    next: 'આગલો રૂમ',
    play: 'ટૂર ચલાવો',
    pause: 'ટૂર રોકો',
    plan: 'નકશો',
    plan_hint: 'કોઈ રૂમ પર ટૅપ કરો.',
    credits: 'ફોટો ક્રેડિટ',
    credit_line: '{author} નો ફોટો, Unsplash પર',
    license: 'બધા ફોટા: Unsplash લાઇસન્સ, વાપરવા માટે મફત.',
    swipe: 'સ્વાઇપ કરો અથવા એરો કી દબાવો',
    like: 'રોકાવા તૈયાર?',
    check_dates: 'તારીખો જુઓ',
    see_map: '3D નકશા પર જુઓ',
    r_arrive: 'આગમન',
    r_door: 'મુખ્ય દરવાજો',
    r_verandah: 'ઓસરી',
    r_living: 'બેઠક',
    r_dining: 'ડાઇનિંગ',
    r_kitchen: 'રસોડું',
    r_bedroom: 'શયનખંડ',
    r_bathroom: 'બાથરૂમ',
    r_nook: 'વાંચવાનો ખૂણો',
    r_garden: 'સાંજનો બગીચો',
  },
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

function FloorPlan({ index, onPick, t }) {
  return (
    <svg viewBox="0 0 100 70" className="h-auto w-full" role="group" aria-label={t('plan')}>
      <rect x="2" y="1" width="96" height="68" rx="3" className="fill-sand-50 stroke-sand-300" strokeWidth="0.6" />
      {ROOMS.map((room, i) => {
        const [x, y, w, h] = room.plan
        const active = i === index
        return (
          <g
            key={room.id}
            onClick={() => onPick(i)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onPick(i)
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={t(`r_${room.id}`)}
            aria-current={active ? 'step' : undefined}
            className="cursor-pointer outline-none focus-visible:[&>rect]:stroke-forest-700 focus-visible:[&>rect]:[stroke-width:1]"
          >
            <motion.rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx="1.2"
              animate={{ opacity: active ? 1 : 0.85 }}
              className={cx(active ? 'fill-forest-600' : 'fill-white hover:fill-forest-100', 'stroke-sand-400 transition-colors')}
              strokeWidth="0.4"
            />
            <text
              x={x + w / 2}
              y={y + h / 2 + 1.2}
              textAnchor="middle"
              className={cx('pointer-events-none select-none text-[2.5px] font-medium', active ? 'fill-white' : 'fill-ink-muted')}
            >
              {t(`r_${room.id}`)}
            </text>
            <title>{t(`r_${room.id}`)}</title>
          </g>
        )
      })}
      {index !== null && (
        <motion.circle
          r="1.6"
          className="fill-marigold-400"
          initial={false}
          cx={ROOMS[index].plan[0] + ROOMS[index].plan[2] / 2}
          cy={ROOMS[index].plan[1] + ROOMS[index].plan[3] - 2}
          animate={{ cx: ROOMS[index].plan[0] + ROOMS[index].plan[2] / 2, cy: ROOMS[index].plan[1] + ROOMS[index].plan[3] - 2 }}
          transition={{ type: 'spring', stiffness: 120, damping: 16 }}
        />
      )}
    </svg>
  )
}

export default function HouseTour() {
  const { config } = useConfig()
  const name = config?.property_name || '74, Vrindavan'
  const t = useT(STRINGS)
  const reducedMotion = useReducedMotion()
  useDocumentTitle(t('doc_title', { name }))

  const [index, setIndex] = useState(0)
  const [dir, setDir] = useState(1)
  const [playing, setPlaying] = useState(!reducedMotion)
  const stripRef = useRef(null)
  const total = ROOMS.length
  const room = ROOMS[index]

  const go = useCallback(
    (next, manual = true) => {
      setDir(next > index || (index === total - 1 && next === 0) ? 1 : -1)
      setIndex((next + total) % total)
      if (manual) setPlaying(false)
    },
    [index, total],
  )

  useEffect(() => {
    if (!playing) return undefined
    const id = setTimeout(() => go(index + 1, false), SLIDE_MS)
    return () => clearTimeout(id)
  }, [playing, index, go])

  useEffect(() => {
    const onKey = (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return
      if (e.key === 'ArrowRight') go(index + 1)
      if (e.key === 'ArrowLeft') go(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, go])

  useEffect(() => {
    // Keep the current thumbnail in view without moving the page.
    const strip = stripRef.current
    const el = strip?.children[index]
    if (strip && el) strip.scrollTo({ left: el.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' })
  }, [index])

  // Warm the cache for the next photo.
  useEffect(() => {
    const img = new Image()
    img.src = ROOMS[(index + 1) % total].photo.src
  }, [index, total])

  return (
    <Page className="container-page py-8 sm:py-14">
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />

      <div className="mt-6 grid gap-5 sm:mt-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="relative h-[62svh] min-h-[340px] overflow-hidden rounded-3xl bg-ink shadow-[0_20px_60px_-25px_rgba(63,28,20,0.5)] sm:h-[540px]">
            <AnimatePresence initial={false} custom={dir}>
              <motion.div
                key={room.id}
                custom={dir}
                initial={{ opacity: 0, x: reducedMotion ? 0 : dir * 60 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: reducedMotion ? 0 : dir * -60 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.25}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60) go(index + 1)
                  else if (info.offset.x > 60) go(index - 1)
                }}
                className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing"
              >
                <motion.img
                  src={room.photo.src}
                  srcSet={`${room.photo.srcSmall} 800w, ${room.photo.src} 1600w`}
                  sizes="(min-width: 1024px) 900px, 100vw"
                  alt={t(`r_${room.id}`)}
                  draggable={false}
                  initial={{ scale: 1.12 }}
                  animate={{ scale: reducedMotion ? 1.02 : 1.0 }}
                  transition={{ duration: SLIDE_MS / 1000 + 1, ease: 'linear' }}
                  className="h-full w-full select-none object-cover"
                />
              </motion.div>
            </AnimatePresence>

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/30" />

            <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-marigold-700 shadow-sm sm:left-4 sm:top-4">
              {t('sample_title')}
            </div>
            <div className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/45 px-3 py-1.5 text-xs font-medium text-white backdrop-blur sm:right-4 sm:top-4">
              {t('room_of', { n: index + 1, total })}
            </div>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 pb-20 sm:p-7 sm:pb-24">
              <AnimatePresence mode="wait">
                <motion.div
                  key={room.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.45, delay: 0.15 }}
                >
                  <h2 className="font-display text-3xl font-semibold text-white drop-shadow sm:text-5xl">{t(`r_${room.id}`)}</h2>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-white/85 sm:text-base">{t(`r_${room.id}_d`)}</p>
                  <a
                    href={room.photo.page}
                    target="_blank"
                    rel="noreferrer"
                    className="pointer-events-auto mt-1 inline-flex min-h-6 items-center text-[11px] text-white/60 underline-offset-2 hover:underline"
                  >
                    {t('credit_line', { author: room.photo.author })}
                  </a>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="absolute inset-x-3 bottom-3 flex items-center gap-2 sm:inset-x-5 sm:bottom-5">
              <button type="button" onClick={() => go(index - 1)} aria-label={t('prev')} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/90 text-ink shadow transition hover:bg-white">
                <ChevronLeft aria-hidden className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? t('pause') : t('play')}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-forest-700 text-white shadow transition hover:bg-forest-800"
              >
                {playing ? <Pause aria-hidden className="h-5 w-5" /> : <Play aria-hidden className="h-5 w-5" />}
              </button>
              <div className="flex h-11 flex-1 items-center gap-1 px-1" aria-hidden>
                {ROOMS.map((r, i) => (
                  <span key={r.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
                    {i < index && <span className="block h-full w-full bg-white" />}
                    {i === index && (
                      <motion.span
                        key={`${r.id}-${playing}`}
                        className="block h-full bg-white"
                        initial={{ width: playing ? '0%' : '100%' }}
                        animate={{ width: '100%' }}
                        transition={{ duration: playing ? SLIDE_MS / 1000 : 0, ease: 'linear' }}
                      />
                    )}
                  </span>
                ))}
              </div>
              <button type="button" onClick={() => go(index + 1)} aria-label={t('next')} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/90 text-ink shadow transition hover:bg-white">
                <ChevronRight aria-hidden className="h-5 w-5" />
              </button>
            </div>
          </div>

          <p className="mt-2 text-center text-xs text-ink-subtle">{t('swipe')}</p>

          <div ref={stripRef} className="no-scrollbar mt-3 flex snap-x gap-2 overflow-x-auto pb-1">
            {ROOMS.map((r, i) => (
              <button
                key={r.id}
                type="button"
                onClick={() => go(i)}
                aria-current={i === index ? 'step' : undefined}
                className={cx(
                  'group relative h-20 w-28 shrink-0 snap-start overflow-hidden rounded-xl ring-2 transition sm:h-24 sm:w-36',
                  i === index ? 'ring-forest-600' : 'ring-transparent opacity-80 hover:opacity-100',
                )}
              >
                <img src={r.photo.thumb} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1 pt-4 text-left text-[11px] font-medium text-white">
                  {t(`r_${r.id}`)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <Card className="p-4">
            <h2 className="text-sm font-semibold text-ink">{t('plan')}</h2>
            <p className="text-xs text-ink-subtle">{t('plan_hint')}</p>
            <div className="mx-auto mt-3 max-w-md">
              <FloorPlan index={index} onPick={(i) => go(i)} t={t} />
            </div>
            {/* The plan's rooms are small on a phone, so phones and tablets also get a list of rooms to tap. */}
            <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:hidden">
              {ROOMS.map((r, i) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => go(i)}
                    aria-current={i === index ? 'step' : undefined}
                    className={cx(
                      'flex min-h-11 w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-600',
                      i === index ? 'border-forest-600 bg-forest-600 text-white' : 'border-line bg-white text-ink hover:bg-forest-50',
                    )}
                  >
                    <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs', i === index ? 'bg-white/20' : 'bg-sand-100 text-ink-muted')}>{i + 1}</span>
                    <span className="min-w-0 leading-tight">{t(`r_${r.id}`)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-marigold-50 text-marigold-700">
                <Info aria-hidden className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-ink">{t('sample_title')}</h2>
                <p className="mt-1 text-xs leading-5 text-ink-subtle">{t('sample_body')}</p>
              </div>
            </div>
          </Card>
          <Card className="flex flex-col gap-2 p-4">
            <p className="text-sm text-ink-muted">{t('like')}</p>
            <ButtonLink to="/#book" variant="primary">
              <CalendarDays aria-hidden /> {t('check_dates')} <ArrowRight aria-hidden />
            </ButtonLink>
            <ButtonLink to="/map" variant="secondary">
              <MapIcon aria-hidden /> {t('see_map')}
            </ButtonLink>
          </Card>
        </div>
      </div>

      <details className="group mt-8 rounded-2xl bg-white p-4 ring-1 ring-sand-200">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold text-ink">
          {t('credits')}
          <ChevronRight aria-hidden className="h-4 w-4 transition group-open:rotate-90" />
        </summary>
        <p className="mt-2 text-xs text-ink-subtle">{t('license')}</p>
        <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-xs text-ink-muted sm:grid-cols-2">
          {ROOMS.map((r) => (
            <li key={r.id}>
              {t(`r_${r.id}`)}:{' '}
              <a href={r.photo.page} target="_blank" rel="noreferrer" className="text-forest-700 hover:underline">
                {r.photo.author}
              </a>
            </li>
          ))}
        </ul>
      </details>
    </Page>
  )
}
