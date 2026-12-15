import { ImageOff } from 'lucide-react'
import { forwardRef, useState } from 'react'
import { useT } from '../../lib/i18n'
import { Skeleton, cx } from '../ui'

const STRINGS = {
  en: {
    open: ({ i, n, caption }) => `Open photo ${i} of ${n}${caption ? `: ${caption}` : ''}`,
    failed: 'Couldn’t load this photo',
    loading: 'Loading photos',
  },
  hi: {
    open: ({ i, n, caption }) => `फ़ोटो ${i} खोलें (${n} में से)${caption ? `: ${caption}` : ''}`,
    failed: 'यह फ़ोटो लोड नहीं हो पाई',
    loading: 'फ़ोटो लोड हो रही हैं',
  },
  gu: {
    open: ({ i, n, caption }) => `ફોટો ${i} ખોલો (${n}માંથી)${caption ? `: ${caption}` : ''}`,
    failed: 'આ ફોટો લોડ ન થયો',
    loading: 'ફોટા લોડ થઈ રહ્યા છે',
  },
}

/*
  Uniform grid of photo tiles. Tiles crop to 4:3 so rows line up and the
  reading order matches the lightbox order; the lightbox shows the full frame.
  width/height from the API go on the <img> so the browser reserves space.
*/

export default function PhotoGrid({ photos, onOpen, tileRefs }) {
  const t = useT(STRINGS)
  return (
    <ul role="list" className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
      {photos.map((photo, i) => (
        <li key={photo.url}>
          <PhotoTile
            ref={(el) => {
              tileRefs.current[i] = el
            }}
            photo={photo}
            label={t('open', { i: i + 1, n: photos.length, caption: photo.caption })}
            eager={i < 3}
            onClick={() => onOpen(i)}
          />
        </li>
      ))}
    </ul>
  )
}

const PhotoTile = forwardRef(function PhotoTile({ photo, label, eager, onClick }, ref) {
  const [state, setState] = useState('loading') // loading | loaded | error
  const t = useT(STRINGS)
  return (
    <figure className="group">
      <button
        ref={ref}
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-haspopup="dialog"
        className="relative block aspect-[4/3] w-full cursor-zoom-in overflow-hidden rounded-xl bg-sand-100 ring-1 ring-inset ring-line focus-visible:outline-offset-[3px]"
      >
        {state === 'error' ? (
          <span className="absolute inset-0 grid place-items-center text-ink-subtle">
            <span className="flex flex-col items-center gap-2 text-xs">
              <ImageOff aria-hidden className="h-5 w-5" />
              {t('failed')}
            </span>
          </span>
        ) : (
          <img
            src={photo.url}
            alt={photo.alt}
            width={photo.width || undefined}
            height={photo.height || undefined}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
            onLoad={() => setState('loaded')}
            onError={() => setState('error')}
            className={cx(
              'absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-300 ease-out group-hover:scale-[1.02]',
              state === 'loaded' ? 'opacity-100' : 'opacity-0',
            )}
          />
        )}
        <span aria-hidden className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-sand-950/5" />
      </button>
      {photo.caption && <figcaption className="mt-2.5 px-0.5 text-sm leading-5 text-ink-muted">{photo.caption}</figcaption>}
    </figure>
  )
})

export function PhotoGridSkeleton({ count = 6 }) {
  const t = useT(STRINGS)
  return (
    <div role="status" aria-live="polite" className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
      <span className="sr-only">{t('loading')}</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={i >= 4 ? 'hidden lg:block' : i === 3 ? 'hidden sm:block' : undefined}>
          <Skeleton className="aspect-[4/3] w-full rounded-xl" />
          <Skeleton className="mt-3 h-3.5 w-2/5" />
        </div>
      ))}
    </div>
  )
}
