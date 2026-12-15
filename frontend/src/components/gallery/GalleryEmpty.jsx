import { ArrowRight, CalendarDays, Images, Rotate3d } from 'lucide-react'
import { useT } from '../../lib/i18n'
import { ButtonLink, Card, EmptyState } from '../ui'

const STRINGS = {
  en: {
    title: 'Photos are coming soon',
    description:
      'The family is gathering photos of the farmhouse to share here. Until then, the 3D tour gives an illustrative look at the house and the plot.',
    tour: 'Explore the 3D tour',
    dates: 'Check dates',
  },
  hi: {
    title: 'फ़ोटो जल्द ही आएँगी',
    description:
      'परिवार यहाँ दिखाने के लिए फ़ार्महाउस की फ़ोटो इकट्ठा कर रहा है। तब तक 3D टूर से घर और प्लॉट का एक अंदाज़ा मिल जाएगा।',
    tour: '3D टूर देखें',
    dates: 'तारीखें देखें',
  },
  gu: {
    title: 'ફોટા જલદી આવશે',
    description:
      'પરિવાર અહીં બતાવવા માટે ફાર્મહાઉસના ફોટા ભેગા કરી રહ્યો છે. ત્યાં સુધી 3D ટૂરથી ઘર અને પ્લોટનો અંદાજ મળી જશે.',
    tour: '3D ટૂર જુઓ',
    dates: 'તારીખો જુઓ',
  },
}

/*
  Shown while the owner has not added any photos yet. The frames are plain
  outlines, not pictures: nothing here depicts the property.
*/
const FRAMES = [
  'w-20 sm:w-28 aspect-[4/5] translate-x-3 translate-y-2 -rotate-6',
  'relative z-10 w-32 sm:w-44 aspect-[4/3]',
  'w-20 sm:w-28 aspect-[4/5] -translate-x-3 translate-y-2 rotate-6',
]

export default function GalleryEmpty() {
  const t = useT(STRINGS)
  return (
    <Card className="overflow-hidden">
      <div aria-hidden className="flex items-center justify-center overflow-hidden border-b border-line bg-sand-50 px-6 py-10 sm:py-12">
        {FRAMES.map((cls, i) => (
          <div
            key={i}
            className={`shrink-0 rounded-lg border border-line-strong bg-surface p-1.5 shadow-sm ${cls}`}
          >
            <div className="grid h-full w-full place-items-center rounded-md border border-dashed border-line-strong bg-sand-25">
              {i === 1 && <Images className="h-6 w-6 text-sand-400" />}
            </div>
          </div>
        ))}
      </div>
      <EmptyState
        className="py-10 sm:py-12"
        title={t('title')}
        description={t('description')}
        action={
          <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
            <ButtonLink to="/tour" variant="secondary">
              <Rotate3d aria-hidden />
              {t('tour')}
            </ButtonLink>
            <ButtonLink to="/#book" variant="primary">
              <CalendarDays aria-hidden />
              {t('dates')}
              <ArrowRight aria-hidden />
            </ButtonLink>
          </div>
        }
      />
    </Card>
  )
}
