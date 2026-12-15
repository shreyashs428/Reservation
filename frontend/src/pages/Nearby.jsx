import { CalendarDays, MapPinned, Search, SearchX, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PlaceCard, PlaceCardSkeleton } from '../components/nearby/PlaceCard'
import { CATEGORIES, CATEGORY, SORTS, matchesPlace } from '../components/nearby/places'
import { NEARBY_STRINGS } from '../components/nearby/strings'
import { Alert, Button, ButtonLink, Card, Chip, EmptyState, Field, Kbd, Page, PageHeader, Segmented } from '../components/ui'
import { api } from '../lib/api'
import { directionsUrl, distanceKm, mapsSearchUrl, originFromConfig } from '../lib/geo'
import { useT } from '../lib/i18n'
import { useConfig } from '../lib/useConfig'

const isTyping = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))

export default function Nearby() {
  const { config } = useConfig()
  const t = useT(NEARBY_STRINGS)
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
  const matching = useMemo(() => withDistance.filter(({ place }) => matchesPlace(place, query)), [withDistance, query])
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
  const filtered = cat !== 'all' || query.trim() !== ''
  const catName = cat === 'all' ? '' : t(`cat_${cat}`)
  const sorts = SORTS.map((o) => ({ ...o, label: t(`sort_${o.value}`) }))

  return (
    <Page className="container-page py-10 sm:py-14">
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('description')}
      />
      <p className="mt-4 flex items-start gap-2 text-[13px] leading-5 text-ink-subtle">
        <MapPinned aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {origin.exact ? (
          <span>{t('dist_exact', { origin: origin.label })}</span>
        ) : (
          <span>{t('dist_city')}</span>
        )}
      </p>

      {/* Toolbar */}
      <div className="mt-8 space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-sm">
            <Field
              ref={searchRef}
              type="search"
              icon={Search}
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
                  } else {
                    e.currentTarget.blur()
                  }
                }
              }}
              inputClassName="pr-10 [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  searchRef.current?.focus()
                }}
                aria-label={t('clear_search')}
                className="absolute right-0 top-0 grid h-10 w-10 place-items-center rounded-lg text-ink-subtle transition-colors duration-150 hover:text-ink"
              >
                <X aria-hidden className="h-4 w-4" />
              </button>
            ) : (
              <span aria-hidden className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 lg:block">
                <Kbd>/</Kbd>
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-3 md:justify-end">
            <span aria-hidden className="text-[13px] text-ink-subtle">
              {t('sort')}
            </span>
            <Segmented label={t('sort_label')} value={sort} onChange={setSort} options={sorts} size="sm" />
          </div>
        </div>

        <div
          ref={chipsRef}
          role="group"
          aria-label={t('filter_label')}
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
        >
          <Chip selected={cat === 'all'} onClick={() => setCat('all')} count={places && !error ? counts.all : undefined}>
            {t('all')}
          </Chip>
          {CATEGORIES.map((c) => (
            <Chip
              key={c.value}
              icon={c.icon}
              selected={cat === c.value}
              onClick={() => setCat(c.value)}
              count={places && !error ? counts[c.value] || 0 : undefined}
            >
              {t(`cat_${c.value}`)}
            </Chip>
          ))}
        </div>
      </div>

      <div className="mt-5 flex min-h-5 items-center justify-between gap-3">
        <p aria-live="polite" className="text-[13px] text-ink-subtle">
          {loading
            ? t('loading')
            : error
              ? ''
              : t('count', { n: visible.length, cat: catName, q: query.trim() })}
        </p>
        {filtered && !loading && !error && visible.length > 0 && (
          <button type="button" onClick={clearAll} className="link text-[13px]">
            {t('clear_filters')}
          </button>
        )}
      </div>

      <div className="mt-3">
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
          <div aria-hidden className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map(({ place, km }) => (
              <li key={place.id}>
                <PlaceCard
                  place={place}
                  km={km}
                  origin={origin}
                  directions={directionsUrl(place, origin)}
                  mapsUrl={mapsSearchUrl(place)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <Card className="mt-12 flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-forest-50 text-forest-700">
            <CalendarDays aria-hidden className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold text-ink">{t('plan_title')}</h2>
            <p className="mt-0.5 text-sm text-ink-subtle">{t('plan_body')}</p>
          </div>
        </div>
        <ButtonLink to="/#book" variant="primary" className="max-sm:w-full">
          {t('plan_cta')}
        </ButtonLink>
      </Card>
    </Page>
  )
}
