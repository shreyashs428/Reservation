import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import BookingCard from '../components/mybooking/BookingCard'
import CancelDialog from '../components/mybooking/CancelDialog'
import LookupForm from '../components/mybooking/LookupForm'
import { Alert, Button, ButtonLink, Page, PageHeader } from '../components/ui'
import { useErrorText } from '../components/mybooking/errorText'
import { api } from '../lib/api'
import { useT } from '../lib/i18n'
import { useConfig } from '../lib/useConfig'

/*
  "My booking": a guest finds a request with its reference + the email they booked with,
  sees where it stands, and can cancel it. Only the reference is remembered (sessionStorage),
  never the email.
*/

const STORAGE_KEY = 'vrindavan.myBooking.ref'

const STRINGS = {
  en: {
    doc_title: 'Your booking · {name}',
    eyebrow: 'Manage',
    title: 'Your booking',
    description: 'Check where your request stands, or cancel it if your plans change.',
    found: 'Found booking {ref}.',
    cancelled_live: 'Booking {ref} is cancelled. A confirmation is on its way to your email.',
    cancelled_title: 'Your booking is cancelled',
    cancelled_body: 'The family has been told and the dates are free again. A confirmation is on its way to your email.',
    another: 'Look up another booking',
    nearby: 'Explore nearby places',
    cant_find: 'Can’t find your reference? It starts with VR- and is in the subject of our emails. Check your spam folder too.',
  },
  hi: {
    doc_title: 'आपकी बुकिंग · {name}',
    eyebrow: 'मैनेज करें',
    title: 'आपकी बुकिंग',
    description: 'देखें कि आपका अनुरोध कहाँ तक पहुँचा, या प्लान बदल जाए तो उसे रद्द करें।',
    found: 'बुकिंग {ref} मिल गई।',
    cancelled_live: 'बुकिंग {ref} रद्द हो गई है। इसकी पुष्टि आपके ईमेल पर भेजी जा रही है।',
    cancelled_title: 'आपकी बुकिंग रद्द हो गई है',
    cancelled_body: 'परिवार को बता दिया गया है और तारीखें फिर से खाली हैं। इसकी पुष्टि आपके ईमेल पर भेजी जा रही है।',
    another: 'दूसरी बुकिंग खोजें',
    nearby: 'आस-पास की जगहें देखें',
    cant_find: 'रेफ़रेंस नहीं मिल रहा? यह VR- से शुरू होता है और हमारे ईमेल के सब्जेक्ट में लिखा होता है। अपना स्पैम फ़ोल्डर भी देख लें।',
  },
  gu: {
    doc_title: 'તમારું બુકિંગ · {name}',
    eyebrow: 'મૅનેજ કરો',
    title: 'તમારું બુકિંગ',
    description: 'તમારી વિનંતી ક્યાં સુધી પહોંચી તે જુઓ, અથવા પ્લાન બદલાય તો તેને રદ કરો.',
    found: 'બુકિંગ {ref} મળી ગયું.',
    cancelled_live: 'બુકિંગ {ref} રદ થઈ ગયું છે. તેની પુષ્ટિ તમારા ઈમેલ પર મોકલાઈ રહી છે.',
    cancelled_title: 'તમારું બુકિંગ રદ થઈ ગયું છે',
    cancelled_body: 'પરિવારને જણાવી દેવાયું છે અને તારીખો ફરી ખાલી છે. તેની પુષ્ટિ તમારા ઈમેલ પર મોકલાઈ રહી છે.',
    another: 'બીજું બુકિંગ શોધો',
    nearby: 'આસપાસની જગ્યાઓ જુઓ',
    cant_find: 'રેફરન્સ નથી મળતો? તે VR-થી શરૂ થાય છે અને અમારા ઈમેલના સબ્જેક્ટમાં લખેલો હોય છે. તમારું સ્પામ ફોલ્ડર પણ જોઈ લો.',
  },
}

