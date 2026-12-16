import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Clock, Copy, Mail, DoorOpen, MapPinned } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import Confetti from '../components/Confetti'
import ShareWhatsApp from '../components/ShareWhatsApp'
import Ticket from '../components/Ticket'
import { Badge, Button, ButtonLink, Card, Page, StatusPill, cx } from '../components/ui'
import { useDates, useT } from '../lib/i18n'
import { useConfig } from '../lib/useConfig'
import NotFound from './NotFound'

const STRINGS = {
  en: {
    doc_title: 'Request sent · {name}',
    share_date: 'EEE, d MMM',
    title: 'Request sent',
    times: 'Please plan to arrive around {arrive} on {from} and leave by {leave} on {to}.',
    thanks_held: ({ name }) => `Thank you${name ? `, ${name}` : ''}. Your dates are held for you while the family reviews your request.`,
    thanks_plain: 'Thank you. Keep your reference handy: the family replies by email once they’ve reviewed your request.',
    copy_pre: 'A copy is on its way to ',
    copy_post: '.',
    emails_note: 'Your dates and every update are in the emails we send you.',
    plans_changed: 'Plans changed?',
    manage: 'Manage or cancel your booking',
    share_prompt: 'Planning with family or friends? Let the group know the dates.',
    share_text: ({ ref, site, from, to }) =>
      `I've asked to stay at 74, Vrindavan${from ? ` from ${from} to ${to}` : ''} (ref ${ref}). The family confirms by email, so I'll let you know. The farmhouse: ${site}`,
    next_heading: 'What happens next',
    wait_heading: 'While you wait',
    nearby_title: 'Explore nearby places',
    nearby_desc: 'Stepwells, temples, lakes and day trips around Ahmedabad.',
    tour_title: 'Walk through the house',
    tour_desc: 'A room-by-room tour, plus a 3D map of the area.',
    back: 'Back to calendar',
    reference: 'Reference',
    copied_aria: 'Reference copied',
    copy_aria: 'Copy reference',
    copied: 'Copied',
    copy: 'Copy',
    copied_live: 'Reference copied to the clipboard.',
    copy_failed: 'Couldn’t copy automatically. The reference is selected: press Ctrl+C (or ⌘C) to copy it.',
    step1_title: 'The owner reviews your request',
    step1_body: 'Your dates stay held for you in the meantime.',
    step2_title: 'You get an email either way',
    step2_body_email: 'Yes or no, the answer goes to {email}. If the dates don’t work out, the email says why.',
    step2_body: 'Yes or no, the answer comes by email. If the dates don’t work out, the email says why.',
    step3_title: 'If confirmed, you’ll receive the details by email',
    step3_body: 'Your confirmation has your reference and dates, so keep it handy.',
    now: 'Now',
  },
  hi: {
    doc_title: 'अनुरोध भेजा गया · {name}',
    share_date: 'EEE, d MMMM',
    title: 'अनुरोध भेजा गया',
    times: 'कृपया {from} को लगभग {arrive} पहुँचें और {to} को {leave} तक निकलें।',
    thanks_held: ({ name }) =>
      `धन्यवाद${name ? `, ${name}` : ''}। जब तक परिवार आपका अनुरोध देख रहा है, आपकी तारीखें आपके लिए रोककर रखी गई हैं।`,
    thanks_plain: 'धन्यवाद। अपना रेफ़रेंस संभालकर रखें: परिवार आपका अनुरोध देखने के बाद ईमेल से जवाब देगा।',
    copy_pre: 'इसकी एक कॉपी ',
    copy_post: ' पर भेजी जा रही है।',
    emails_note: 'आपकी तारीखें और हर अपडेट हमारे भेजे गए ईमेल में मिलेंगे।',
    plans_changed: 'प्लान बदल गया?',
    manage: 'अपनी बुकिंग देखें या रद्द करें',
    share_prompt: 'परिवार या दोस्तों के साथ प्लान बना रहे हैं? ग्रुप को तारीखें बता दें।',
    share_text: ({ ref, site, from, to }) =>
      `मैंने 74, Vrindavan में${from ? ` ${from} से ${to} तक` : ''} ठहरने का अनुरोध भेजा है (रेफ़ ${ref})। परिवार ईमेल से पक्का करता है, जवाब आते ही बताते हैं। फ़ार्महाउस: ${site}`,
    next_heading: 'आगे क्या होगा',
    wait_heading: 'जवाब आने तक',
    nearby_title: 'आस-पास की जगहें देखें',
    nearby_desc: 'अहमदाबाद के आस-पास बावड़ियाँ, मंदिर, झीलें और एक दिन की सैर।',
    tour_title: 'घर के अंदर घूमें',
    tour_desc: 'कमरा-दर-कमरा टूर, साथ में इलाके का 3D मैप।',
    back: 'कैलेंडर पर वापस',
    reference: 'रेफ़रेंस',
    copied_aria: 'रेफ़रेंस कॉपी हो गया',
    copy_aria: 'रेफ़रेंस कॉपी करें',
    copied: 'कॉपी हो गया',
    copy: 'कॉपी करें',
    copied_live: 'रेफ़रेंस क्लिपबोर्ड पर कॉपी हो गया।',
    copy_failed: 'अपने-आप कॉपी नहीं हो पाया। रेफ़रेंस चुना हुआ है: कॉपी करने के लिए Ctrl+C (या ⌘C) दबाएँ।',
    step1_title: 'मालिक आपका अनुरोध देखेंगे',
    step1_body: 'तब तक आपकी तारीखें आपके लिए रुकी रहेंगी।',
    step2_title: 'जवाब जो भी हो, आपको ईमेल मिलेगा',
    step2_body_email: 'हाँ हो या ना, जवाब {email} पर आएगा। अगर तारीखें नहीं मिल पाईं, तो ईमेल में वजह भी लिखी होगी।',
    step2_body: 'हाँ हो या ना, जवाब ईमेल से आएगा। अगर तारीखें नहीं मिल पाईं, तो ईमेल में वजह भी लिखी होगी।',
    step3_title: 'पक्की होने पर पूरी जानकारी ईमेल से मिलेगी',
    step3_body: 'कन्फ़र्मेशन ईमेल में आपका रेफ़रेंस और तारीखें होंगी, इसलिए इसे संभालकर रखें।',
    now: 'अभी',
  },
  gu: {
    doc_title: 'વિનંતી મોકલાઈ · {name}',
    share_date: 'EEE, d MMM',
    title: 'વિનંતી મોકલાઈ ગઈ',
    times: 'કૃપા કરીને {from}ના રોજ આશરે {arrive} પહોંચો અને {to}ના રોજ {leave} સુધીમાં નીકળો.',
    thanks_held: ({ name }) =>
      `આભાર${name ? `, ${name}` : ''}. પરિવાર તમારી વિનંતી જુએ ત્યાં સુધી તમારી તારીખો તમારા માટે રાખી મૂકી છે.`,
    thanks_plain: 'આભાર. તમારો રેફરન્સ સાચવી રાખો: પરિવાર તમારી વિનંતી જોયા પછી ઈમેલથી જવાબ આપશે.',
    copy_pre: 'તેની એક નકલ ',
    copy_post: ' પર મોકલાઈ રહી છે.',
    emails_note: 'તમારી તારીખો અને દરેક અપડેટ અમે મોકલીએ છીએ તે ઈમેલમાં મળશે.',
    plans_changed: 'પ્લાન બદલાયો?',
    manage: 'તમારું બુકિંગ જુઓ કે રદ કરો',
    share_prompt: 'પરિવાર કે મિત્રો સાથે પ્લાન કરો છો? ગ્રુપને તારીખો જણાવી દો.',
    share_text: ({ ref, site, from, to }) =>
      `મેં 74, Vrindavanમાં${from ? ` ${from} થી ${to} સુધી` : ''} રોકાવા માટે વિનંતી મોકલી છે (રેફ ${ref}). પરિવાર ઈમેલથી પાકું કરે છે, એટલે જવાબ આવે ત્યારે જણાવીશ. ફાર્મહાઉસ: ${site}`,
    next_heading: 'હવે આગળ શું થશે',
    wait_heading: 'જવાબ આવે ત્યાં સુધી',
    nearby_title: 'આસપાસની જગ્યાઓ જુઓ',
    nearby_desc: 'અમદાવાદની આસપાસ વાવ, મંદિરો, તળાવો અને એક દિવસની ટ્રિપ.',
    tour_title: 'ઘરની અંદર ફરો',
    tour_desc: 'રૂમે-રૂમ ટૂર, સાથે વિસ્તારનો 3D નકશો.',
    back: 'કૅલેન્ડર પર પાછા',
    reference: 'રેફરન્સ',
    copied_aria: 'રેફરન્સ કૉપી થઈ ગયો',
    copy_aria: 'રેફરન્સ કૉપી કરો',
    copied: 'કૉપી થયું',
    copy: 'કૉપી કરો',
    copied_live: 'રેફરન્સ ક્લિપબોર્ડ પર કૉપી થઈ ગયો.',
    copy_failed: 'આપમેળે કૉપી ન થયું. રેફરન્સ પસંદ કરેલો છે: કૉપી કરવા Ctrl+C (અથવા ⌘C) દબાવો.',
    step1_title: 'માલિક તમારી વિનંતી જોશે',
    step1_body: 'ત્યાં સુધી તમારી તારીખો તમારા માટે રાખી મુકાશે.',
    step2_title: 'જવાબ જે પણ હોય, તમને ઈમેલ મળશે',
    step2_body_email: 'હા હોય કે ના, જવાબ {email} પર આવશે. જો તારીખો ન મળી શકે, તો ઈમેલમાં કારણ પણ લખેલું હશે.',
    step2_body: 'હા હોય કે ના, જવાબ ઈમેલથી આવશે. જો તારીખો ન મળી શકે, તો ઈમેલમાં કારણ પણ લખેલું હશે.',
    step3_title: 'પાકું થાય તો બધી વિગતો ઈમેલથી મળશે',
    step3_body: 'કન્ફર્મેશન ઈમેલમાં તમારો રેફરન્સ અને તારીખો હશે, એટલે તેને સાચવી રાખો.',
    now: 'હમણાં',
  },
}

