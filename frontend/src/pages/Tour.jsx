import { ArrowRight, CalendarDays, Compass, Info, MapPin, ShieldCheck } from 'lucide-react'
import { useEffect } from 'react'
import TourViewer from '../components/tour/TourViewer'
import { ButtonLink, Card, Page, PageHeader } from '../components/ui'
import { useLang, useT } from '../lib/i18n'
import { useConfig } from '../lib/useConfig'

const STRINGS = {
  en: {
    doc_title: '3D tour · {name}',
    eyebrow: '3D tour',
    title: 'Take a look around',
    description: 'An illustrative 3D model of {name}: the house and its verandah, the compound wall and the main gate.',
    note_title: 'Illustrative model, not an exact replica',
    note_body:
      'A simplified model to give a feel for arriving at the house. Shapes, proportions and colours are approximate.',
    fact_place: 'A private family farmhouse near {city}, Gujarat.',
    fact_location: 'The exact location is shared once your stay is confirmed.',
    like: 'Like what you see?',
    check_dates: 'Check dates',
    explore: 'Explore nearby',
  },
  hi: {
    doc_title: '3D टूर · {name}',
    eyebrow: '3D टूर',
    title: 'एक नज़र घूमकर देखिए',
    description: '{name} का एक अंदाज़न 3D मॉडल: घर और उसका बरामदा, चारदीवारी और मुख्य गेट।',
    note_title: 'अंदाज़न मॉडल, हूबहू नकल नहीं',
    note_body:
      'घर पहुँचने का एहसास देने के लिए बनाया गया एक सरल मॉडल। आकार, अनुपात और रंग अंदाज़न हैं।',
    fact_place: '{city}, गुजरात के पास एक निजी पारिवारिक फ़ार्महाउस।',
    fact_location: 'आपका ठहरना पक्का होने के बाद सही लोकेशन बताई जाती है।',
    like: 'पसंद आया?',
    check_dates: 'तारीखें देखें',
    explore: 'आस-पास घूमें',
  },
  gu: {
    doc_title: '3D ટૂર · {name}',
    eyebrow: '3D ટૂર',
    title: 'ચારે બાજુ નજર ફેરવો',
    description: '{name} નું એક અંદાજિત 3D મૉડલ: ઘર અને તેની ઓસરી, કમ્પાઉન્ડ વૉલ અને મુખ્ય ગેટ.',
    note_title: 'અંદાજિત મૉડલ, હૂબહૂ નકલ નથી',
    note_body:
      'ઘરે પહોંચવાનો અહેસાસ આપવા માટેનું એક સાદું મૉડલ. આકાર, પ્રમાણ અને રંગો અંદાજિત છે.',
    fact_place: '{city}, ગુજરાત પાસે આવેલું એક ખાનગી પારિવારિક ફાર્મહાઉસ.',
    fact_location: 'તમારું રોકાણ પાકું થયા પછી ચોક્કસ લોકેશન જણાવવામાં આવે છે.',
    like: 'ગમ્યું?',
    check_dates: 'તારીખો જુઓ',
    explore: 'આસપાસ ફરો',
  },
}

// City names read naturally in the local script; anything else stays as configured.
const CITY = { hi: { Ahmedabad: 'अहमदाबाद' }, gu: { Ahmedabad: 'અમદાવાદ' } }

/*
  3D tour: an illustrative model of the farmhouse plot. The page shell
  (header, frame, toolbar, notes) renders straight away; the 3D scene and
  three.js load in a separate chunk inside TourViewer.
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

function Fact({ icon: Icon, children }) {
  return (
    <li className="flex items-start gap-2.5 text-sm leading-5 text-ink-muted">
      <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" />
      <span>{children}</span>
    </li>
  )
}

export default function Tour() {
  const { config } = useConfig()
  const name = config?.property_name || '74, Vrindavan'
  const t = useT(STRINGS)
  const { lang } = useLang()
  const rawCity = config?.property_city || 'Ahmedabad'
  const city = CITY[lang]?.[rawCity] || rawCity

  useDocumentTitle(t('doc_title', { name }))

  return (
    <Page className="container-page py-10 sm:py-14">
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('description', { name })}
      />

      <div className="mt-8">
        <TourViewer />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-stretch">
        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sand-100 text-ink-muted">
              <Info aria-hidden className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-ink">{t('note_title')}</h2>
              <p className="mt-1 text-sm leading-6 text-ink-subtle">{t('note_body')}</p>
              <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                <Fact icon={MapPin}>{t('fact_place', { city })}</Fact>
                <Fact icon={ShieldCheck}>{t('fact_location')}</Fact>
              </ul>
            </div>
          </div>
        </Card>

        <Card className="flex flex-col justify-center gap-3 p-5 sm:flex-row sm:items-center lg:flex-col lg:items-stretch">
          <p className="text-sm text-ink-muted sm:mr-auto lg:mr-0">{t('like')}</p>
          <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
            <ButtonLink to="/#book" variant="primary">
              <CalendarDays aria-hidden />
              {t('check_dates')}
              <ArrowRight aria-hidden />
            </ButtonLink>
            <ButtonLink to="/nearby" variant="secondary">
              <Compass aria-hidden />
              {t('explore')}
            </ButtonLink>
          </div>
        </Card>
      </div>
    </Page>
  )
}
