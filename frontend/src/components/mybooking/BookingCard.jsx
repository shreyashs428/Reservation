import { isValid, parseISO } from 'date-fns'
import { ArrowRight, CalendarCheck, CalendarX2, Clock, House, MessageSquareText, XCircle } from 'lucide-react'
import { forwardRef } from 'react'
import { useDates, useT } from '../../lib/i18n'
import Ticket from '../Ticket'
import { Button, ButtonLink, Card, StatusPill, cx } from '../ui'

/** Server datetimes may come without a zone (SQLite); they are UTC. */
export function parseServerDate(value) {
  if (!value) return null
  const s = String(value).trim().replace(' ', 'T')
  const d = parseISO(/(?:z|[+-]\d{2}(?::?\d{2})?)$/i.test(s) ? s : `${s}Z`)
  return isValid(d) ? d : null
}

const STRINGS = {
  en: {
    day_format: 'd MMM yyyy',
    pending_title: 'Waiting for the family to reply',
    pending_body: 'Your dates are held while they review your request. You’ll get an email either way, and if it doesn’t work out, the email says why.',
    ended_title: 'This stay has ended',
    ended_body: 'We hope you had a lovely time at the farmhouse.',
    staying_title: 'You’re staying now',
    staying_body: 'Enjoy your time at the farmhouse. Your confirmation email has everything you need.',
    confirmed_title: 'Your stay is confirmed',
    confirmed_body: 'The dates are yours. Your confirmation email has the details, so keep it handy for arrival.',
    rejected_title: 'This request wasn’t confirmed',
    rejected_body: 'The dates were released. You’re welcome to pick other dates any time.',
    cancelled_title: 'You cancelled this booking',
    cancelled_on: 'Cancelled on {date}. ',
    cancelled_body: 'The family has been told and the dates are free again.',
    status_title: 'Booking status',
    reference: 'Reference',
    booking_sr: 'Booking ',
    requested: ' · requested {date}',
    your_note_sr: 'Your note: ',
    reason_family: 'Reason from the family',
    note_family: 'Your note to the family',
    plans_changed: 'Plans changed? Cancelling frees the dates for other guests.',
    cancel_booking: 'Cancel booking',
    cancel_request: 'Cancel request',
    still_hoping: 'Still hoping to visit? Send a fresh request any time.',
    pick_new: 'Pick new dates',
  },
  hi: {
    day_format: 'd MMMM yyyy',
    pending_title: 'परिवार के जवाब का इंतज़ार है',
    pending_body: 'जब तक वे आपका अनुरोध देख रहे हैं, आपकी तारीखें रोककर रखी गई हैं। जवाब जो भी हो, आपको ईमेल मिलेगा, और अगर बात नहीं बनी तो ईमेल में वजह भी लिखी होगी।',
    ended_title: 'यह ठहराव पूरा हो चुका है',
    ended_body: 'उम्मीद है फ़ार्महाउस पर आपका समय अच्छा बीता।',
    staying_title: 'आप अभी यहाँ ठहरे हुए हैं',
    staying_body: 'फ़ार्महाउस में अपने समय का आनंद लें। ज़रूरी सारी जानकारी आपके कन्फ़र्मेशन ईमेल में है।',
    confirmed_title: 'आपका ठहरना पक्का हो गया है',
    confirmed_body: 'ये तारीखें अब आपकी हैं। पूरी जानकारी कन्फ़र्मेशन ईमेल में है, आते समय इसे संभालकर रखें।',
    rejected_title: 'यह अनुरोध पक्का नहीं हो पाया',
    rejected_body: 'तारीखें फिर से खोल दी गई हैं। आप कभी भी दूसरी तारीखें चुन सकते हैं।',
    cancelled_title: 'आपने यह बुकिंग रद्द कर दी है',
    cancelled_on: '{date} को रद्द की गई। ',
    cancelled_body: 'परिवार को बता दिया गया है और तारीखें फिर से खाली हैं।',
    status_title: 'बुकिंग की स्थिति',
    reference: 'रेफ़रेंस',
    booking_sr: 'बुकिंग ',
    requested: ' · अनुरोध की तारीख {date}',
    your_note_sr: 'आपका नोट: ',
    reason_family: 'परिवार की ओर से वजह',
    note_family: 'परिवार के लिए आपका नोट',
    plans_changed: 'प्लान बदल गया? रद्द करने से तारीखें दूसरे मेहमानों के लिए खुल जाएँगी।',
    cancel_booking: 'बुकिंग रद्द करें',
    cancel_request: 'अनुरोध रद्द करें',
    still_hoping: 'अब भी आना चाहते हैं? कभी भी नया अनुरोध भेजें।',
    pick_new: 'नई तारीखें चुनें',
  },
  gu: {
    day_format: 'd MMM yyyy',
    pending_title: 'પરિવારના જવાબની રાહ છે',
    pending_body: 'તેઓ તમારી વિનંતી જુએ ત્યાં સુધી તમારી તારીખો રાખી મૂકી છે. જવાબ જે પણ હોય, તમને ઈમેલ મળશે, અને જો મેળ ન પડે તો ઈમેલમાં કારણ પણ લખેલું હશે.',
    ended_title: 'આ રોકાણ પૂરું થયું',
    ended_body: 'આશા છે કે ફાર્મહાઉસ પર તમારો સમય મજાનો રહ્યો.',
    staying_title: 'તમે અત્યારે અહીં રોકાયા છો',
    staying_body: 'ફાર્મહાઉસમાં તમારા સમયનો આનંદ માણો. જરૂરી બધી માહિતી તમારા કન્ફર્મેશન ઈમેલમાં છે.',
    confirmed_title: 'તમારું રોકાણ પાકું થઈ ગયું છે',
    confirmed_body: 'આ તારીખો હવે તમારી છે. બધી વિગતો કન્ફર્મેશન ઈમેલમાં છે, આવો ત્યારે તે હાથવગો રાખજો.',
    rejected_title: 'આ વિનંતી પાકી થઈ શકી નહીં',
    rejected_body: 'તારીખો ફરી ખુલ્લી કરી દેવાઈ છે. તમે ગમે ત્યારે બીજી તારીખો પસંદ કરી શકો છો.',
    cancelled_title: 'તમે આ બુકિંગ રદ કર્યું છે',
    cancelled_on: '{date}ના રોજ રદ થયું. ',
    cancelled_body: 'પરિવારને જણાવી દેવાયું છે અને તારીખો ફરી ખાલી છે.',
    status_title: 'બુકિંગની સ્થિતિ',
    reference: 'રેફરન્સ',
    booking_sr: 'બુકિંગ ',
    requested: ' · વિનંતીની તારીખ {date}',
    your_note_sr: 'તમારી નોંધ: ',
    reason_family: 'પરિવાર તરફથી કારણ',
    note_family: 'પરિવાર માટે તમારી નોંધ',
    plans_changed: 'પ્લાન બદલાયો? રદ કરવાથી તારીખો બીજા મહેમાનો માટે ખુલી જશે.',
    cancel_booking: 'બુકિંગ રદ કરો',
    cancel_request: 'વિનંતી રદ કરો',
    still_hoping: 'હજુ પણ આવવું છે? ગમે ત્યારે નવી વિનંતી મોકલો.',
    pick_new: 'નવી તારીખો પસંદ કરો',
  },
}

