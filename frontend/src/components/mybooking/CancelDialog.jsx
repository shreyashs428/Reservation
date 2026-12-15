import { useEffect, useRef, useState } from 'react'
import { useDates, useT } from '../../lib/i18n'
import { Alert, Button, Field, Modal } from '../ui'
import { useErrorText } from './errorText'

const STRINGS = {
  en: {
    title_stay: 'Cancel your stay?',
    short_date: 'EEE, d MMM',
    title_request: 'Cancel your request?',
    keep_stay: 'Keep my stay',
    keep_request: 'Keep my request',
    cancelling: 'Cancelling…',
    yes_stay: 'Yes, cancel stay',
    yes_request: 'Yes, cancel request',
    told: 'The family is told straight away and the dates are released for other guests.',
    no_undo: 'This can’t be undone',
    no_undo_rest: ': to come another time, you’d send a new request.',
    label: 'Anything to tell the family?',
    placeholder: 'For example: plans changed, we’ll try again in spring.',
    left: '{n} characters left',
    hint: 'Sent with the cancellation. You can leave this empty.',
    failed: 'Couldn’t cancel',
    too_many: 'Too many tries. Please wait a minute, then try again.',
  },
  hi: {
    title_stay: 'अपना ठहरना रद्द करें?',
    short_date: 'EEE, d MMMM',
    title_request: 'अपना अनुरोध रद्द करें?',
    keep_stay: 'बुकिंग रहने दें',
    keep_request: 'अनुरोध रहने दें',
    cancelling: 'रद्द हो रहा है…',
    yes_stay: 'हाँ, ठहरना रद्द करें',
    yes_request: 'हाँ, अनुरोध रद्द करें',
    told: 'परिवार को तुरंत बता दिया जाएगा और तारीखें दूसरे मेहमानों के लिए खुल जाएँगी।',
    no_undo: 'इसे वापस नहीं लिया जा सकता',
    no_undo_rest: ': फिर कभी आना हो तो नया अनुरोध भेजना होगा।',
    label: 'परिवार से कुछ कहना चाहेंगे?',
    placeholder: 'जैसे: प्लान बदल गया, बसंत में फिर कोशिश करेंगे।',
    left: '{n} अक्षर बाकी',
    hint: 'यह रद्द करने के साथ भेजा जाएगा। आप इसे खाली भी छोड़ सकते हैं।',
    failed: 'रद्द नहीं हो पाया',
    too_many: 'बहुत बार कोशिश हो गई। कृपया एक मिनट रुककर फिर कोशिश करें।',
  },
  gu: {
    title_stay: 'તમારું રોકાણ રદ કરવું છે?',
    short_date: 'EEE, d MMM',
    title_request: 'તમારી વિનંતી રદ કરવી છે?',
    keep_stay: 'બુકિંગ રહેવા દો',
    keep_request: 'વિનંતી રહેવા દો',
    cancelling: 'રદ થઈ રહ્યું છે…',
    yes_stay: 'હા, રોકાણ રદ કરો',
    yes_request: 'હા, વિનંતી રદ કરો',
    told: 'પરિવારને તરત જણાવી દેવાશે અને તારીખો બીજા મહેમાનો માટે ખુલી જશે.',
    no_undo: 'આ પાછું વાળી શકાશે નહીં',
    no_undo_rest: ': ફરી ક્યારેક આવવું હોય તો નવી વિનંતી મોકલવી પડશે.',
    label: 'પરિવારને કંઈ કહેવું છે?',
    placeholder: 'જેમ કે: પ્લાન બદલાયો, વસંતમાં ફરી પ્રયાસ કરીશું.',
    left: '{n} અક્ષર બાકી',
    hint: 'આ રદ કરવાની સાથે મોકલાશે. તમે તેને ખાલી પણ છોડી શકો છો.',
    failed: 'રદ ન થઈ શક્યું',
    too_many: 'ઘણી વાર પ્રયાસ થઈ ગયો. કૃપા કરીને એક મિનિટ રાહ જોઈને ફરી પ્રયાસ કરો.',
  },
}

const REASON_MAX = 500

/** Confirm step for cancelling, with an optional note to the family. */
export default function CancelDialog({ open, booking, busy, error, onClose, onConfirm }) {
  const [reason, setReason] = useState('')
  const keepRef = useRef(null)
  const t = useT(STRINGS)
  const text = useErrorText()
  const { fmt } = useDates()
  const nice = (d) => fmt(d, t('short_date'))
  const confirmed = booking?.status === 'APPROVED'

  useEffect(() => {
    if (open) setReason('')
  }, [open])

  if (!booking) return null
  const left = REASON_MAX - reason.length

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      dismissible={!busy}
      initialFocusRef={keepRef}
      title={confirmed ? t('title_stay') : t('title_request')}
      description={`${nice(booking.check_in)} → ${nice(booking.check_out)} · ${booking.reference}`}
      footer={
        <>
          <Button ref={keepRef} variant="secondary" onClick={onClose} disabled={busy}>
            {confirmed ? t('keep_stay') : t('keep_request')}
          </Button>
          <Button variant="danger" loading={busy} onClick={() => onConfirm(reason.trim())}>
            {busy ? t('cancelling') : confirmed ? t('yes_stay') : t('yes_request')}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy) onConfirm(reason.trim())
        }}
      >
        <p className="text-sm leading-6 text-ink-muted">
          {t('told')}{' '}
          <span className="font-medium text-ink">{t('no_undo')}</span>
          {t('no_undo_rest')}
        </p>
        <Field
          className="mt-4"
          label={t('label')}
          optional
          textarea
          rows={3}
          value={reason}
          maxLength={REASON_MAX}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t('placeholder')}
          hint={left <= 100 ? t('left', { n: left }) : t('hint')}
          disabled={busy}
        />
        {error && (
          <div className="mt-4">
            <Alert tone="error" title={t('failed')}>
              {error.status === 429 ? t('too_many') : text(error)}
            </Alert>
          </div>
        )}
      </form>
    </Modal>
  )
}
