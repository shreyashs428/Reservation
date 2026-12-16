/*
  Guest details form for a booking request.

  Props
    ready              boolean: dates are selected
    submitting         boolean
    serverError        null | string | { tone, title, text, actionLabel }
    serverFieldErrors  { name?, email?, phone?, comments? } from a 422 response
    onFieldEdit        (field) => void, clears a server error for that field
    onErrorAction      () => void, runs the server error's action button
    onSubmit           (form) => void with trimmed name/email and a normalised phone
*/
import { AnimatePresence } from 'framer-motion'
import { ArrowRight, Mail, MessageSquareText, Phone, User } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLang, useT } from '../lib/i18n'
import { PREFILL_EVENT, PREFILL_KEY } from '../lib/prefill'
import PolishReason from './PolishReason'
import { Alert, Button, Field, cx } from './ui'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^(\+91)?[6-9]\d{9}$/
const NAME_MAX = 100
const COMMENTS_MAX = 1000
const FIELDS = ['name', 'email', 'phone', 'comments']

const STRINGS = {
  en: {
    name_label: 'Full name',
    email_label: 'Email',
    phone_label: 'Mobile number',
    phone_hint: 'Indian mobile, 10 digits',
    comments_label: 'Who’s coming?',
    comments_placeholder: 'Number of people and their names',
    comments_hint: 'How many people, their names, and anything the owner should know.',
    polish_button: 'Polish with AI',
    polish_busy: 'Polishing…',
    polish_done: 'Tidied up by AI. Check it and edit as you like.',
    polish_undo: 'Undo',
    polish_declined: 'The assistant couldn’t rewrite this note. Please keep it in your own words.',
    polish_short: 'Write a few words first',
    chars_left: '{n} characters left',
    name_short: 'Please enter your full name.',
    name_long: 'Please keep your name under {max} characters.',
    email_empty: 'Please enter your email address.',
    email_bad: 'Please enter a valid email address, like name@example.com.',
    phone_empty: 'Please enter your mobile number.',
    phone_bad: 'Enter a 10-digit mobile number, e.g. 98765 43210.',
    comments_long: 'Please keep this under {max} characters.',
    sending: 'Sending request…',
    submit: 'Request booking',
    pick_first: 'Select your dates first',
    note: 'No payment is taken here. The owner approves or declines, and you get an email either way.',
  },
  hi: {
    name_label: 'पूरा नाम',
    email_label: 'ईमेल',
    phone_label: 'मोबाइल नंबर',
    phone_hint: 'भारतीय मोबाइल नंबर, 10 अंक',
    comments_label: 'कौन-कौन आ रहा है?',
    comments_placeholder: 'कितने लोग हैं और उनके नाम',
    comments_hint: 'कितने लोग, उनके नाम, और कोई भी बात जो मालिक को पता होनी चाहिए।',
    polish_button: 'AI से सुधारें',
    polish_busy: 'सुधारा जा रहा है…',
    polish_done: 'AI ने साफ़-सुथरा लिखा है। एक बार देख लें और चाहें तो बदलें।',
    polish_undo: 'वापस करें',
    polish_declined: 'असिस्टेंट यह नोट दोबारा नहीं लिख सका। कृपया इसे अपने शब्दों में ही रखें।',
    polish_short: 'पहले कुछ शब्द लिखें',
    chars_left: '{n} अक्षर बाकी',
    name_short: 'कृपया अपना पूरा नाम लिखें।',
    name_long: 'कृपया नाम {max} अक्षरों से छोटा रखें।',
    email_empty: 'कृपया अपना ईमेल पता लिखें।',
    email_bad: 'कृपया सही ईमेल पता लिखें, जैसे name@example.com',
    phone_empty: 'कृपया अपना मोबाइल नंबर लिखें।',
    phone_bad: '10 अंकों का मोबाइल नंबर लिखें, जैसे 98765 43210',
    comments_long: 'कृपया इसे {max} अक्षरों से छोटा रखें।',
    srv_name: 'कृपया अपना नाम जाँच लें।',
    srv_email: 'कृपया सही ईमेल पता लिखें, जैसे name@example.com',
    srv_phone: 'कृपया सही 10 अंकों का भारतीय मोबाइल नंबर लिखें।',
    srv_comments: 'कृपया इसे {max} अक्षरों से छोटा रखें।',
    sending: 'अनुरोध भेजा जा रहा है…',
    submit: 'बुकिंग का अनुरोध भेजें',
    pick_first: 'पहले अपनी तारीख़ें चुनें',
    note: 'यहाँ कोई भुगतान नहीं लिया जाता। मालिक मंज़ूर करें या मना करें, आपको दोनों हालात में ईमेल मिलेगा।',
  },
  gu: {
    name_label: 'પૂરું નામ',
    email_label: 'ઈમેલ',
    phone_label: 'મોબાઇલ નંબર',
    phone_hint: 'ભારતીય મોબાઇલ નંબર, 10 અંક',
    comments_label: 'કોણ કોણ આવે છે?',
    comments_placeholder: 'કેટલા લોકો છે અને તેમનાં નામ',
    comments_hint: 'કેટલા લોકો, તેમનાં નામ, અને માલિકને જણાવવા જેવી કોઈ પણ વાત.',
    polish_button: 'AI થી સુધારો',
    polish_busy: 'સુધારાઈ રહ્યું છે…',
    polish_done: 'AI એ વ્યવસ્થિત લખ્યું છે. એક વાર જોઈ લો અને ઇચ્છો તો ફેરફાર કરો.',
    polish_undo: 'પાછું કરો',
    polish_declined: 'આસિસ્ટન્ટ આ નોંધ ફરીથી લખી શક્યું નહીં. કૃપા કરીને તેને તમારા શબ્દોમાં જ રાખો.',
    polish_short: 'પહેલાં થોડા શબ્દો લખો',
    chars_left: '{n} અક્ષર બાકી',
    name_short: 'કૃપા કરીને તમારું પૂરું નામ લખો.',
    name_long: 'કૃપા કરીને નામ {max} અક્ષરથી ટૂંકું રાખો.',
    email_empty: 'કૃપા કરીને તમારું ઈમેલ સરનામું લખો.',
    email_bad: 'કૃપા કરીને સાચું ઈમેલ સરનામું લખો, જેમ કે name@example.com',
    phone_empty: 'કૃપા કરીને તમારો મોબાઇલ નંબર લખો.',
    phone_bad: '10 અંકનો મોબાઇલ નંબર લખો, જેમ કે 98765 43210',
    comments_long: 'કૃપા કરીને આ {max} અક્ષરથી ટૂંકું રાખો.',
    srv_name: 'કૃપા કરીને તમારું નામ તપાસી લો.',
    srv_email: 'કૃપા કરીને સાચું ઈમેલ સરનામું લખો, જેમ કે name@example.com',
    srv_phone: 'કૃપા કરીને સાચો 10 અંકનો ભારતીય મોબાઇલ નંબર લખો.',
    srv_comments: 'કૃપા કરીને આ {max} અક્ષરથી ટૂંકું રાખો.',
    sending: 'વિનંતી મોકલાઈ રહી છે…',
    submit: 'બુકિંગની વિનંતી મોકલો',
    pick_first: 'પહેલાં તમારી તારીખો પસંદ કરો',
    note: 'અહીં કોઈ ચુકવણી લેવાતી નથી. માલિક મંજૂર કરે કે ના પાડે, બંને સંજોગોમાં તમને ઈમેલ મળશે.',
  },
}

