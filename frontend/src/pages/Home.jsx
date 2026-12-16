/*
  Home and booking page.

  - Loads /api/config, then availability for the whole booking window.
  - ?in=yyyy-MM-dd&out=yyyy-MM-dd (links from the AI assistant) preselect a stay once
    availability is known, scroll the booking section into view, then leave the URL.
  - Submits the request and opens /booked/:reference with router state
    { booking, name, email } (see pages/Booked.jsx).
*/
import { addDays, differenceInCalendarMonths } from 'date-fns'
import { motion } from 'framer-motion'
import { ArrowRight, CalendarDays, ChevronDown, Clock, DoorOpen, Info, MailCheck, MapPin, RefreshCw, Send, Users } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import BookingForm from '../components/BookingForm'
import Calendar, { Legend } from '../components/Calendar'
import SelectionSummary from '../components/SelectionSummary'
import CalendarSkeleton from '../components/booking/CalendarSkeleton'
import QuickPicks from '../components/booking/QuickPicks'
import { checkInProblem, freeWeekends, parseIsoDate, stayProblem, useRuleText } from '../components/booking/rules'
import { Alert, Button, Page, cx, fadeUp } from '../components/ui'
import StatStrip from '../components/StatStrip'
import { TOUR_STOP_COUNT } from '../data/tour'
import { api } from '../lib/api'
import { fromIso, iso } from '../lib/dates'
import { COMMON, useDates, useLang, useT } from '../lib/i18n'
import { useDocumentTitle } from '../lib/useDocumentTitle'