/*
  "Request sent" page, shown right after a guest submits a request.
  Home navigates here with router state { booking: { reference, status, nights, check_in, check_out }, name, email }.
  Opened without that state (a shared link, or a new tab), it shows the reference from the URL only.
*/

const rise = {
  hidden: { opacity: 0, y: 6 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: 0.05 * i, duration: 0.22, ease: [0.22, 1, 0.36, 1] } }),
}

/** The stay from router state, if it belongs to this reference. */
function stayFromState(state, reference) {
  const b = state?.booking
  if (!b || typeof b !== 'object' || !b.check_in || !b.check_out) return null
  if (b.reference && reference && b.reference !== reference) return null
  return b
}

const firstNameOf = (name) => (typeof name === 'string' ? name.trim().split(/\s+/)[0] : '') || ''

function useDocumentTitle(title) {
  useEffect(() => {
    const previous = document.title
    document.title = title
    return () => {
      document.title = previous
    }
  }, [title])
}

export default function Booked() {
  const { reference = '' } = useParams()
  const { state } = useLocation()
  const { config } = useConfig()
  const booking = stayFromState(state, reference)
  const firstName = firstNameOf(state?.name)
  const email = booking && typeof state?.email === 'string' && state.email.trim() ? state.email.trim() : null
  const t = useT(STRINGS)
  const { fmt } = useDates()
  const shareText = t('share_text', {
    ref: reference,
    site: `${window.location.origin}/`,
    from: booking ? fmt(booking.check_in, t('share_date')) : '',
    to: booking ? fmt(booking.check_out, t('share_date')) : '',
  })

  // Booking references look like VR-AB12C; anything else is a mistyped or made-up link.
  const validReference = /^VR-[A-Z0-9]{4,8}$/i.test(reference)
  useDocumentTitle(validReference ? t('doc_title', { name: config?.property_name || '74, Vrindavan' }) : 'Page not found · 74, Vrindavan')

  if (!validReference) return <NotFound />

  return (
    <Page className="container-page py-10 sm:py-16">
      {/* Only straight after sending a request, not when the page is opened from a link. */}
      {booking && state?.booking && <Confetti />}
      <div className="mx-auto max-w-2xl">
        <motion.header initial="hidden" animate="show" className="flex flex-col items-center text-center">
          <motion.span
            variants={rise}
            custom={0}
            className="grid h-14 w-14 place-items-center rounded-full bg-forest-50 text-forest-700 ring-1 ring-inset ring-forest-200"
          >
            <Check aria-hidden className="h-7 w-7" strokeWidth={2.25} />
          </motion.span>
          <motion.h1 variants={rise} custom={1} className="display mt-6 text-[38px] leading-[1.05] sm:text-[52px]">
            {t('title')}
          </motion.h1>
          <motion.p
            variants={rise}
            custom={2}
            className="mt-3 max-w-md text-balance text-[15px] leading-6 text-ink-muted sm:text-base sm:leading-7"
          >
            {booking ? t('thanks_held', { name: firstName }) : t('thanks_plain')}
          </motion.p>
        </motion.header>

        <motion.div variants={rise} custom={3} initial="hidden" animate="show">
          <Card className="mt-10 overflow-hidden">
            <div className="px-5 py-5 sm:px-6">
              <ReferenceBlock reference={reference} status={booking ? booking.status || 'PENDING' : null} />
            </div>

            {booking && (
              <div className="border-t border-line px-5 py-5 sm:px-6 sm:py-6">
                <Ticket checkIn={booking.check_in} checkOut={booking.check_out} nights={booking.nights} today={config?.today} />
                {config?.arrival_time && config?.departure_time && (
                  <p className="mt-4 flex items-start gap-2 rounded-lg bg-[#fbf3ea] px-3 py-2.5 text-sm leading-6 text-ink">
                    <Clock aria-hidden className="mt-1 h-4 w-4 shrink-0 text-forest-700" />
                    {t('times', {
                      arrive: config.arrival_time,
                      leave: config.departure_time,
                      from: fmt(booking.check_in, t('share_date')),
                      to: fmt(booking.check_out, t('share_date')),
                    })}
                  </p>
                )}
              </div>
            )}

            <div className="flex items-start gap-2.5 border-t border-line bg-sand-25 px-5 py-3.5 text-sm leading-6 text-ink-muted sm:px-6">
              <Mail aria-hidden className="mt-1 h-4 w-4 shrink-0 text-ink-subtle" />
              <p className="min-w-0">
                {email ? (
                  <>
                    {t('copy_pre')}
                    <span className="font-medium text-ink [overflow-wrap:anywhere]">{email}</span>
                    {t('copy_post')}
                  </>
                ) : (
                  t('emails_note')
                )}
              </p>
            </div>
          </Card>
          <p className="mt-3 text-center text-sm text-ink-subtle">
            {t('plans_changed')}{' '}
            <Link to={`/my-booking?ref=${encodeURIComponent(reference)}`} className="link">
              {t('manage')}
            </Link>
          </p>

          <div className="mt-4 flex flex-col items-start gap-3 rounded-xl border border-line bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-sm text-ink-muted">{t('share_prompt')}</p>
            <ShareWhatsApp text={shareText} className="shrink-0" />
          </div>
        </motion.div>

        <motion.section
          variants={rise}
          custom={4}
          initial="hidden"
          animate="show"
          aria-labelledby="next-steps-heading"
          className="mt-12"
        >
          <h2 id="next-steps-heading" className="text-[17px] font-semibold text-ink">
            {t('next_heading')}
          </h2>
          <Timeline current={booking ? 0 : null} email={email} />
        </motion.section>

        <motion.section
          variants={rise}
          custom={5}
          initial="hidden"
          animate="show"
          aria-labelledby="while-you-wait-heading"
          className="mt-12"
        >
          <h2 id="while-you-wait-heading" className="text-[17px] font-semibold text-ink">
            {t('wait_heading')}
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            <li>
              <NextCard
                to="/nearby"
                icon={MapPinned}
                title={t('nearby_title')}
                description={t('nearby_desc')}
              />
            </li>
            <li>
              <NextCard
                to="/house"
                icon={DoorOpen}
                title={t('tour_title')}
                description={t('tour_desc')}
              />
            </li>
          </ul>
          <div className="mt-6 flex justify-center">
            <ButtonLink to="/" variant="ghost">
              <ArrowLeft aria-hidden /> {t('back')}
            </ButtonLink>
          </div>
        </motion.section>
      </div>
    </Page>
  )
}

