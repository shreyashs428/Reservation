import { ButtonLink, Page, cx } from '../components/ui'
import { useLang, useT } from '../lib/i18n'
import { useDocumentTitle } from '../lib/useDocumentTitle'

const STRINGS = {
  en: {
    code: 'Error 404',
    doc_title: 'Page not found',
    title: 'This path leads nowhere',
    text: 'The page you were looking for doesn’t exist or has moved.',
    home: 'Back to booking',
    nearby: 'See what’s nearby',
  },
  hi: {
    code: 'त्रुटि 404',
    doc_title: 'पेज नहीं मिला',
    title: 'यह रास्ता कहीं नहीं जाता',
    text: 'आप जो पेज ढूँढ रहे थे, वह मौजूद नहीं है या कहीं और चला गया है।',
    home: 'बुकिंग पर वापस जाएँ',
    nearby: 'देखें आसपास क्या है',
  },
  gu: {
    code: 'ભૂલ 404',
    doc_title: 'પાનું મળ્યું નહીં',
    title: 'આ રસ્તો ક્યાંય જતો નથી',
    text: 'તમે જે પેજ શોધી રહ્યા હતા તે અસ્તિત્વમાં નથી અથવા બીજે ખસેડાયું છે.',
    home: 'બુકિંગ પર પાછા જાઓ',
    nearby: 'આસપાસ શું છે તે જુઓ',
  },
}

export default function NotFound() {
  const t = useT(STRINGS)
  useDocumentTitle(`${t('doc_title')} · 74, Vrindavan`)
  const { lang } = useLang()
  return (
    <Page className="container-page flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <p className="font-mono text-sm text-ink-subtle">{t('code')}</p>
      <h1 className={cx('display mt-3 text-[34px] sm:text-[44px]', lang !== 'en' && 'leading-tight')}>{t('title')}</h1>
      <p className="mt-3 max-w-md text-[15px] text-ink-muted">{t('text')}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        <ButtonLink to="/" variant="primary">
          {t('home')}
        </ButtonLink>
        <ButtonLink to="/nearby">{t('nearby')}</ButtonLink>
      </div>
    </Page>
  )
}
