import { useT } from '../../lib/i18n'
import { Skeleton } from '../ui'

const STRINGS = {
  en: { loading: 'Loading availability…' },
  hi: { loading: 'खाली तारीख़ें लोड हो रही हैं…' },
  gu: { loading: 'ખાલી તારીખો લોડ થઈ રહી છે…' },
}

/**
 * Placeholder with the calendar's shape while availability loads.
 * Shows two months from 35rem of width, like Calendar (TWO_MONTH_MIN_WIDTH).
 */
export default function CalendarSkeleton() {
  const t = useT(STRINGS)
  return (
    <div className="@container">
      <p role="status" className="sr-only">
        {t('loading')}
      </p>
      <div aria-hidden className="grid gap-x-8 gap-y-6 @min-[35rem]:grid-cols-2">
        {[0, 1].map((m) => (
          <div key={m} className={m === 1 ? 'hidden @min-[35rem]:block' : undefined}>
            <div className="flex h-10 items-center justify-center">
              <Skeleton className="h-4 w-32" />
            </div>
            <div className="mt-3 grid grid-cols-7">
              {Array.from({ length: 7 }, (_, i) => (
                <div key={i} className="flex h-8 items-center justify-center">
                  <Skeleton className="h-2.5 w-4" />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {Array.from({ length: 35 }, (_, i) => (
                <div key={i} className="h-11 p-0.5 sm:h-12">
                  <Skeleton className="h-full w-full rounded-lg bg-sand-100" />
                </div>
              ))}
            </div>
            <div className="h-11 sm:h-12" />
          </div>
        ))}
      </div>
    </div>
  )
}