/** What this status means for the guest, and what comes next. */
function stateCopy(b, todayIso, t, day) {
  const ended = todayIso && b.check_out <= todayIso
  const staying = todayIso && b.check_in <= todayIso && !ended
  switch (b.status) {
    case 'PENDING':
      return {
        icon: Clock,
        tone: 'accent',
        title: t('pending_title'),
        body: t('pending_body'),
      }
    case 'APPROVED':
      if (ended) return { icon: House, tone: 'neutral', title: t('ended_title'), body: t('ended_body') }
      if (staying) return { icon: House, tone: 'brand', title: t('staying_title'), body: t('staying_body') }
      return {
        icon: CalendarCheck,
        tone: 'brand',
        title: t('confirmed_title'),
        body: t('confirmed_body'),
      }
    case 'REJECTED':
      return {
        icon: XCircle,
        tone: 'neutral',
        title: t('rejected_title'),
        body: t('rejected_body'),
      }
    case 'CANCELLED':
      return {
        icon: CalendarX2,
        tone: 'neutral',
        title: t('cancelled_title'),
        body: `${b.cancelled_at && day(b.cancelled_at) ? t('cancelled_on', { date: day(b.cancelled_at) }) : ''}${t('cancelled_body')}`,
      }
    default:
      return { icon: Clock, tone: 'neutral', title: t('status_title'), body: '' }
  }
}

