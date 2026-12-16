import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowDownUp, ArrowRight, Baby, CalendarDays, HeartHandshake, LayoutGrid, MapPinned, Navigation, Search, SearchX, Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CATEGORY_TINT, PlaceCard, PlaceCardSkeleton } from '../components/nearby/PlaceCard'
import { CATEGORY_PHOTOS, PHOTOS } from '../data/photos'
import { CATEGORIES, CATEGORY, SORTS, matchesPlace } from '../components/nearby/places'
import { NEARBY_STRINGS } from '../components/nearby/strings'
import { Alert, Button, ButtonLink, Card, EmptyState, Kbd, Page, Segmented, cx } from '../components/ui'
import { api } from '../lib/api'
import { directionsUrl, distanceKm, formatKm, mapsSearchUrl, originFromConfig } from '../lib/geo'
import { useT } from '../lib/i18n'
import { useConfig } from '../lib/useConfig'
import { useDocumentTitle } from '../lib/useDocumentTitle'

const isTyping = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))

export default function Nearby() {
  const { config } = useConfig()
  const t = useT(NEARBY_STRINGS)
  useDocumentTitle(`${t('doc_title')} · 74, Vrindavan`)
  const rawOrigin = originFromConfig(config)
  // The city-centre fallback has an English label; show it in the guest's language.
  const origin = rawOrigin.exact ? rawOrigin : { ...rawOrigin, label: t('city_centre') }

  const [places, setPlaces] = useState(null)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    setError(null)
    api.attractions().then(
      (list) => alive && setPlaces(Array.isArray(list) ? list : []),
      (e) => alive && setError(e),
    )
    return () => {
      alive = false
    }
  }, [attempt])

  const searchRef = useRef(null)

  // Filters live in the URL so a filtered view can be shared or reloaded.
  const [params, setParams] = useSearchParams()
  const cat = CATEGORY[params.get('cat')] ? params.get('cat') : 'all'
  const sort = params.get('sort') === 'az' ? 'az' : 'near'
  const urlQuery = params.get('q') || ''
  const goodFor = ['kids', 'elders'].includes(params.get('for')) ? params.get('for') : ''
  // The search box keeps its own state so fast typing never drops characters; the URL follows it.
  const [query, setQueryState] = useState(urlQuery)
  const lastWritten = useRef(urlQuery)
  useEffect(() => {
    // Back/forward or a pasted link changed ?q= from outside the input.
    if (urlQuery !== lastWritten.current) {
      lastWritten.current = urlQuery
      setQueryState(urlQuery)
    }
  }, [urlQuery])

  const update = useCallback(
    (key, value, fallback) => {
      // Read the live URL rather than a render snapshot so quick successive changes don't overwrite each other.
      const next = new URLSearchParams(window.location.search)
      if (!value || value === fallback) next.delete(key)
      else next.set(key, value)
      setParams(next, { replace: true })
    },
    [setParams],
  )
  const setCat = (v) => update('cat', v, 'all')
  const setSort = (v) => update('sort', v, 'near')
  const setGoodFor = (v) => update('for', goodFor === v ? '' : v, '')
  const setQuery = (v) => {
    setQueryState(v)
    lastWritten.current = v.trim() ? v : ''
    update('q', v.trim() ? v : '', '')
  }
  const clearAll = () => {
    setQueryState('')
    lastWritten.current = ''
    setParams({}, { replace: true })
    searchRef.current?.focus()
  }

  // Keep the selected chip visible in the horizontally scrolling row on small screens.
  const chipsRef = useRef(null)
  useEffect(() => {
    const row = chipsRef.current
    const chip = row?.querySelector('[aria-pressed="true"]')
    if (!row || !chip || row.scrollWidth <= row.clientWidth) return
    const left = chip.offsetLeft - row.offsetLeft
    if (left < row.scrollLeft || left + chip.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollTo({ left: Math.max(0, left - 16), behavior: 'smooth' })
    }
  }, [cat])

  // "/" focuses the search from anywhere on the page.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || isTyping(document.activeElement)) return
      if (document.querySelector('[role="dialog"]')) return
      e.preventDefault()
      searchRef.current?.focus()
      searchRef.current?.select()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const withDistance = useMemo(
    () => (places || []).map((p) => ({ place: p, km: distanceKm(origin, p) })),
    // origin is derived from config; recompute when the pin changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [places, origin.lat, origin.lng],
  )
  const matching = useMemo(
    () =>
      withDistance.filter(
        ({ place }) => matchesPlace(place, query) && (!goodFor || (place.good_for || []).includes(goodFor)),
      ),
    [withDistance, query, goodFor],
  )
  const counts = useMemo(() => {
    const c = { all: matching.length }
    for (const { place } of matching) c[place.category] = (c[place.category] || 0) + 1
    return c
  }, [matching])
  const visible = useMemo(() => {
    const list = cat === 'all' ? matching : matching.filter(({ place }) => place.category === cat)
    return [...list].sort(sort === 'az' ? (a, b) => a.place.name.localeCompare(b.place.name) : (a, b) => a.km - b.km)
  }, [matching, cat, sort])

  const loading = !places && !error

  // The full list scrolls inside its own panel; start it at the top whenever the filters change.
  const listRef = useRef(null)
  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 })
  }, [cat, query, goodFor, sort])
  const filtered = cat !== 'all' || query.trim() !== '' || goodFor !== ''
  const catName = cat === 'all' ? '' : t(`cat_${cat}`)
  const sorts = SORTS.map((o) => ({ ...o, label: t(`sort_${o.value}`) }))

  const reducedMotion = useReducedMotion()
  const picks = useMemo(() => [...withDistance].sort((a, b) => a.km - b.km).slice(0, 3), [withDistance])
  const nearestKm = picks[0]?.km
  const showPicks = !filtered && !loading && !error && picks.length > 0

  return (
    <Page className="pb-14">
      {/* Hero banner */}
      <section className="relative isolate overflow-hidden">
        <motion.img
          src={PHOTOS.bridge.src}
          alt=""
          initial={{ scale: 1.15 }}
          animate={{ scale: 1 }}
          transition={{ duration: reducedMotion ? 0 : 8, ease: 'easeOut' }}
          className="absolute inset-0 -z-10 h-full w-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/55 via-black/45 to-[#2a160f]/90" />
        <div className="container-page pb-24 pt-14 text-white sm:pb-32 sm:pt-24">
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider ring-1 ring-white/25 backdrop-blur"
          >
            <Sparkles aria-hidden className="h-3.5 w-3.5 text-marigold-300" /> {t('hero_kicker')}
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.6 }}
            className="mt-4 max-w-3xl font-display text-4xl font-semibold leading-[1.05] !text-white sm:text-6xl"
          >
            {t('title')}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="mt-4 max-w-2xl text-base leading-7 text-white/85 sm:text-lg"
          >
            {t('description')}
          </motion.p>
          <motion.dl
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.1, delayChildren: 0.35 } } }}
            className="mt-8 grid max-w-xl grid-cols-3 gap-3"
          >
            {[
              [places ? places.length : '–', t('stat_places')],
              [CATEGORIES.length, t('stat_categories')],
              [Number.isFinite(nearestKm) ? formatKm(nearestKm) : '–', t('stat_nearest')],
            ].map(([value, label]) => (
              <motion.div
                key={label}
                variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
                className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/20 backdrop-blur"
              >
                <dt className="sr-only">{label}</dt>
                <dd className="font-display text-2xl font-semibold sm:text-3xl">{value}</dd>
                <dd className="text-[11px] leading-4 text-white/75 sm:text-xs">{label}</dd>
              </motion.div>
            ))}
          </motion.dl>
        </div>
        <a
          href={PHOTOS.bridge.page}
          target="_blank"
          rel="noreferrer"
          className="absolute bottom-16 right-3 inline-flex min-h-6 items-center text-[10px] text-white/55 hover:underline sm:bottom-24 sm:right-6"
        >
          {t('photo_credit', { author: PHOTOS.bridge.author })}
        </a>
      </section>

      {/* Floating search and sort */}
      <div className="container-page relative z-10 -mt-12 sm:-mt-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col gap-3 rounded-3xl bg-white p-3 shadow-[0_24px_60px_-28px_rgba(63,28,20,0.55)] ring-1 ring-sand-200 sm:p-4 lg:flex-row lg:items-center"
        >
          <div className="relative flex-1">
            <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-subtle" />
            <input
              ref={searchRef}
              type="search"
              aria-label={t('search_label')}
              placeholder={t('search_placeholder')}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  if (query) {
                    e.preventDefault()
                    setQuery('')
                  } else e.currentTarget.blur()
                }
              }}
              className="h-12 w-full rounded-2xl bg-sand-50 pl-11 pr-11 text-base text-ink outline-none ring-1 ring-sand-200 transition placeholder:text-ink-subtle focus:bg-white focus:ring-2 focus:ring-forest-500 [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  searchRef.current?.focus()
                }}
                aria-label={t('clear_search')}
                className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-xl text-ink-subtle hover:text-ink"
              >
                <X aria-hidden className="h-4 w-4" />
              </button>
            ) : (
              <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 lg:block">
                <Kbd>/</Kbd>
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[
              ['kids', Baby, t('kids_only')],
              ['elders', HeartHandshake, t('elders_only')],
            ].map(([value, Icon, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={goodFor === value}
                onClick={() => setGoodFor(value)}
                className={cx(
                  'inline-flex h-11 shrink-0 items-center gap-1.5 rounded-2xl px-3.5 text-sm font-medium ring-1 transition',
                  goodFor === value ? 'bg-forest-700 text-white ring-forest-700' : 'bg-white text-ink ring-sand-200 hover:bg-sand-50',
                )}
              >
                <Icon aria-hidden className="h-4 w-4" /> {label}
              </button>
            ))}
            <Segmented label={t('sort_label')} value={sort} onChange={setSort} options={sorts} size="sm" className="shrink-0" />
          </div>
        </motion.div>
      </div>

      <div className="container-page">
        <p className="mt-4 flex items-start gap-2 text-[13px] leading-5 text-ink-subtle">
          <MapPinned aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{origin.exact ? t('dist_exact', { origin: origin.label }) : t('dist_city')}</span>
        </p>

        {/* Category tiles */}
        <h2 className="mt-10 font-display text-2xl font-semibold text-ink sm:text-3xl">{t('browse_title')}</h2>
        <div
          ref={chipsRef}
          role="group"
          aria-label={t('filter_label')}
          className="no-scrollbar -mx-4 mt-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-7"
        >
          {[{ value: 'all', icon: LayoutGrid }, ...CATEGORIES].map((c, i) => {
            const selected = cat === c.value
            const photo = c.value === 'all' ? PHOTOS.star : CATEGORY_PHOTOS[c.value]
            const Icon = c.icon
            const count = places && !error ? counts[c.value] || 0 : null
            return (
              <motion.button
                key={c.value}
                type="button"
                aria-pressed={selected}
                onClick={() => setCat(c.value)}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 * i }}
                whileTap={{ scale: 0.96 }}
                className="group relative h-28 w-32 shrink-0 snap-start overflow-hidden rounded-2xl text-left sm:h-32 sm:w-auto"
              >
                <img src={photo.thumb} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-110" />
                <span className={cx('absolute inset-0 transition', selected ? 'bg-forest-900/55' : 'bg-gradient-to-t from-black/75 via-black/25 to-black/5')} />
                {selected && (
                  <motion.span layoutId="cat-ring" className="absolute inset-0 rounded-2xl ring-[3px] ring-inset ring-marigold-300" />
                )}
                <span className="absolute inset-x-2.5 bottom-2.5 text-white">
                  <span className={cx('mb-1.5 inline-grid h-7 w-7 place-items-center rounded-lg', c.value === 'all' ? 'bg-white text-ink' : CATEGORY_TINT[c.value])}>
                    <Icon aria-hidden className="h-4 w-4" />
                  </span>
                  <span className="block text-sm font-semibold leading-tight">{c.value === 'all' ? t('all_places') : t(`cat_${c.value}`)}</span>
                  {count !== null && <span className="text-[11px] text-white/80">{t('count', { n: count, cat: '', q: '' })}</span>}
                </span>
              </motion.button>
            )
          })}
        </div>

        {/* Closest picks */}
        <AnimatePresence>
          {showPicks && (
            <motion.section
              key="picks"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-10 flex items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-ink sm:text-3xl">{t('picks_title')}</h2>
                  <p className="mt-1 text-sm text-ink-subtle">{t('picks_sub')}</p>
                </div>
              </div>
              <div className="no-scrollbar -mx-4 mt-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
                {picks.map(({ place, km }, i) => {
                  const photo = CATEGORY_PHOTOS[place.category] || PHOTOS.star
                  const Icon = CATEGORY[place.category]?.icon || MapPinned
                  return (
                    <motion.a
                      key={place.id}
                      href={directionsUrl(place, origin)}
                      target="_blank"
                      rel="noreferrer"
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.08 }}
                      whileHover={{ y: -6 }}
                      className="group relative block h-72 w-[80%] shrink-0 snap-start overflow-hidden rounded-3xl shadow-[0_20px_50px_-28px_rgba(63,28,20,0.7)] md:w-auto"
                    >
                      <img src={photo.srcSmall} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-110" />
                      <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                      <span className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-ink">
                        <span className="text-forest-700">#{i + 1}</span> · {formatKm(km)}
                      </span>
                      <span className="absolute inset-x-4 bottom-4 text-white">
                        <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', CATEGORY_TINT[place.category])}>
                          <Icon aria-hidden className="h-3 w-3" /> {t(`cat_${place.category}`)}
                        </span>
                        <span className="mt-2 line-clamp-2 font-display text-xl font-semibold leading-tight lg:text-2xl">{place.name}</span>
                        <span className="mt-1 line-clamp-2 text-sm text-white/80">{place.summary}</span>
                        <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-marigold-200">
                          <Navigation aria-hidden className="h-4 w-4" /> {t('directions')}
                          <ArrowRight aria-hidden className="h-4 w-4 transition group-hover:translate-x-1" />
                        </span>
                      </span>
                    </motion.a>
                  )
                })}
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* All places */}
        <div className="mt-12 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-ink sm:text-3xl">{catName || t('results_title')}</h2>
            <p aria-live="polite" className="mt-1 text-[13px] text-ink-subtle">
              {loading ? t('loading') : error ? '' : t('count', { n: visible.length, cat: catName, q: query.trim() })}
            </p>
          </div>
          {filtered && !loading && !error && (
            <button type="button" onClick={clearAll} className="link min-h-11 text-sm">
              {t('clear_filters')}
            </button>
          )}
        </div>

        <div className="mt-4">
          {error ? (
            <Alert
              tone="error"
              title={t('error_title')}
              action={
                <Button size="sm" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
                  {t('retry')}
                </Button>
              }
            >
              {t('error_body')}
            </Alert>
          ) : loading ? (
            <div aria-hidden className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <PlaceCardSkeleton key={i} />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <Card>
              <EmptyState
                icon={SearchX}
                title={t('empty_title')}
                description={query.trim() ? t('empty_query', { cat: catName, q: query.trim() }) : t('empty_cat')}
                action={
                  <Button variant="secondary" onClick={clearAll}>
                    {t('clear_filters')}
                  </Button>
                }
              />
            </Card>
          ) : (
            <>
            <div className="relative rounded-3xl border border-sand-200 bg-sand-50/70 shadow-inner">
              <div
                ref={listRef}
                role="region"
                tabIndex={0}
                aria-label={catName || t('results_title')}
                className="scroll-panel max-h-[68svh] overflow-y-auto rounded-3xl p-3 focus-visible:outline-2 focus-visible:outline-offset-2 sm:max-h-[720px] sm:p-5"
              >
                <motion.ul layout className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                  <AnimatePresence mode="popLayout">
                    {visible.map(({ place, km }, i) => (
                      <motion.li key={place.id} layout>
                        <PlaceCard
                          place={place}
                          km={km}
                          origin={origin}
                          index={i}
                          directions={directionsUrl(place, origin)}
                          mapsUrl={mapsSearchUrl(place)}
                        />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </motion.ul>
              </div>
              {visible.length > 2 && (
                <div aria-hidden className="pointer-events-none absolute inset-x-1 bottom-0 h-10 rounded-b-3xl bg-gradient-to-t from-sand-50 to-transparent" />
              )}
            </div>
            {visible.length > 2 && (
              <p className="mt-2 flex items-center justify-center gap-1.5 text-[12px] text-ink-subtle">
                <ArrowDownUp aria-hidden className="h-3.5 w-3.5" />
                {t('scroll_hint')}
              </p>
            )}
            </>
          )}
        </div>

        {/* Closing banner */}
        <section className="relative isolate mt-14 overflow-hidden rounded-3xl">
          <img src={PHOTOS.sunset.srcSmall} alt="" loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#2a160f]/90 via-[#2a160f]/70 to-transparent" />
          <div className="flex flex-col gap-5 p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-10">
            <div className="max-w-lg">
              <h2 className="font-display text-3xl font-semibold !text-white">{t('cta_title')}</h2>
              <p className="mt-2 text-white/85">{t('cta_body')}</p>
            </div>
            <ButtonLink to="/#book" variant="primary" size="lg" className="max-sm:w-full">
              <CalendarDays aria-hidden /> {t('plan_cta')} <ArrowRight aria-hidden />
            </ButtonLink>
          </div>
        </section>
        <p className="mt-3 text-[11px] text-ink-subtle">{t('photos_note')}</p>
      </div>
    </Page>
  )
}