const STRINGS = {
  en: {
    doc_title: 'Advance Booking',
    ...COMMON.en,
    hero_eyebrow: 'A private family farmhouse',
    hero_lead: 'A quiet retreat near Ahmedabad, for family and friends. Pick your dates and request a stay.',
    hero_cta: 'Check availability',
    hero_badge: 'Near Ahmedabad, Gujarat',
    illustrative: 'Illustrative image',
    seal_top: 'PRIVATE STAYS',
    seal_bottom: 'GUJARAT',
    shortcuts: 'Plan your visit shortcuts',
    sc_free: 'Next free arrival day',
    sc_free_today: 'Arrive today',
    sc_free_none: 'No dates in booking window',
    sc_tour: 'Explore the farmhouse',
    sc_tour_detail: 'Walk through the house',
    sc_nearby: 'Around Ahmedabad',
    sc_nearby_detail: 'Browse {n} places',
    stat_window: 'days ahead you can book',
    arrive_at: 'Expected arrival around',
    leave_by: 'Expected departure by',
    stat_nights: 'nights per stay, at most',
    stat_rooms: 'stops on the house tour',
    stat_places: 'places to visit nearby',
    stats_label: 'The farmhouse at a glance',
    sc_nearby_plain: 'Browse nearby places',
    plan_eyebrow: 'Plan your visit',
    plan_title: 'Book your stay',
    plan_sub: 'Select your dates and send a request for the owner to review.',
    plan_rules: 'Up to {nights} · Book up to {days} days ahead',
    cal_title: 'Availability Calendar',
    cal_sub: 'Choose your expected arrival and departure dates.',
    form_title: 'Request a Stay',
    form_sub: 'Share your details with the owner.',
    eyebrow: 'Farmhouse near Ahmedabad',
    h1_before: 'Advance Booking for ',
    h1_after: '',
    lead: 'Pick your nights at our family farmhouse, tell us who’s coming, and the owner will reply by email.',
    rules_label: 'Booking rules',
    fact_nights: 'Up to {nights} per stay',
    fact_ahead: 'Book up to {days} days ahead',
    fact_email: 'The owner confirms by email',
    cta_dates: 'Check dates',
    book_title: 'Choose your nights',
    book_sub: 'Pick your arrival day, then your departure day. Stays are up to {nights}.',
    book_sub_plain: 'Pick your arrival day, then your departure day.',
    load_error: 'Couldn’t load the calendar',
    reload: 'Retry',
    your_stay: 'Your stay',
    hint_preselect_bad: 'We couldn’t preselect {range}: {problem} Please pick other dates.',
    hint_preselect_bad_in: 'We couldn’t preselect that arrival day: {problem}',
    hint_preselected: '{range} is selected. Add your details to send the request.',
    hint_checkin_selected: 'Arrival day selected. Now pick your departure day (up to {nights}).',
    hint_pick_checkout: 'Now pick your departure day (up to {nights}).',
    taken_title: 'Those dates were just taken',
    taken_text: 'Someone else requested them a moment ago. The calendar has been refreshed, please pick other dates.',
    check_fields: 'Please check the highlighted details.',
    cant_request: 'Those dates can’t be requested',
    too_many: 'Too many requests',
    too_many_text: 'Please wait a minute, then try again.',
    offline: 'You seem to be offline',
    went_wrong: 'Something went wrong',
    how_eyebrow: 'How it works',
    how_title: 'Three simple steps',
    step: 'Step {n}: ',
    s1_title: 'Pick your nights',
    s1_text: 'Choose an arrival day within the next {days} days and stay up to {nights}.',
    s1_text_plain: 'Choose an arrival day in the booking window and how many nights you’d like.',
    s2_title: 'Send your request',
    s2_text: 'Tell us who’s coming. Your dates are held while the owner reviews your request.',
    s3_title: 'Get the answer by email',
    s3_text: 'The owner approves or declines, and you get an email either way.',
    explore_eyebrow: 'Before you visit',
    explore_title: 'Get a feel for the place',
    nearby_title: 'Nearby places',
    nearby_text: 'Heritage walks, stepwells, lakes and food streets around Ahmedabad',
    nearby_cta: 'See what’s nearby',
  },
  hi: {
    doc_title: 'एडवांस बुकिंग',
    ...COMMON.hi,
    hero_eyebrow: 'एक निजी पारिवारिक फ़ार्महाउस',
    hero_lead: 'अहमदाबाद के पास एक शांत जगह, परिवार और दोस्तों के लिए। अपनी तारीख़ें चुनें और ठहरने का अनुरोध भेजें।',
    hero_cta: 'उपलब्धता देखें',
    hero_badge: 'अहमदाबाद के पास, गुजरात',
    illustrative: 'सांकेतिक तस्वीर',
    seal_top: 'PRIVATE STAYS',
    seal_bottom: 'GUJARAT',
    shortcuts: 'आपकी यात्रा के लिए शॉर्टकट',
    sc_free: 'आगमन का अगला खाली दिन',
    sc_free_today: 'आज ही पहुँचें',
    sc_free_none: 'बुकिंग की अवधि में कोई तारीख़ खाली नहीं',
    sc_tour: 'फ़ार्महाउस देखें',
    sc_tour_detail: 'घर के अंदर घूमें',
    sc_nearby: 'अहमदाबाद के आसपास',
    sc_nearby_detail: '{n} जगहें देखें',
    stat_window: 'दिन पहले तक बुकिंग',
    arrive_at: 'अनुमानित आगमन लगभग',
    leave_by: 'अनुमानित प्रस्थान, इस समय तक:',
    stat_nights: 'रातें, एक बार में ज़्यादा से ज़्यादा',
    stat_rooms: 'घर के टूर में पड़ाव',
    stat_places: 'आस-पास घूमने की जगहें',
    stats_label: 'फ़ार्महाउस एक नज़र में',
    sc_nearby_plain: 'आसपास की जगहें देखें',
    plan_eyebrow: 'अपनी यात्रा की योजना',
    plan_title: 'अपना ठहराव बुक करें',
    plan_sub: 'अपनी तारीख़ें चुनें और मालिक को अनुरोध भेजें।',
    plan_rules: '{nights} तक · {days} दिन पहले तक बुकिंग',
    cal_title: 'उपलब्धता कैलेंडर',
    cal_sub: 'अपनी अनुमानित आगमन और प्रस्थान की तारीख़ें चुनें।',
    form_title: 'ठहरने का अनुरोध',
    form_sub: 'मालिक के साथ अपनी जानकारी साझा करें।',
    eyebrow: 'अहमदाबाद के पास फ़ार्महाउस',
    h1_before: '',
    h1_after: ' की एडवांस बुकिंग',
    lead: 'हमारे पारिवारिक फ़ार्महाउस में अपनी रातें चुनें, बताएँ कि कौन-कौन आ रहा है, और मालिक ईमेल से जवाब देंगे।',
    rules_label: 'बुकिंग के नियम',
    fact_nights: 'एक बार में {nights} तक',
    fact_ahead: '{days} दिन आगे तक की बुकिंग',
    fact_email: 'मालिक ईमेल से पक्का करते हैं',
    cta_dates: 'तारीख़ें देखें',
    book_title: 'अपनी रातें चुनें',
    book_sub: 'पहले आगमन का दिन चुनें, फिर प्रस्थान का। एक बार में {nights} तक रुक सकते हैं।',
    book_sub_plain: 'पहले आगमन का दिन चुनें, फिर प्रस्थान का।',
    load_error: 'कैलेंडर लोड नहीं हो सका',
    reload: 'फिर कोशिश करें',
    your_stay: 'आपका ठहराव',
    hint_preselect_bad: '{range} पहले से नहीं चुन सके: {problem} कृपया दूसरी तारीख़ें चुनें।',
    hint_preselect_bad_in: 'आगमन का वह दिन पहले से नहीं चुन सके: {problem}',
    hint_preselected: '{range} चुन लिया गया है। अनुरोध भेजने के लिए अपनी जानकारी भरें।',
    hint_checkin_selected: 'आगमन का दिन चुन लिया गया। अब प्रस्थान का दिन चुनें ({nights} तक)।',
    hint_pick_checkout: 'अब प्रस्थान का दिन चुनें ({nights} तक)।',
    taken_title: 'ये तारीख़ें अभी-अभी किसी और ने ले लीं',
    taken_text: 'किसी और ने थोड़ी देर पहले इनके लिए अनुरोध किया। कैलेंडर अपडेट कर दिया गया है, कृपया दूसरी तारीख़ें चुनें।',
    check_fields: 'कृपया लाल निशान वाली जानकारी जाँच लें।',
    cant_request: 'इन तारीख़ों के लिए अनुरोध नहीं हो सकता',
    err_MIN_NIGHTS: 'कृपया कम से कम एक रात चुनें।',
    err_MAX_NIGHTS: 'एक बुकिंग में ज़्यादा से ज़्यादा {nights} हो सकती हैं।',
    err_PAST_DATE: 'आगमन की तारीख़ बीत चुकी है।',
    err_TOO_FAR: 'बुकिंग {days} दिन पहले से खुलती है।',
    too_many: 'बहुत ज़्यादा अनुरोध',
    too_many_text: 'कृपया एक मिनट रुककर फिर से कोशिश करें।',
    offline: 'लगता है आप ऑफ़लाइन हैं',
    offline_text: 'सर्वर से जुड़ नहीं सके। अपना इंटरनेट कनेक्शन जाँचें और फिर से कोशिश करें।',
    went_wrong: 'कुछ गड़बड़ हो गई',
    went_wrong_text: 'कुछ गड़बड़ हो गई। कृपया फिर से कोशिश करें।',
    how_eyebrow: 'यह कैसे काम करता है',
    how_title: 'तीन आसान क़दम',
    step: 'क़दम {n}: ',
    s1_title: 'अपनी रातें चुनें',
    s1_text: 'अगले {days} दिनों में से आगमन का कोई दिन चुनें और {nights} तक रुकें।',
    s1_text_plain: 'बुकिंग के लिए खुले दिनों में से आगमन का दिन चुनें, और कितनी रातें रुकना है।',
    s2_title: 'अपना अनुरोध भेजें',
    s2_text: 'बताएँ कि कौन-कौन आ रहा है। जब तक मालिक आपका अनुरोध देखते हैं, आपकी तारीख़ें रोककर रखी जाती हैं।',
    s3_title: 'ईमेल से जवाब पाएँ',
    s3_text: 'मालिक मंज़ूर करें या मना करें, आपको दोनों हालात में ईमेल मिलेगा।',
    explore_eyebrow: 'आने से पहले',
    explore_title: 'जगह को पहले से जानिए',
    nearby_title: 'आसपास की जगहें',
    nearby_text: 'अहमदाबाद के आसपास हेरिटेज वॉक, बावड़ियाँ, झीलें और खाने-पीने की गलियाँ',
    nearby_cta: 'देखें आसपास क्या है',
  },
  gu: {
    doc_title: 'એડવાન્સ બુકિંગ',
    ...COMMON.gu,
    hero_eyebrow: 'એક ખાનગી પારિવારિક ફાર્મહાઉસ',
    hero_lead: 'અમદાવાદ પાસે એક શાંત જગ્યા, પરિવાર અને મિત્રો માટે. તમારી તારીખો પસંદ કરો અને રોકાણની વિનંતી મોકલો.',
    hero_cta: 'ઉપલબ્ધતા જુઓ',
    hero_badge: 'અમદાવાદ પાસે, ગુજરાત',
    illustrative: 'પ્રતીકાત્મક તસવીર',
    seal_top: 'PRIVATE STAYS',
    seal_bottom: 'GUJARAT',
    shortcuts: 'તમારી મુલાકાત માટે શૉર્ટકટ',
    sc_free: 'આગમનનો આગામી ખાલી દિવસ',
    sc_free_today: 'આજે જ પહોંચો',
    sc_free_none: 'બુકિંગના સમયગાળામાં કોઈ તારીખ ખાલી નથી',
    sc_tour: 'ફાર્મહાઉસ જુઓ',
    sc_tour_detail: 'ઘરની અંદર ફરો',
    sc_nearby: 'અમદાવાદની આસપાસ',
    sc_nearby_detail: '{n} જગ્યાઓ જુઓ',
    stat_window: 'દિવસ અગાઉ સુધી બુકિંગ',
    arrive_at: 'અપેક્ષિત આગમન આશરે',
    leave_by: 'અપેક્ષિત પ્રસ્થાન, આ સમય સુધીમાં:',
    stat_nights: 'રાત, એક વારમાં વધુમાં વધુ',
    stat_rooms: 'ઘરના ટૂરમાં પડાવ',
    stat_places: 'આસપાસ ફરવાની જગ્યાઓ',
    stats_label: 'ફાર્મહાઉસ એક નજરે',
    sc_nearby_plain: 'આસપાસની જગ્યાઓ જુઓ',
    plan_eyebrow: 'તમારી મુલાકાતનું આયોજન',
    plan_title: 'તમારું રોકાણ બુક કરો',
    plan_sub: 'તમારી તારીખો પસંદ કરો અને માલિકને વિનંતી મોકલો.',
    plan_rules: '{nights} સુધી · {days} દિવસ અગાઉ સુધી બુકિંગ',
    cal_title: 'ઉપલબ્ધતા કૅલેન્ડર',
    cal_sub: 'તમારી અપેક્ષિત આગમન અને પ્રસ્થાનની તારીખો પસંદ કરો.',
    form_title: 'રોકાણની વિનંતી',
    form_sub: 'માલિક સાથે તમારી વિગતો શેર કરો.',
    eyebrow: 'અમદાવાદ પાસે ફાર્મહાઉસ',
    h1_before: '',
    h1_after: ' નું એડવાન્સ બુકિંગ',
    lead: 'અમારા પારિવારિક ફાર્મહાઉસમાં તમારી રાતો પસંદ કરો, કોણ કોણ આવે છે તે જણાવો, અને માલિક ઈમેલથી જવાબ આપશે.',
    rules_label: 'બુકિંગના નિયમો',
    fact_nights: 'એક વખતમાં {nights} સુધી',
    fact_ahead: '{days} દિવસ આગળ સુધીનું બુકિંગ',
    fact_email: 'માલિક ઈમેલથી પાકું કરે છે',
    cta_dates: 'તારીખો જુઓ',
    book_title: 'તમારી રાતો પસંદ કરો',
    book_sub: 'પહેલાં આગમનનો દિવસ પસંદ કરો, પછી પ્રસ્થાનનો. એક વખતમાં {nights} સુધી રોકાઈ શકાય.',
    book_sub_plain: 'પહેલાં આગમનનો દિવસ પસંદ કરો, પછી પ્રસ્થાનનો.',
    load_error: 'કૅલેન્ડર લોડ ન થઈ શક્યું',
    reload: 'ફરી પ્રયાસ કરો',
    your_stay: 'તમારું રોકાણ',
    hint_preselect_bad: '{range} અગાઉથી પસંદ ન થઈ શક્યું: {problem} કૃપા કરીને બીજી તારીખો પસંદ કરો.',
    hint_preselect_bad_in: 'આગમનનો એ દિવસ અગાઉથી પસંદ ન થઈ શક્યો: {problem}',
    hint_preselected: '{range} પસંદ થઈ ગયું છે. વિનંતી મોકલવા માટે તમારી વિગતો ભરો.',
    hint_checkin_selected: 'આગમનનો દિવસ પસંદ થઈ ગયો. હવે પ્રસ્થાનનો દિવસ પસંદ કરો ({nights} સુધી).',
    hint_pick_checkout: 'હવે પ્રસ્થાનનો દિવસ પસંદ કરો ({nights} સુધી).',
    taken_title: 'આ તારીખો હમણાં જ બીજા કોઈએ લઈ લીધી',
    taken_text: 'બીજા કોઈએ થોડી વાર પહેલાં આ માટે વિનંતી કરી. કૅલેન્ડર અપડેટ કરી દીધું છે, કૃપા કરીને બીજી તારીખો પસંદ કરો.',
    check_fields: 'કૃપા કરીને લાલ નિશાનવાળી વિગતો તપાસી લો.',
    cant_request: 'આ તારીખો માટે વિનંતી થઈ શકતી નથી',
    err_MIN_NIGHTS: 'કૃપા કરીને ઓછામાં ઓછી એક રાત પસંદ કરો.',
    err_MAX_NIGHTS: 'એક બુકિંગમાં વધુમાં વધુ {nights} હોઈ શકે.',
    err_PAST_DATE: 'આગમનની તારીખ વીતી ગઈ છે.',
    err_TOO_FAR: 'બુકિંગ {days} દિવસ અગાઉથી ખુલે છે.',
    too_many: 'ઘણી બધી વિનંતીઓ',
    too_many_text: 'કૃપા કરીને એક મિનિટ રાહ જોઈને ફરી પ્રયાસ કરો.',
    offline: 'લાગે છે કે તમે ઑફલાઇન છો',
    offline_text: 'સર્વર સાથે જોડાઈ શક્યા નહીં. તમારું ઇન્ટરનેટ કનેક્શન તપાસો અને ફરી પ્રયાસ કરો.',
    went_wrong: 'કંઈક ખોટું થયું',
    went_wrong_text: 'કંઈક ખોટું થયું. કૃપા કરીને ફરી પ્રયાસ કરો.',
    how_eyebrow: 'આ કેવી રીતે કામ કરે છે',
    how_title: 'ત્રણ સરળ પગલાં',
    step: 'પગલું {n}: ',
    s1_title: 'તમારી રાતો પસંદ કરો',
    s1_text: 'આગામી {days} દિવસમાંથી આગમનનો કોઈ દિવસ પસંદ કરો અને {nights} સુધી રોકાઓ.',
    s1_text_plain: 'બુકિંગ માટે ખુલ્લા દિવસોમાંથી આગમનનો દિવસ પસંદ કરો, અને કેટલી રાત રોકાવું છે તે.',
    s2_title: 'તમારી વિનંતી મોકલો',
    s2_text: 'કોણ કોણ આવે છે તે જણાવો. માલિક તમારી વિનંતી જુએ ત્યાં સુધી તમારી તારીખો રોકી રાખવામાં આવે છે.',
    s3_title: 'ઈમેલથી જવાબ મેળવો',
    s3_text: 'માલિક મંજૂર કરે કે ના પાડે, બંને સંજોગોમાં તમને ઈમેલ મળશે.',
    explore_eyebrow: 'આવતા પહેલાં',
    explore_title: 'જગ્યાનો અંદાજ મેળવો',
    nearby_title: 'આસપાસની જગ્યાઓ',
    nearby_text: 'અમદાવાદની આસપાસ હેરિટેજ વૉક, વાવ, તળાવો અને ખાણીપીણીની ગલીઓ',
    nearby_cta: 'આસપાસ શું છે તે જુઓ',
  },
}