function readStoredRef() {
  try {
    return sessionStorage.getItem(STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

function storeRef(ref) {
  try {
    sessionStorage.setItem(STORAGE_KEY, ref)
  } catch {
    /* private mode: nothing to remember */
  }
}

function useDocumentTitle(title) {
  useEffect(() => {
    const previous = document.title
    document.title = title
    return () => {
      document.title = previous
    }
  }, [title])
}

export default function MyBooking() {
  const [params] = useSearchParams()
  const { config } = useConfig()
  const [initialRef, setInitialRef] = useState(() => (params.get('ref') || readStoredRef()).trim().toUpperCase().slice(0, 20))

  const [booking, setBooking] = useState(null)
  const [email, setEmail] = useState('')
  const [lookupState, setLookupState] = useState({ loading: false, error: null })
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelState, setCancelState] = useState({ busy: false, error: null })
  const [justCancelled, setJustCancelled] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const [conflict, setConflict] = useState(null)
  const t = useT(STRINGS)
  const errorText = useErrorText()
  const headingRef = useRef(null)
  const focusHeading = useRef(false)

  useDocumentTitle(t('doc_title', { name: config?.property_name || '74, Vrindavan' }))

  useEffect(() => {
    if (booking && focusHeading.current) {
      focusHeading.current = false
      headingRef.current?.focus()
    }
  }, [booking, justCancelled])

  const lookup = async (reference, mail) => {
    setLookupState({ loading: true, error: null })
    setAnnouncement('')
    try {
      const data = await api.myBooking.lookup(reference, mail)
      storeRef(data.reference)
      setInitialRef(data.reference)
      setEmail(mail)
      setJustCancelled(false)
      focusHeading.current = true
      setBooking(data)
      setLookupState({ loading: false, error: null })
      setAnnouncement(t('found', { ref: data.reference }))
    } catch (e) {
      setLookupState({ loading: false, error: e })
    }
  }

  const confirmCancel = async (reason) => {
    setCancelState({ busy: true, error: null })
    try {
      const data = await api.myBooking.cancel(booking.reference, email, reason)
      setCancelState({ busy: false, error: null })
      setCancelOpen(false)
      focusHeading.current = true
      setJustCancelled(true)
      setBooking(data)
      setAnnouncement(t('cancelled_live', { ref: data.reference }))
    } catch (e) {
      if (e.status === 409) {
        // Already cancelled elsewhere, or the owner just decided: show the real state.
        setCancelOpen(false)
        setCancelState({ busy: false, error: null })
        try {
          const fresh = await api.myBooking.lookup(booking.reference, email)
          setBooking(fresh)
        } catch {
          /* keep what we have */
        }
        setAnnouncement(errorText(e))
        setLookupState({ loading: false, error: null })
        setConflict(e)
      } else {
        setCancelState({ busy: false, error: e })
      }
    }
  }

  const reset = () => {
    setBooking(null)
    setJustCancelled(false)
    setConflict(null)
    setAnnouncement('')
  }

  return (
    <Page className="container-page py-10 sm:py-14">
      <div className="mx-auto max-w-2xl">
        <PageHeader
          eyebrow={t('eyebrow')}
          title={t('title')}
          description={t('description')}
        />

        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>

        <div className="mt-8 space-y-4 sm:mt-10">
          {!booking ? (
            <LookupForm
              initialRef={initialRef}
              initialEmail={email}
              loading={lookupState.loading}
              error={lookupState.error}
              onSubmit={lookup}
            />
          ) : (
            <>
              {justCancelled && (
                <Alert tone="success" title={t('cancelled_title')}>
                  {t('cancelled_body')}
                </Alert>
              )}
              {conflict && !justCancelled && <Alert tone="warn">{errorText(conflict)}</Alert>}
              <BookingCard
                ref={headingRef}
                booking={booking}
                todayIso={config?.today}
                onCancel={() => {
                  setCancelState({ busy: false, error: null })
                  setConflict(null)
                  setCancelOpen(true)
                }}
              />
              <div className="flex flex-col-reverse items-stretch gap-2 pt-2 sm:flex-row sm:items-center sm:justify-between">
                <Button variant="ghost" onClick={reset}>
                  <ArrowLeft aria-hidden /> {t('another')}
                </Button>
                {booking.status === 'PENDING' || booking.status === 'APPROVED' ? (
                  <ButtonLink to="/nearby" variant="ghost">
                    {t('nearby')} <ArrowRight aria-hidden />
                  </ButtonLink>
                ) : null}
              </div>
            </>
          )}
        </div>

        {!booking && (
          <p className="mt-6 text-sm leading-6 text-ink-subtle">
            {t('cant_find')}
          </p>
        )}
      </div>

      <CancelDialog
        open={cancelOpen}
        booking={booking}
        busy={cancelState.busy}
        error={cancelState.error}
        onClose={() => setCancelOpen(false)}
        onConfirm={confirmCancel}
      />
    </Page>
  )
}