/* ---------- Reference with copy ---------- */

async function copyText(text) {
  try {
    if (window.isSecureContext && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* fall back below */
  }
  // Plain-http hosts have no async clipboard: copy through a temporary, off-screen textarea.
  const active = document.activeElement
  const ta = document.createElement('textarea')
  try {
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none'
    document.body.appendChild(ta)
    ta.select()
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    ta.remove()
    if (active && typeof active.focus === 'function') active.focus()
  }
}

function ReferenceBlock({ reference, status }) {
  const t = useT(STRINGS)
  const [copyState, setCopyState] = useState('idle') // idle | copied | failed
  const textRef = useRef(null)
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async () => {
    const ok = await copyText(reference)
    if (!ok && textRef.current) {
      // Select the reference so it can be copied by hand.
      window.getSelection()?.selectAllChildren(textRef.current)
    }
    setCopyState(ok ? 'copied' : 'failed')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopyState('idle'), ok ? 2000 : 5000)
  }

  const copied = copyState === 'copied'

  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-ink-subtle">{t('reference')}</p>
        {status && <StatusPill status={status} />}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2">
        <p ref={textRef} className="font-mono text-[22px] font-medium leading-8 tracking-wide text-ink [overflow-wrap:anywhere]">
          {reference}
        </p>
        <Button
          variant="secondary"
          onClick={copy}
          aria-label={copied ? t('copied_aria') : t('copy_aria')}
          className={cx(copied && 'text-forest-800')}
        >
          {copied ? <Check aria-hidden className="text-forest-600" /> : <Copy aria-hidden />}
          {copied ? t('copied') : t('copy')}
        </Button>
      </div>
      <p aria-live="polite" className={cx('text-[13px] leading-5 text-ink-subtle', copyState === 'failed' ? 'mt-2' : 'sr-only')}>
        {copyState === 'copied' && t('copied_live')}
        {copyState === 'failed' && t('copy_failed')}
      </p>
    </div>
  )
}

