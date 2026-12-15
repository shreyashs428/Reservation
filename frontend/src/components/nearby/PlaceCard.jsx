import { Clock, ExternalLink, Lightbulb, MapPin, Navigation, Sun } from 'lucide-react'
import { formatKm } from '../../lib/geo'
import { useT } from '../../lib/i18n'
import { Badge, ButtonLink, Card, Skeleton } from '../ui'
import { CATEGORY, dashed } from './places'
import { NEARBY_STRINGS } from './strings'

const GOOD_FOR = ['kids', 'elders']

export function PlaceCard({ place, km, origin, directions, mapsUrl }) {
  const t = useT(NEARBY_STRINGS)
  const cat = CATEGORY[place.category]
  const headingId = `place-${place.id}`
  return (
    <Card as="article" aria-labelledby={headingId} className="flex h-full flex-col">
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <Badge tone={cat?.tone} icon={cat?.icon}>
            {cat ? t(`cat_${cat.value}`) : place.category}
          </Badge>
          <p
            className="text-[13px] font-medium tabular-nums text-ink-muted"
            title={t('distance_title', { origin: origin.label })}
          >
            <span className="sr-only">{t('distance')}</span>
            {formatKm(km)}
          </p>
        </div>

        <h3 id={headingId} className="mt-3 text-[17px] font-semibold leading-snug tracking-tight text-ink">
          {place.name}
        </h3>
        <p className="mt-1 flex items-start gap-1.5 text-[13px] text-ink-subtle">
          <MapPin aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{place.area}</span>
        </p>

        <p className="mt-3 text-sm leading-6 text-ink-muted">{place.summary}</p>

        <dl className="mt-4 space-y-2 border-t border-line pt-4 text-[13px] leading-5">
          <div className="flex gap-2">
            <dt className="flex shrink-0 items-center gap-1.5 text-ink-subtle">
              <Clock aria-hidden className="h-3.5 w-3.5" />
              <span className="sr-only">{t('time_needed')}</span>
            </dt>
            <dd className="text-ink">{dashed(place.time_needed)}</dd>
          </div>
          {place.best_time && (
            <div className="flex gap-2">
              <dt className="flex shrink-0 items-center gap-1.5 text-ink-subtle">
                <Sun aria-hidden className="h-3.5 w-3.5" />
                <span className="sr-only">{t('best_time')}</span>
              </dt>
              <dd className="text-ink">
                <span className="text-ink-subtle">{t('best')}</span>
                {dashed(place.best_time)}
              </dd>
            </div>
          )}
          {place.tip && (
            <div className="flex gap-2">
              <dt className="flex shrink-0 pt-0.5 text-marigold-700">
                <Lightbulb aria-hidden className="h-3.5 w-3.5" />
                <span className="sr-only">{t('tip')}</span>
              </dt>
              <dd className="text-ink-muted">{place.tip}</dd>
            </div>
          )}
        </dl>

        {place.good_for?.length > 0 && (
          <ul aria-label={t('good_for')} className="mt-4 flex flex-wrap gap-1.5">
            {place.good_for
              .filter((g) => GOOD_FOR.includes(g))
              .map((g) => (
                <li key={g}>
                  <Badge tone="brand">{t(`good_${g}`)}</Badge>
                </li>
              ))}
          </ul>
        )}
      </div>

      <div className="flex gap-2 border-t border-line px-5 py-3.5">
        <ButtonLink
          href={directions}
          target="_blank"
          rel="noopener noreferrer"
          size="sm"
          variant="secondary"
          aria-label={t('directions_label', { name: place.name })}
          className="flex-1"
        >
          <Navigation aria-hidden />
          {t('directions')}
        </ButtonLink>
        <ButtonLink
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          size="sm"
          variant="ghost"
          aria-label={t('open_maps_label', { name: place.name })}
          className="flex-1"
        >
          <ExternalLink aria-hidden />
          {t('open_maps')}
        </ButtonLink>
      </div>
    </Card>
  )
}

export function PlaceCardSkeleton() {
  return (
    <Card className="flex flex-col">
      <div className="p-5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-4 w-12" />
        </div>
        <Skeleton className="mt-4 h-5 w-3/4" />
        <Skeleton className="mt-2 h-3.5 w-1/2" />
        <Skeleton className="mt-4 h-3.5 w-full" />
        <Skeleton className="mt-2 h-3.5 w-full" />
        <Skeleton className="mt-2 h-3.5 w-2/3" />
        <div className="mt-4 space-y-2 border-t border-line pt-4">
          <Skeleton className="h-3.5 w-1/3" />
          <Skeleton className="h-3.5 w-1/2" />
        </div>
      </div>
      <div className="flex gap-2 border-t border-line px-5 py-3.5">
        <Skeleton className="h-8 flex-1 rounded-lg" />
        <Skeleton className="h-8 flex-1 rounded-lg" />
      </div>
    </Card>
  )
}