/** Same clean-up as the server: drop spaces, dashes and brackets, a leading 0, or a bare 91 prefix. */
export function normalisePhone(v) {
  let p = v.replace(/[\s\-()]/g, '')
  if (p.startsWith('0') && p.length === 11) p = p.slice(1)
  if (p.startsWith('91') && p.length === 12) p = '+' + p
  return p
}

/** Returns { field: messageKey } for every invalid field (keys of STRINGS). */
export function validate(f) {
  const e = {}
  const name = f.name.trim()
  if (name.length < 2) e.name = 'name_short'
  else if (name.length > NAME_MAX) e.name = 'name_long'
  const email = f.email.trim()
  if (!email) e.email = 'email_empty'
  else if (!EMAIL_RE.test(email)) e.email = 'email_bad'
  if (!f.phone.trim()) e.phone = 'phone_empty'
  else if (!PHONE_RE.test(normalisePhone(f.phone))) e.phone = 'phone_bad'
  if (f.comments.length > COMMENTS_MAX) e.comments = 'comments_long'
  return e
}

export default function BookingForm({
  ready,
  submitting,
  serverError,
  serverFieldErrors = {},
  onFieldEdit,
  onErrorAction,
  onSubmit,
  className,
}) {
  const t = useT(STRINGS)
  const { lang } = useLang()
  const [form, setForm] = useState({ name: '', email: '', phone: '', comments: '', website: '' })
  const [touched, setTouched] = useState({})
  const [tried, setTried] = useState(false)
  const nameRef = useRef(null)
  const emailRef = useRef(null)
  const phoneRef = useRef(null)
  const commentsRef = useRef(null)
  const refs = { name: nameRef, email: emailRef, phone: phoneRef, comments: commentsRef }

  // A note the chat assistant drafted for the comments box ("Use these dates"). Only fills an empty box.
  useEffect(() => {
    const take = () => {
      try {
        const raw = sessionStorage.getItem(PREFILL_KEY)
        if (!raw) return
        sessionStorage.removeItem(PREFILL_KEY)
        const comments = String(JSON.parse(raw)?.comments || '').slice(0, COMMENTS_MAX)
        if (comments) setForm((f) => (f.comments.trim() ? f : { ...f, comments }))
      } catch {
        /* ignore a bad or blocked entry */
      }
    }
    take()
    window.addEventListener(PREFILL_EVENT, take)
    return () => window.removeEventListener(PREFILL_EVENT, take)
  }, [])

  const errors = validate(form)
  const limits = { max: NAME_MAX }
  const message = (key, k) => t(key, k === 'comments' ? { max: COMMENTS_MAX } : limits)
  // Server field messages are English; other languages get our own wording for that field.
  const serverMessage = (k) => (lang === 'en' ? serverFieldErrors[k] : message(`srv_${k}`, k))
  const errorFor = (k) =>
    (serverFieldErrors[k] && serverMessage(k)) || ((tried || touched[k]) && errors[k] && message(errors[k], k)) || undefined

  const set = (k) => (e) => {
    const v = e.target.value
    setForm((f) => ({ ...f, [k]: v }))
    if (serverFieldErrors[k]) onFieldEdit?.(k)
  }
  // Only flag a field on blur once something was typed; empty fields are flagged on submit.
  const blur = (k) => () => {
    if (form[k]) setTouched((t) => ({ ...t, [k]: true }))
  }

  const submit = (e) => {
    e.preventDefault()
    if (submitting) return
    setTried(true)
    const firstInvalid = FIELDS.find((k) => errors[k])
    if (firstInvalid) {
      refs[firstInvalid].current?.focus()
      return
    }
    if (!ready) return
    onSubmit({ ...form, name: form.name.trim(), email: form.email.trim(), phone: normalisePhone(form.phone) })
  }

  const err = typeof serverError === 'string' ? { text: serverError } : serverError
  const commentsLeft = COMMENTS_MAX - form.comments.length

  return (
    <form onSubmit={submit} noValidate className={cx('space-y-4', className)}>
      <Field
        ref={nameRef}
        id="booking-name"
        label={t('name_label')}
        icon={User}
        autoComplete="name"
        maxLength={NAME_MAX}
        value={form.name}
        onChange={set('name')}
        onBlur={blur('name')}
        error={errorFor('name')}
      />
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1">
        <Field
          ref={emailRef}
          label={t('email_label')}
          icon={Mail}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={form.email}
          onChange={set('email')}
          onBlur={blur('email')}
          error={errorFor('email')}
        />
        <Field
          ref={phoneRef}
          label={t('phone_label')}
          icon={Phone}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="98765 43210"
          value={form.phone}
          onChange={set('phone')}
          onBlur={blur('phone')}
          error={errorFor('phone')}
          hint={t('phone_hint')}
        />
      </div>
      <Field
        ref={commentsRef}
        textarea
        rows={3}
        label={t('comments_label')}
        icon={MessageSquareText}
        placeholder={t('comments_placeholder')}
        value={form.comments}
        onChange={set('comments')}
        onBlur={blur('comments')}
        error={errorFor('comments')}
        hint={
          commentsLeft < 200
            ? t('chars_left', { n: Math.max(commentsLeft, 0) })
            : t('comments_hint')
        }
      />
      <div className="-mt-2">
        <PolishReason
          reason={form.comments}
          source={{ kind: 'guest' }}
          disabled={submitting}
          labels={{
            button: t('polish_button'),
            busy: t('polish_busy'),
            done: t('polish_done'),
            undo: t('polish_undo'),
            declined: t('polish_declined'),
            short: t('polish_short'),
            empty: t('polish_short'),
          }}
          onChange={(text) => {
            setForm((f) => ({ ...f, comments: text.slice(0, COMMENTS_MAX) }))
            if (serverFieldErrors.comments) onFieldEdit?.('comments')
          }}
        />
      </div>
      {/* Honeypot: hidden from people, tempting to bots. The server quietly drops requests that fill it. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} className="hidden" aria-hidden />

      <AnimatePresence initial={false}>
        {err && (
          <Alert key={`${err.title}-${err.text}`} tone={err.tone || 'error'} title={err.title}>
            <p>{err.text}</p>
            {err.actionLabel && onErrorAction && (
              <Button variant="secondary" size="md" className="mt-3" onClick={onErrorAction}>
                {err.actionLabel}
              </Button>
            )}
          </Alert>
        )}
      </AnimatePresence>

      <div className="pt-1">
        <Button type="submit" size="lg" block loading={submitting} disabled={!ready} className="btn-glow">
          {submitting ? (
            t('sending')
          ) : ready ? (
            <>
              {t('submit')} <ArrowRight aria-hidden />
            </>
          ) : (
            t('pick_first')
          )}
        </Button>
        <p className="mt-3 text-center text-[13px] leading-5 text-ink-subtle">
          {t('note')}
        </p>
      </div>
    </form>
  )
}
