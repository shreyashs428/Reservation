import { useCallback, useEffect, useRef, useState } from 'react'
import GalleryEmpty from '../components/gallery/GalleryEmpty'
import Lightbox from '../components/gallery/Lightbox'
import PhotoGrid, { PhotoGridSkeleton } from '../components/gallery/PhotoGrid'
import { Alert, Badge, Button, Page, PageHeader } from '../components/ui'
import { api } from '../lib/api'
import { useLang, useT } from '../lib/i18n'
import { useConfig } from '../lib/useConfig'

const STRINGS = {
  en: {
    doc_title: 'Photos · {name}',
    eyebrow: 'Gallery',
    title: 'Photos',
    description: 'Photos of {name}, shared by the family.',
    count: ({ n }) => (n === 1 ? '1 photo' : `${n} photos`),
    load_failed: 'Couldn’t load the photos',
    retry: 'Retry',
  },
  hi: {
    doc_title: 'फ़ोटो · {name}',
    eyebrow: 'गैलरी',
    title: 'फ़ोटो',
    description: '{name} की फ़ोटो, जो परिवार ने शेयर की हैं।',
    count: ({ n }) => `${n} फ़ोटो`,
    load_failed: 'फ़ोटो लोड नहीं हो पाईं',
    retry: 'फिर कोशिश करें',
    err_network: 'सर्वर से जुड़ नहीं पाए। अपना इंटरनेट कनेक्शन जाँचकर फिर कोशिश करें।',
    err_generic: 'कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।',
  },
  gu: {
    doc_title: 'ફોટા · {name}',
    eyebrow: 'ગૅલેરી',
    title: 'ફોટા',
    description: '{name}ના ફોટા, જે પરિવારે શેર કર્યા છે.',
    count: ({ n }) => (n === 1 ? '1 ફોટો' : `${n} ફોટા`),
    load_failed: 'ફોટા લોડ થઈ શક્યા નહીં',
    retry: 'ફરી પ્રયાસ કરો',
    err_network: 'સર્વર સુધી પહોંચી શકાયું નહીં. તમારું ઇન્ટરનેટ કનેક્શન તપાસીને ફરી પ્રયાસ કરો.',
    err_generic: 'કંઈક ગરબડ થઈ. કૃપા કરીને ફરી પ્રયાસ કરો.',
  },
}

/*
  Photos page: the owner's own photos, served from the backend photos folder
  (see backend/photos/README.md). Until photos are added it shows an empty state.
*/

function useDocumentTitle(title) {
  useEffect(() => {
    const previous = document.title
    document.title = title
    return () => {
      document.title = previous
    }
  }, [title])
}

export default function Gallery() {
  const { config } = useConfig()
  const name = config?.property_name || '74, Vrindavan'
  const [photos, setPhotos] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [active, setActive] = useState(null)
  const tileRefs = useRef([])
  const t = useT(STRINGS)
  const { lang } = useLang()

  useDocumentTitle(t('doc_title', { name }))

  const load = useCallback(() => {
    let alive = true
    setLoading(true)
    setError(null)
    api
      .photos()
      .then((data) => alive && setPhotos(Array.isArray(data) ? data : []))
      .catch((err) => alive && setError(err))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => load(), [load])

  const close = useCallback(() => {
    setActive((i) => {
      // Return focus to the tile of the photo that was last shown.
      const el = i != null ? tileRefs.current[i] : null
      if (el) {
        setTimeout(() => {
          el.focus({ preventScroll: true })
          el.scrollIntoView({ block: 'nearest' })
        }, 0)
      }
      return null
    })
  }, [])

  const count = photos?.length || 0

  return (
    <Page className="container-page py-10 sm:py-14">
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('description', { name })}
        actions={count > 0 ? <Badge>{t('count', { n: count })}</Badge> : null}
      />

      <div className="mt-8 sm:mt-10" aria-busy={loading || undefined}>
        {loading && !photos ? (
          <PhotoGridSkeleton />
        ) : error ? (
          <Alert
            tone="error"
            title={t('load_failed')}
            action={
              <Button variant="secondary" size="sm" onClick={load}>
                {t('retry')}
              </Button>
            }
          >
            {lang === 'en' ? error.message : t(error.status === 0 ? 'err_network' : 'err_generic')}
          </Alert>
        ) : count === 0 ? (
          <GalleryEmpty />
        ) : (
          <PhotoGrid photos={photos} onOpen={setActive} tileRefs={tileRefs} />
        )}
      </div>

      {count > 0 && <Lightbox photos={photos} index={active} onIndexChange={setActive} onClose={close} />}
    </Page>
  )
}