/* ---------- What happens next ---------- */

function Timeline({ current, email }) {
  const t = useT(STRINGS)
  const steps = [
    { title: t('step1_title'), body: t('step1_body') },
    { title: t('step2_title'), body: email ? t('step2_body_email', { email }) : t('step2_body') },
    { title: t('step3_title'), body: t('step3_body') },
  ]
  return (
    <ol className="mt-5">
      {steps.map((s, i) => {
        const isCurrent = i === current
        const isLast = i === steps.length - 1
        return (
          <li key={s.title} className={cx('relative flex gap-4', !isLast && 'pb-7')} aria-current={isCurrent ? 'step' : undefined}>
            {!isLast && <span aria-hidden className="absolute bottom-1 left-4 top-9 w-px -translate-x-1/2 bg-line-strong" />}
            <span
              aria-hidden
              className={cx(
                'relative grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold tabular-nums ring-1 ring-inset',
                isCurrent ? 'bg-marigold-50 text-marigold-800 ring-marigold-300' : 'bg-surface text-ink-muted ring-line-strong',
              )}
            >
              {i + 1}
            </span>
            <div className="min-w-0 pt-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-medium leading-6 text-ink">
                {s.title}
                {isCurrent && <Badge tone="accent">{t('now')}</Badge>}
              </p>
              <p className="mt-1 text-sm leading-6 text-ink-muted [overflow-wrap:anywhere]">{s.body}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/* ---------- Next-step link cards ---------- */

function NextCard({ to, icon: Icon, title, description }) {
  return (
    <Link
      to={to}
      className="group flex h-full items-start gap-3.5 rounded-xl border border-line bg-surface p-4 shadow-xs transition-colors duration-150 hover:border-line-strong hover:bg-sand-25 sm:p-5"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-forest-50 text-forest-700 ring-1 ring-inset ring-forest-100">
        <Icon aria-hidden className="h-[18px] w-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[15px] font-semibold text-ink">
          {title}
          <ArrowRight
            aria-hidden
            className="h-4 w-4 shrink-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink"
          />
        </span>
        <span className="mt-1 block text-sm leading-6 text-ink-subtle">{description}</span>
      </span>
    </Link>
  )
}
