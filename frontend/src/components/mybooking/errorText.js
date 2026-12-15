import { useCallback } from 'react'
import { useLang } from '../../lib/i18n'

/*
  The API answers in English with a machine `code` (see backend/app/cancellation.py and errors.py).
  English shows the server text as-is; Hindi and Gujarati map known codes to their own wording
  and fall back to the server text for anything unknown.
*/
const MESSAGES = {
  hi: {
    NOT_FOUND: 'इस रेफ़रेंस और ईमेल से कोई बुकिंग नहीं मिली। कृपया दोनों जाँचकर फिर कोशिश करें।',
    RATE_LIMIT: 'बहुत बार कोशिश हो गई। कृपया थोड़ी देर रुककर फिर कोशिश करें।',
    VALIDATION: 'भरी गई जानकारी में कुछ गड़बड़ है। कृपया जाँचकर फिर कोशिश करें।',
    ALREADY_CANCELLED: 'यह बुकिंग पहले ही रद्द हो चुकी है।',
    NOT_CANCELLABLE_REJECTED: 'यह अनुरोध पक्का नहीं हुआ था, इसलिए रद्द करने को कुछ नहीं है।',
    NOT_CANCELLABLE: 'यह ठहराव पूरा हो चुका है, इसलिए अब इसे रद्द नहीं किया जा सकता।',
    CONFLICT: 'यह बुकिंग अभी-अभी बदली है। कृपया इसे फिर से खोजें।',
    NETWORK: 'सर्वर से जुड़ नहीं पाए। अपना इंटरनेट कनेक्शन जाँचकर फिर कोशिश करें।',
    GENERIC: 'कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।',
  },
  gu: {
    NOT_FOUND: 'આ રેફરન્સ અને ઈમેલથી કોઈ બુકિંગ મળ્યું નથી. કૃપા કરીને બંને તપાસીને ફરી પ્રયાસ કરો.',
    RATE_LIMIT: 'ઘણી વાર પ્રયાસ થઈ ગયો. કૃપા કરીને થોડી વાર રાહ જોઈને ફરી પ્રયાસ કરો.',
    VALIDATION: 'ભરેલી માહિતીમાં કંઈક ભૂલ છે. કૃપા કરીને તપાસીને ફરી પ્રયાસ કરો.',
    ALREADY_CANCELLED: 'આ બુકિંગ પહેલેથી રદ થઈ ગયું છે.',
    NOT_CANCELLABLE_REJECTED: 'આ વિનંતી પાકી થઈ નહોતી, એટલે રદ કરવા જેવું કંઈ નથી.',
    NOT_CANCELLABLE: 'આ રોકાણ પૂરું થઈ ગયું છે, એટલે હવે તેને રદ કરી શકાય નહીં.',
    CONFLICT: 'આ બુકિંગમાં હમણાં જ ફેરફાર થયો છે. કૃપા કરીને તેને ફરી શોધો.',
    NETWORK: 'સર્વર સુધી પહોંચી શકાયું નહીં. તમારું ઇન્ટરનેટ કનેક્શન તપાસીને ફરી પ્રયાસ કરો.',
    GENERIC: 'કંઈક ગરબડ થઈ. કૃપા કરીને ફરી પ્રયાસ કરો.',
  },
}

function keyFor(error) {
  if (!error) return null
  if (error.status === 0) return 'NETWORK'
  if (error.code === 'NOT_CANCELLABLE' && error.data?.status === 'REJECTED') return 'NOT_CANCELLABLE_REJECTED'
  if (error.code) return error.code
  if (error.status >= 500 || !error.data?.detail) return 'GENERIC'
  return null
}

/** Returns text(error): the message to show for an ApiError in the current language. */
export function useErrorText() {
  const { lang } = useLang()
  return useCallback(
    (error) => {
      if (!error) return ''
      const own = MESSAGES[lang]?.[keyFor(error)]
      return own || error.message
    },
    [lang],
  )
}