/** Server rule codes we have our own wording for (backend/app/rules.py, routers/public.py). */
const RULE_CODES = ['MIN_NIGHTS', 'MAX_NIGHTS', 'PAST_DATE', 'TOO_FAR']

const FORM_FIELDS = ['name', 'email', 'phone', 'comments']

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function Home() {
  const navigate = useNavigate()
  const location = useLocation()
  const t = useT(STRINGS)
  useDocumentTitle(`74, Vrindavan · ${t('doc_title')}`)
  const { lang } = useLang()
  const { rangeLabel, problemText } = useRuleText()
  const [config, setConfig] = useState(null)
  const [statusMap, setStatusMap] = useState({})
  const [availReady, setAvailReady] = useState(false)
  const [loadingAvail, setLoadingAvail] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [range, setRange] = useState({ start: null, end: null })
  const [hint, setHint] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const lastForm = useRef(null)
  const bookRef = useRef(null)

  const today = useMemo(() => (config ? fromIso(config.today) : null), [config])
  const lastCheckIn = useMemo(() => (today ? addDays(today, config.advance_days) : null), [today, config])
  const rules = useMemo(
    () => (config ? { today, advanceDays: config.advance_days, maxNights: config.max_nights, statusMap } : null),
    [config, today, statusMap],
  )

  const loadAvailability = useCallback(async (cfg) => {
    setLoadingAvail(true)
    try {
      const t = fromIso(cfg.today)
      const res = await api.availability(iso(t), iso(addDays(t, cfg.advance_days + cfg.max_nights + 1)))
      setStatusMap(Object.fromEntries(res.nights.map((n) => [n.date, n.status])))
      setAvailReady(true)
      setLoadError(null)
    } finally {
      setLoadingAvail(false)
    }
  }, [])

  const loadAll = useCallback(() => {
    setLoadError(null)
    setLoadingAvail(true)
    api
      .config()
      .then((cfg) => {
        setConfig(cfg)
        return loadAvailability(cfg)
      })
      .catch((e) => {
        setLoadError({ message: e.message, offline: e.status === 0, generic: !e.data?.detail })
        setLoadingAvail(false)
      })
  }, [loadAvailability])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  // Hints under the calendar fade on their own.
  useEffect(() => {
    if (!hint) return undefined
    const t = setTimeout(() => setHint(null), hint.sticky ? 9000 : 4200)
    return () => clearTimeout(t)
  }, [hint])

  // Preselect ?in=&out= once availability is known, then drop the params (keeping the hash).
  useEffect(() => {
    if (!availReady || !rules) return
    const params = new URLSearchParams(location.search)
    if (!params.has('in') && !params.has('out')) return
    const start = parseIsoDate(params.get('in'))
    const end = parseIsoDate(params.get('out'))

    let picked = null
    if (start && end) {
      const problem = stayProblem({ start, end, ...rules })
      if (problem) {
        setHint({ tone: 'info', sticky: true, key: 'hint_preselect_bad', start, end, problem })
      } else picked = { start, end }
    } else if (start && !params.get('out')) {
      const problem = checkInProblem({ start, ...rules })
      if (problem) setHint({ tone: 'info', sticky: true, key: 'hint_preselect_bad_in', problem })
      else picked = { start, end: null }
    }

    if (picked) {
      setRange(picked)
      setServerError(null)
      setHint(
        picked.end
          ? { tone: 'success', key: 'hint_preselected', start: picked.start, end: picked.end }
          : { tone: 'info', key: 'hint_checkin_selected', n: rules.maxNights },
      )
      // After the calendar has rendered; 80px clears the sticky header.
      setTimeout(() => {
        const el = bookRef.current
        if (!el) return
        const top = el.getBoundingClientRect().top + window.scrollY - 80
        window.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
      }, 60)
    }

    params.delete('in')
    params.delete('out')
    const search = params.toString()
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '', hash: location.hash }, { replace: true })
  }, [availReady, rules, location.search, location.pathname, location.hash, navigate])

  const changeRange = (r) => {
    setRange(r)
    setNudge(false)
    setServerError(null)
    setHint(
      r.start && !r.end
        ? { tone: 'info', key: 'hint_pick_checkout', n: config.max_nights }
        : null,
    )
  }

  // The arrival and departure boxes take you to the calendar to pick there.
  const goToCalendar = (date) => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    calendarRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    if (date) setFocusRequest({ date, n: Date.now() })
  }
  const pickStart = () => {
    setNudge(false)
    goToCalendar(range.start || today)
  }
  const pickEnd = () => {
    if (!range.start) {
      setNudge(true)
      goToCalendar(today)
      return
    }
    setNudge(false)
    // With both dates set, the next day tapped should set a new departure, so keep only the arrival.
    if (range.end) changeRange({ start: range.start, end: null })
    goToCalendar(addDays(range.start, 1))
  }

  const submit = async (form) => {
    if (!range.start || !range.end) return
    lastForm.current = form
    setServerError(null)
    setFieldErrors({})
    setSubmitting(true)
    try {
      const res = await api.createBooking({ ...form, check_in: iso(range.start), check_out: iso(range.end) })
      navigate(`/booked/${res.reference}`, { state: { booking: res, name: form.name, email: form.email } })
    } catch (e) {
      if (e.status === 409) {
        setRange({ start: null, end: null })
        setServerError({ kind: 'taken' })
        loadAvailability(config).catch(() => {})
      } else if (e.status === 422) {
        const fields = Object.fromEntries(
          Object.entries(e.data?.fields || {}).filter(([k]) => FORM_FIELDS.includes(k)),
        )
        if (Object.keys(fields).length) {
          setFieldErrors(fields)
          setServerError({ kind: 'fields' })
        } else {
          setServerError({ kind: 'rule', code: e.code, message: e.message })
          loadAvailability(config).catch(() => {})
        }
      } else if (e.status === 429) {
        setServerError({ kind: 'rate' })
      } else if (e.status === 0) {
        setServerError({ kind: 'offline', message: e.message })
      } else {
        setServerError({ kind: 'other', message: e.message, generic: !e.data?.detail })
      }
    } finally {
      setSubmitting(false)
    }
  }

  const dates = useDates()
  const [placeCount, setPlaceCount] = useState(null)
  const [focusRequest, setFocusRequest] = useState(null)
  const [nudge, setNudge] = useState(false)
  const calendarRef = useRef(null)
  useEffect(() => {
    api.attractions().then((list) => setPlaceCount(list.length)).catch(() => {})
  }, [])
  const nextFree = useMemo(() => {
    if (!today || !availReady) return undefined
    for (let d = today; d <= lastCheckIn; d = addDays(d, 1)) if (!statusMap[iso(d)]) return d
    return null
  }, [today, lastCheckIn, statusMap, availReady])

  const ready = !!(range.start && range.end)
  const weekends = useMemo(() => (rules && availReady ? freeWeekends({ ...rules, limit: 3 }) : []), [rules, availReady])

  const nightsText = config ? t('nights', { n: config.max_nights }) : ''

  // Hints and server errors are kept as data and worded here, so they follow the language.
  const hintText = (h) => {
    if (h.text) return h.text
    return t(h.key, {
      range: h.start && h.end ? rangeLabel(h.start, h.end) : '',
      problem: h.problem ? problemText(h.problem) : '',
      nights: h.n ? t('nights', { n: h.n }) : '',
    })
  }
  const en = lang === 'en'
  const errorView = (err) => {
    if (!err) return null
    switch (err.kind) {
      case 'taken':
        return { tone: 'warn', title: t('taken_title'), text: t('taken_text') }
      case 'fields':
        return { text: t('check_fields') }
      case 'rule':
        return {
          title: t('cant_request'),
          text:
            !en && RULE_CODES.includes(err.code)
              ? t(`err_${err.code}`, { nights: t('nights', { n: config.max_nights }), days: config.advance_days })
              : !en && err.code === 'DATES_TAKEN'
                ? t('taken_text')
                : err.message,
        }
      case 'rate':
        return { tone: 'warn', title: t('too_many'), text: t('too_many_text') }
      case 'offline':
        return { title: t('offline'), text: en ? err.message : t('offline_text'), actionLabel: t('retry') }
      default:
        return { title: t('went_wrong'), text: en || !err.generic ? err.message : t('went_wrong_text'), actionLabel: t('retry') }
    }
  }
  const loadErrorText = (err) =>
    en ? err.message : err.offline ? t('offline_text') : err.generic ? t('went_wrong_text') : err.message


  return (
    <Page>
      <Hero t={t} en={en} />
      <VisitLinks t={t} nextFree={nextFree} placeCount={placeCount} niceDate={dates.nice} />

      {/* ---------- Booking ---------- */}
      <div className="relative isolate overflow-x-clip">
      <div aria-hidden className="aurora" />
      <section id="book" ref={bookRef} aria-labelledby="book-title" tabIndex={-1} className="container-page scroll-mt-24 pb-6 pt-10 outline-none sm:pt-12">
        <div className="flex flex-wrap items-end justify-between gap-x-5">
          <SectionIntro
            tag={t('plan_eyebrow')}
            title={t('plan_title')}
            titleId="book-title"
            subtitle={t('plan_sub')}
            en={en}
          />
          {config && (
            <p className="mb-6 inline-flex items-center gap-2 rounded-lg border border-[#e5dbca] bg-sand-100 px-3 py-2 text-sm font-medium text-ink-muted sm:mb-8">
              <Info aria-hidden className="h-[17px] w-[17px] shrink-0" />
              {t('plan_rules', { nights: nightsText, days: config.advance_days })}
            </p>
          )}
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[1.15fr_1fr] lg:gap-6">
          <motion.section
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={1}
            ref={calendarRef}
            aria-labelledby="calendar-title"
            className="glass scroll-mt-24 rounded-2xl border border-line/80 border-t-[3px] border-t-olive-500 p-4 shadow-[0_18px_40px_-24px_rgb(66_51_27/0.35)] sm:p-6 lg:p-7"
          >
            <CardTitle icon={CalendarDays} id="calendar-title" title={t('cal_title')} sub={t('cal_sub')} />
            <div className="mt-4">
              <Legend />
            </div>
            <div className="mt-4">
              {loadError ? (
                <Alert
                  tone="error"
                  title={t('load_error')}
                  action={
                    <Button variant="secondary" size="sm" onClick={loadAll}>
                      <RefreshCw aria-hidden /> {t('reload')}
                    </Button>
                  }
                >
                  {loadErrorText(loadError)}
                </Alert>
              ) : !config || !availReady ? (
                <CalendarSkeleton />
              ) : (
                <Calendar
                  today={today}
                  lastCheckIn={lastCheckIn}
                  maxNights={config.max_nights}
                  maxMonthsAhead={differenceInCalendarMonths(addDays(lastCheckIn, config.max_nights), today)}
                  statusMap={statusMap}
                  value={range}
                  onChange={changeRange}
                  onReject={(text) => setHint({ tone: 'warn', text })}
                  loading={loadingAvail}
                  focusRequest={focusRequest}
                />
              )}

              <div aria-live="polite" className={cx('transition-[min-height]', hint ? 'mt-4' : 'mt-0')}>
                {hint && (
                  <Alert key={hintText(hint)} tone={hint.tone}>
                    {hintText(hint)}
                  </Alert>
                )}
              </div>
              {config?.arrival_time && config?.departure_time && (
                <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-[#ecdcc9] bg-[#fbf3ea]/80 px-3 py-2.5 text-sm text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock aria-hidden className="h-4 w-4 shrink-0 text-forest-700" />
                    {t('arrive_at')} <strong className="font-semibold text-ink">{config.arrival_time}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock aria-hidden className="h-4 w-4 shrink-0 text-forest-700" />
                    {t('leave_by')} <strong className="font-semibold text-ink">{config.departure_time}</strong>
                  </span>
                </p>
              )}
            </div>
          </motion.section>

          <motion.section
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={2}
            aria-labelledby="form-title"
            className="glass rounded-2xl border border-line/80 border-t-[3px] border-t-[#bb7d61] p-4 shadow-[0_18px_40px_-24px_rgb(66_51_27/0.35)] sm:p-6 lg:sticky lg:top-24 lg:p-7"
          >
            <CardTitle icon={Users} id="form-title" title={t('form_title')} sub={t('form_sub')} />
            <SelectionSummary
              className="mt-5"
              start={range.start}
              end={range.end}
              onClear={() => changeRange({ start: null, end: null })}
              onPickStart={config && availReady ? pickStart : undefined}
              onPickEnd={config && availReady ? pickEnd : undefined}
              nudge={nudge}
            />
            {!range.start && weekends.length > 0 && (
              <QuickPicks className="mt-3" weekends={weekends} onPick={changeRange} />
            )}
            <div className="my-5 border-t border-line" />
            <BookingForm
              ready={ready}
              submitting={submitting}
              serverError={errorView(serverError)}
              serverFieldErrors={fieldErrors}
              onFieldEdit={(k) =>
                setFieldErrors((f) => {
                  const { [k]: _, ...rest } = f
                  return rest
                })
              }
              onErrorAction={() => lastForm.current && submit(lastForm.current)}
              onSubmit={submit}
            />
          </motion.section>
        </div>
      </section>
      </div>

      {config && (
        <StatStrip
          t={t}
          stats={[
            { value: config.advance_days, label: t('stat_window') },
            { value: config.max_nights, label: t('stat_nights') },
            { value: TOUR_STOP_COUNT, label: t('stat_rooms') },
            ...(placeCount ? [{ value: placeCount, label: t('stat_places') }] : []),
          ]}
        />
      )}

      {/* ---------- How it works ---------- */}
      <section aria-labelledby="how-title" className="container-page mb-20 mt-14 sm:mb-24 sm:mt-20">
        <SectionIntro tag={t('how_eyebrow')} title={t('how_title')} titleId="how-title" en={en} />
        <ol className="grid gap-4 md:grid-cols-3">
          {[
            [
              CalendarDays,
              t('s1_title'),
              config ? t('s1_text', { days: config.advance_days, nights: nightsText }) : t('s1_text_plain'),
            ],
            [Send, t('s2_title'), t('s2_text')],
            [MailCheck, t('s3_title'), t('s3_text')],
          ].map(([Icon, title, text], i) => (
            <li key={i}>
              <div className="h-full rounded-2xl border border-line bg-surface p-5 shadow-sm transition-[border-color,box-shadow,translate] duration-300 hover:border-[#d5baa4] hover:shadow-md motion-safe:hover:-translate-y-0.5 sm:p-6">
                <div className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-[10px] bg-forest-100 text-forest-700">
                    <Icon aria-hidden className="h-5 w-5" />
                  </span>
                  <span aria-hidden className="font-display text-2xl font-semibold text-sand-300">
                    0{i + 1}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold text-ink">
                  <span className="sr-only">{t('step', { n: i + 1 })}</span>
                  {title}
                </h3>
                <p className="mt-1.5 text-sm leading-6 text-ink-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

    </Page>
  )
}

/* ---------- Pieces in the style of the Figma demo ---------- */

function jumpToBooking(event) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const target = document.getElementById('book')
  if (!target) return
  event.preventDefault()
  window.history.replaceState(window.history.state, '', '#book')
  target.focus({ preventScroll: true })
  target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}

function SectionIntro({ tag, title, titleId, subtitle, en }) {
  return (
    <div className="mb-7 motion-safe:animate-rise sm:mb-8">
      <p className="eyebrow flex items-center gap-2.5">
        <span aria-hidden className="h-1.5 w-1.5 rotate-45 bg-forest-700" />
        {tag}
      </p>
      <h2 id={titleId} className={cx('display mt-2 text-[32px] sm:text-[40px]', en ? 'leading-tight' : 'leading-snug')}>
        {title}
      </h2>
      {subtitle && <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{subtitle}</p>}
    </div>
  )
}

function CardTitle({ icon: Icon, id, title, sub }) {
  return (
    <div className="flex items-start gap-3.5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-forest-100 text-forest-700">
        <Icon aria-hidden className="h-5 w-5" />
      </span>
      <div>
        <h3 id={id} className="font-display text-2xl font-semibold leading-tight text-ink">
          {title}
        </h3>
        <p className="mt-1 text-sm text-ink-muted">{sub}</p>
      </div>
    </div>
  )
}

function FarmhouseSeal({ t }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 140 140"
      className="pointer-events-none absolute bottom-24 right-12 hidden h-32 w-32 text-[#ffe7cb] drop-shadow-[0_2px_5px_#1d1b12] motion-safe:animate-seal lg:block xl:right-[max(4rem,calc((100vw-1184px)/2))]"
    >
      <defs>
        <path id="seal-top" d="M 20,70 A 50,50 0 0 1 120,70" />
        <path id="seal-bottom" d="M 20,70 A 50,50 0 0 0 120,70" />
      </defs>
      <circle cx="70" cy="70" r="67" fill="#282a1c" fillOpacity=".55" stroke="currentColor" strokeWidth=".9" />
      <circle cx="70" cy="70" r="38" fill="none" stroke="currentColor" strokeWidth=".75" strokeDasharray="1 3" />
      <g fill="currentColor" fontSize="12" fontWeight="700" letterSpacing="2.4" fontFamily="DM Sans, sans-serif">
        <text>
          <textPath href="#seal-top" startOffset="50%" textAnchor="middle">
            {t('seal_top')}
          </textPath>
        </text>
        <text>
          <textPath href="#seal-bottom" startOffset="50%" textAnchor="middle">
            {t('seal_bottom')}
          </textPath>
        </text>
      </g>
      <path d="M15 70h10m-5-5v10m95-5h10m-5-5v10" stroke="currentColor" fill="none" />
      <text x="70" y="84" textAnchor="middle" fill="currentColor" fontFamily="Playfair Display, Georgia, serif" fontSize="38">
        74
      </text>
    </svg>
  )
}

function Hero({ t, en }) {
  const [failed, setFailed] = useState(false)
  return (
    <section className="relative isolate flex min-h-[405px] items-center overflow-hidden bg-[#34382c] text-white sm:min-h-[435px] lg:min-h-[470px]">
      {!failed && (
        <picture>
          <source srcSet="/hero-farmhouse.webp" type="image/webp" />
          <img
            src="/hero-farmhouse.jpg"
            alt=""
            fetchPriority="high"
            onError={() => setFailed(true)}
            className="absolute inset-0 -z-30 h-full w-full origin-[72%_55%] object-cover object-[center_57%] motion-safe:animate-hero-image"
          />
        </picture>
      )}
      <div className="absolute inset-0 -z-20 bg-linear-to-r from-[#171a11]/95 via-[#1d2115]/67 to-[#202417]/5" />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-[#171a12]/60 via-transparent to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-4 bottom-4 top-4 hidden border border-[#ffe2be]/30 sm:block" />

      <div className="container-page pb-20 pt-12 sm:pb-20 sm:pt-11">
        <p className="mb-5 flex items-center gap-3 text-sm font-bold uppercase tracking-[.19em] text-[#f6d6b7] motion-safe:animate-rise">
          <span aria-hidden className="h-px w-9 bg-[#e4ad86]" />
          {t('hero_eyebrow')}
        </p>
        <h1
          className={cx(
            'font-display font-semibold tracking-[-.045em] motion-safe:animate-rise motion-safe:[animation-delay:65ms]',
            en ? 'text-[clamp(2.55rem,5.35vw,4.85rem)] leading-[1.04]' : 'text-[clamp(2.2rem,4.6vw,4.1rem)] leading-[1.3] tracking-normal',
          )}
        >
          {en ? (
            <>
              Advance Booking for
              <br />
              <em className="font-medium text-[#f5c4a0]">74, Vrindavan</em>
            </>
          ) : (
            <>
              <em className="font-medium text-[#f5c4a0]">74, Vrindavan</em>
              {t('h1_after')}
            </>
          )}
        </h1>
        <p className="mt-5 max-w-[380px] text-base leading-[1.65] text-[#fff6e9] motion-safe:animate-rise motion-safe:[animation-delay:125ms]">
          {t('hero_lead')}
        </p>
        <div className="mt-7 motion-safe:animate-rise motion-safe:[animation-delay:180ms]">
          <a
            href="#book"
            onClick={jumpToBooking}
            className="btn-glow group inline-flex min-h-12 items-center gap-3 rounded-lg border border-[#e8ad89]/65 bg-[#a64d34] px-[18px] py-3 text-sm font-bold text-white shadow-[0_7px_22px_#171a1277] transition-colors hover:bg-forest-700"
          >
            <CalendarDays aria-hidden className="h-[18px] w-[18px]" />
            {t('hero_cta')}
            <ChevronDown aria-hidden className="h-[15px] w-[15px] motion-safe:transition-transform motion-safe:group-hover:translate-y-0.5" />
          </a>
        </div>
      </div>

      <FarmhouseSeal t={t} />
      <p className="absolute bottom-4 right-5 flex flex-wrap items-center gap-2 rounded-full border border-white/35 bg-[#25261c]/90 px-3 py-1.5 text-xs font-medium text-[#fff3e2] sm:bottom-10 sm:right-9 lg:right-12">
        <MapPin aria-hidden className="h-3.5 w-3.5" /> {t('hero_badge')} <span aria-hidden>·</span> {t('illustrative')}
      </p>
    </section>
  )
}

function VisitLinks({ t, nextFree, placeCount, niceDate }) {
  const today = nextFree && iso(nextFree) === iso(new Date())
  const freeDetail =
    nextFree === undefined ? '…' : nextFree === null ? t('sc_free_none') : today ? t('sc_free_today') : niceDate(nextFree)
  const items = [
    { href: '#book', icon: CalendarDays, label: t('sc_free'), detail: freeDetail, color: 'bg-olive-100 text-olive-800' },
    { to: '/house', icon: DoorOpen, label: t('sc_tour'), detail: t('sc_tour_detail'), color: 'bg-forest-100 text-forest-700' },
    {
      to: '/nearby',
      icon: MapPin,
      label: t('sc_nearby'),
      detail: placeCount ? t('sc_nearby_detail', { n: placeCount }) : t('sc_nearby_plain'),
      color: 'bg-marigold-100 text-[#6d5227]',
    },
  ]
  const cls =
    'group flex min-w-0 items-center gap-3 px-4 py-3 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-[#f7efe6] sm:first:rounded-bl-2xl sm:first:rounded-tr-none sm:last:rounded-bl-none sm:last:rounded-tr-2xl lg:px-5'
  return (
    <div className="container-page relative z-10 mt-4 sm:-mt-6">
      <nav
        aria-label={t('shortcuts')}
        className="glass grid divide-y divide-line rounded-2xl border border-line/80 shadow-[0_12px_35px_#42331b18] motion-safe:animate-rise sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        {items.map(({ href, to, icon: Icon, label, detail, color }) => {
          const body = (
            <>
              <span className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-xl motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5', color)}>
                <Icon aria-hidden className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block text-sm text-ink">{label}</strong>
                <span className="mt-0.5 block text-sm text-ink-muted">{detail}</span>
              </span>
              <span className="text-forest-700 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5">
                {href ? <ChevronDown aria-hidden className="h-[17px] w-[17px]" /> : <ArrowRight aria-hidden className="h-[17px] w-[17px]" />}
              </span>
            </>
          )
          return href ? (
            <a key={label} href={href} onClick={jumpToBooking} className={cls}>
              {body}
            </a>
          ) : (
            <Link key={label} to={to} className={cls}>
              {body}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