const ICON_TONES = {
  accent: 'bg-marigold-50 text-marigold-700 ring-marigold-200',
  brand: 'bg-forest-50 text-forest-700 ring-forest-200',
  neutral: 'bg-sand-100 text-ink-muted ring-line-strong',
}

const BookingCard = forwardRef(function BookingCard({ booking: b, todayIso, onCancel }, headingRef) {
  const t = useT(STRINGS)
  const { fmt } = useDates()
  const day = (value) => {
    const d = parseServerDate(value)
    return d ? fmt(d, t('day_format')) : null
  }
  const copy = stateCopy(b, todayIso, t, day)
  const Icon = copy.icon
  const requested = day(b.created_at)
  const closed = b.status === 'REJECTED' || b.status === 'CANCELLED'
  const note = b.status === 'REJECTED' ? b.rejection_reason : b.status === 'CANCELLED' ? b.cancel_reason : null

  return (
    <Card as="article" aria-labelledby="booking-heading" className="overflow-hidden">
      <div className="px-5 py-5 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-medium text-ink-subtle">{t('reference')}</p>
          <StatusPill status={b.status} />
        </div>
        <h2
          id="booking-heading"
          ref={headingRef}
          tabIndex={-1}
          className="mt-1.5 font-mono text-[22px] font-medium leading-8 tracking-wide text-ink outline-none [overflow-wrap:anywhere]"
        >
          <span className="sr-only">{t('booking_sr')}</span>
          {b.reference}
        </h2>
        <p className="mt-1 text-sm text-ink-subtle">
          {b.name}
          {requested && t('requested', { date: requested })}
        </p>
      </div>

      <div className={cx('border-t border-line px-5 py-5 sm:px-6 sm:py-6', closed && 'opacity-70')}>
        <Ticket checkIn={b.check_in} checkOut={b.check_out} nights={b.nights} today={todayIso} />
      </div>

      {b.comments && (
        <div className="flex items-start gap-2.5 border-t border-line px-5 py-3.5 text-sm leading-6 text-ink-muted sm:px-6">
          <MessageSquareText aria-hidden className="mt-1 h-4 w-4 shrink-0 text-ink-subtle" />
          <p className="min-w-0 whitespace-pre-line [overflow-wrap:anywhere]">
            <span className="sr-only">{t('your_note_sr')}</span>
            {b.comments}
          </p>
        </div>
      )}

      <section aria-labelledby="state-title" className="border-t border-line bg-sand-25 px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3.5">
          <span aria-hidden className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-full ring-1 ring-inset', ICON_TONES[copy.tone])}>
            <Icon className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 flex-1 pt-1">
            <h3 id="state-title" className="text-[15px] font-semibold leading-6 text-ink">
              {copy.title}
            </h3>
            <p className="mt-1 text-sm leading-6 text-ink-muted">{copy.body}</p>
            {note && (
              <figure className="mt-3 rounded-lg bg-surface px-4 py-3 ring-1 ring-inset ring-line">
                <figcaption className="text-xs font-medium text-ink-subtle">
                  {b.status === 'REJECTED' ? t('reason_family') : t('note_family')}
                </figcaption>
                <blockquote className="mt-1 whitespace-pre-line text-sm leading-6 text-ink [overflow-wrap:anywhere]">{note}</blockquote>
              </figure>
            )}
          </div>
        </div>

        {(b.can_cancel || closed) && (
          <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            {b.can_cancel ? (
              <>
                <p className="text-[13px] leading-5 text-ink-subtle">
                  {t('plans_changed')}
                </p>
                <Button variant="danger-outline" onClick={onCancel} className="max-sm:w-full">
                  {b.status === 'APPROVED' ? t('cancel_booking') : t('cancel_request')}
                </Button>
              </>
            ) : (
              <>
                <p className="text-[13px] leading-5 text-ink-subtle">{t('still_hoping')}</p>
                <ButtonLink to="/#book" variant="primary" className="max-sm:w-full">
                  {t('pick_new')} <ArrowRight aria-hidden />
                </ButtonLink>
              </>
            )}
          </div>
        )}
      </section>
    </Card>
  )
})

export default BookingCard
