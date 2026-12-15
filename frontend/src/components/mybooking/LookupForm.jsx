import { AtSign, Hash, Search } from 'lucide-react'
import { useRef, useState } from 'react'
import { useT } from '../../lib/i18n'
import { Alert, Button, Card, Field } from '../ui'
import { useErrorText } from './errorText'

const STRINGS = {
  en: {
    need_ref: 'Enter the reference from your email, like VR-AB12C.',
    need_email: 'Enter the email you booked with.',
    bad_email: 'That doesn’t look like an email address.',
    title: 'Find your booking',
    intro: 'Your reference is in the email we sent when you made the request.',
    ref_label: 'Booking reference',
    email_label: 'Email used to book',
    both_match: 'We only show a booking when both match.',
    looking: 'Looking up…',
    find: 'Find booking',
    not_found: 'No booking found',
    ref_shape: 'References look like VR-AB12C.',
    too_many: 'Too many tries',
    wait: 'Please wait a minute, then try again.',
    offline: 'Can’t reach the server',
    offline_body: 'Check your connection and try again.',
    went_wrong: 'Something went wrong',
  },
  hi: {
    need_ref: 'अपने ईमेल में दिया गया रेफ़रेंस डालें, जैसे VR-AB12C।',
    need_email: 'वह ईमेल डालें जिससे आपने बुकिंग की थी।',
    bad_email: 'यह सही ईमेल पता नहीं लग रहा।',
    title: 'अपनी बुकिंग खोजें',
    intro: 'आपका रेफ़रेंस उस ईमेल में है जो अनुरोध भेजते समय हमने आपको भेजा था।',
    ref_label: 'बुकिंग रेफ़रेंस',
    email_label: 'बुकिंग में दिया गया ईमेल',
    both_match: 'दोनों मेल खाने पर ही बुकिंग दिखाई जाती है।',
    looking: 'खोज रहे हैं…',
    find: 'बुकिंग खोजें',
    not_found: 'कोई बुकिंग नहीं मिली',
    ref_shape: 'रेफ़रेंस कुछ ऐसा दिखता है: VR-AB12C',
    too_many: 'बहुत बार कोशिश हो गई',
    wait: 'कृपया एक मिनट रुककर फिर कोशिश करें।',
    offline: 'सर्वर से जुड़ नहीं पा रहे',
    offline_body: 'अपना इंटरनेट कनेक्शन जाँचकर फिर कोशिश करें।',
    went_wrong: 'कुछ गड़बड़ हो गई',
  },
  gu: {
    need_ref: 'તમારા ઈમેલમાં આપેલો રેફરન્સ લખો, જેમ કે VR-AB12C.',
    need_email: 'જે ઈમેલથી બુકિંગ કર્યું હતું તે લખો.',
    bad_email: 'આ સાચું ઈમેલ સરનામું લાગતું નથી.',
    title: 'તમારું બુકિંગ શોધો',
    intro: 'તમારો રેફરન્સ એ ઈમેલમાં છે જે વિનંતી કરી ત્યારે અમે તમને મોકલ્યો હતો.',
    ref_label: 'બુકિંગ રેફરન્સ',
    email_label: 'બુકિંગ વખતે આપેલો ઈમેલ',
    both_match: 'બંને મેળ ખાય ત્યારે જ બુકિંગ બતાવીએ છીએ.',
    looking: 'શોધી રહ્યા છીએ…',
    find: 'બુકિંગ શોધો',
    not_found: 'કોઈ બુકિંગ મળ્યું નથી',
    ref_shape: 'રેફરન્સ આવો દેખાય છે: VR-AB12C',
    too_many: 'ઘણી વાર પ્રયાસ થઈ ગયો',
    wait: 'કૃપા કરીને એક મિનિટ રાહ જોઈને ફરી પ્રયાસ કરો.',
    offline: 'સર્વર સુધી પહોંચી શકાતું નથી',
    offline_body: 'તમારું ઇન્ટરનેટ કનેક્શન તપાસીને ફરી પ્રયાસ કરો.',
    went_wrong: 'કંઈક ગરબડ થઈ',
  },
}

/**
 * Reference + email form. Validates locally before calling onSubmit(reference, email).
 * `error` is the last server error (an ApiError) to show above the button.
 */
export default function LookupForm({ initialRef = '', initialEmail = '', loading, error, onSubmit }) {
  const [reference, setReference] = useState(initialRef)
  const [email, setEmail] = useState(initialEmail)
  const [problems, setProblems] = useState({})
  const t = useT(STRINGS)
  const refInput = useRef(null)
  const emailInput = useRef(null)

  const submit = (e) => {
    e.preventDefault()
    const ref = reference.trim().toUpperCase()
    const mail = email.trim()
    const next = {}
    if (!ref) next.reference = 'need_ref'
    if (!mail) next.email = 'need_email'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) next.email = 'bad_email'
    setProblems(next)
    if (next.reference) return refInput.current?.focus()
    if (next.email) return emailInput.current?.focus()
    onSubmit(ref, mail)
  }

  return (
    <Card as="section" aria-labelledby="lookup-title" className="p-5 sm:p-6">
      <h2 id="lookup-title" className="text-[15px] font-semibold text-ink">
        {t('title')}
      </h2>
      <p className="mt-1 text-sm leading-6 text-ink-subtle">
        {t('intro')}
      </p>
      <form onSubmit={submit} noValidate className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <Field
          ref={refInput}
          label={t('ref_label')}
          name="reference"
          icon={Hash}
          value={reference}
          onChange={(e) => {
            setReference(e.target.value)
            if (problems.reference) setProblems((p) => ({ ...p, reference: undefined }))
          }}
          placeholder="VR-AB12C"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
          inputClassName="font-mono uppercase tracking-wide placeholder:normal-case"
          error={problems.reference && t(problems.reference)}
        />
        <Field
          ref={emailInput}
          label={t('email_label')}
          name="email"
          type="email"
          icon={AtSign}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            if (problems.email) setProblems((p) => ({ ...p, email: undefined }))
          }}
          placeholder="you@example.com"
          autoComplete="email"
          inputMode="email"
          spellCheck={false}
          maxLength={254}
          error={problems.email && t(problems.email)}
        />
        {error && (
          <div className="sm:col-span-2">
            <LookupError error={error} />
          </div>
        )}
        <div className="flex flex-col-reverse gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] leading-5 text-ink-subtle">{t('both_match')}</p>
          <Button type="submit" loading={loading} className="max-sm:w-full">
            {!loading && <Search aria-hidden />}
            {loading ? t('looking') : t('find')}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function LookupError({ error }) {
  const t = useT(STRINGS)
  const text = useErrorText()
  if (error.status === 404) {
    return (
      <Alert tone="error" title={t('not_found')}>
        {text(error)} {t('ref_shape')}
      </Alert>
    )
  }
  if (error.status === 429) {
    return (
      <Alert tone="warn" title={t('too_many')}>
        {t('wait')}
      </Alert>
    )
  }
  if (error.status === 0) {
    return (
      <Alert tone="error" title={t('offline')}>
        {t('offline_body')}
      </Alert>
    )
  }
  return <Alert tone="error" title={t('went_wrong')}>{text(error)}</Alert>
}
