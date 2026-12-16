import { motion } from 'framer-motion'
import { Baby, CalendarRange, Clock, HeartHandshake, Lightbulb, MapPin, Navigation, SquareArrowOutUpRight } from 'lucide-react'
import { useState } from 'react'
import { CATEGORY_PHOTOS } from '../../data/photos'
import { formatKm } from '../../lib/geo'
import { useT } from '../../lib/i18n'
import { Skeleton, cx } from '../ui'
import { CATEGORY, dashed } from './places'
import { NEARBY_STRINGS } from './strings'

/* Category accent colours for the badge on the photo. */
export const CATEGORY_TINT = {
  heritage: 'bg-marigold-400 text-marigold-900',
  spiritual: 'bg-forest-500 text-white',
  nature: 'bg-olive-500 text-white',
  family: 'bg-forest-300 text-forest-950',
  food: 'bg-clay-400 text-white',
  daytrip: 'bg-sand-800 text-white',
}

// Shift the crop a little per place so cards in one category don't look identical.
const focus = (id) => `${30 + ((String(id).length * 17 + String(id).charCodeAt(0)) % 40)}% 50%`

export function PlaceCard({ place, km, origin, directions, mapsUrl, index = 0 }) {
  const t = useT(NEARBY_STRINGS)
  const cat = CATEGORY[place.category]
  const Icon = cat?.icon || MapPin
  const photo = CATEGORY_PHOTOS[place.category]
  const [tipOpen, setTipOpen] = useState(false)

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.4, delay: Math.min(index, 8) * 0.04, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -6 }}
      className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-[0_10px_30px_-18px_rgba(63,28,20,0.45)] ring-1 ring-sand-200 transition-shadow hover:shadow-[0_24px_50px_-24px_rgba(63,28,20,0.55)]"
    >
      <div className="relative h-40 overflow-hidden sm:h-44">
        {photo ? (
          <img
            src={photo.srcSmall}
            alt=""
            loading="lazy"
            style={{ objectPosition: focus(place.id) }}
            className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-forest-200 to-marigold-200" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
        <span
          className={cx(
            'absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm',
            CATEGORY_TINT[place.category] || 'bg-white text-ink',
          )}
        >
          <Icon aria-hidden className="h-3.5 w-3.5" />
          {cat ? t(`cat_${cat.value}`) : place.category}
        </span>
        {Number.isFinite(km) && (
          <span
            title={t('distance_title', { origin: origin.label })}
            className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-ink shadow-sm backdrop-blur"
          >
            <Navigation aria-hidden className="h-3 w-3 text-forest-600" />
            <span className="sr-only">{t('distance')}</span>
            {formatKm(km)}
          </span>
        )}
        <div className="absolute inset-x-3 bottom-3">
          <h3 className="font-display text-xl font-semibold leading-tight text-white drop-shadow">{place.name}</h3>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-white/85">
            <MapPin aria-hidden className="h-3 w-3" /> {place.area}
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-sm leading-6 text-ink-muted">{place.summary}</p>

        <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
          {place.time_needed && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sand-50 px-2.5 py-1 text-ink-muted ring-1 ring-sand-200">
              <Clock aria-hidden className="h-3 w-3" />
              <span className="sr-only">{t('time_needed')}: </span>
              {dashed(place.time_needed)}
            </span>
          )}
          {place.best_time && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sand-50 px-2.5 py-1 text-ink-muted ring-1 ring-sand-200">
              <CalendarRange aria-hidden className="h-3 w-3" />
              {t('best')}
              {dashed(place.best_time)}
            </span>
          )}
          {place.good_for?.includes('kids') && (
            <span className="inline-flex items-center gap-1 rounded-full bg-olive-50 px-2.5 py-1 font-medium text-olive-700 ring-1 ring-olive-200">
              <Baby aria-hidden className="h-3 w-3" /> {t('good_kids')}
            </span>
          )}
          {place.good_for?.includes('elders') && (
            <span className="inline-flex items-center gap-1 rounded-full bg-forest-50 px-2.5 py-1 font-medium text-forest-700 ring-1 ring-forest-200">
              <HeartHandshake aria-hidden className="h-3 w-3" /> {t('good_elders')}
            </span>
          )}
        </div>

        {place.tip && (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setTipOpen((o) => !o)}
              aria-expanded={tipOpen}
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-marigold-700 hover:text-marigold-800 lg:min-h-9"
            >
              <Lightbulb aria-hidden className="h-3.5 w-3.5" /> {t('show_tip')}
            </button>
            <motion.div
              initial={false}
              animate={{ height: tipOpen ? 'auto' : 0, opacity: tipOpen ? 1 : 0 }}
              className="overflow-hidden text-xs leading-5 text-ink-muted"
            >
              <p className="rounded-xl bg-marigold-50 p-2.5">{place.tip}</p>
            </motion.div>
          </div>
        )}

        <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
          <a
            href={directions}
            target="_blank"
            rel="noreferrer"
            aria-label={t('directions_label', { name: place.name })}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-forest-700 px-3 text-sm font-medium text-white transition hover:bg-forest-800"
          >
            <Navigation aria-hidden className="h-4 w-4" /> {t('directions')}
          </a>
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={t('open_maps_label', { name: place.name })}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-sand-50 px-3 text-sm font-medium text-ink ring-1 ring-sand-200 transition hover:bg-sand-100"
          >
            <SquareArrowOutUpRight aria-hidden className="h-4 w-4" /> {t('open_maps')}
          </a>
        </div>
      </div>
    </motion.article>
  )
}

export function PlaceCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-sand-200">
      <Skeleton className="h-40 w-full rounded-none sm:h-44" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
        <div className="flex gap-2">
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
        <div className="grid grid-cols-2 gap-2 pt-2">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </div>
      </div>
    </div>
  )
}
