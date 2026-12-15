/**
 * Tiny i18n for the guest pages: English, Hindi, Gujarati.
 *
 * Each component keeps its own strings next to it:
 *   const STRINGS = { en: { title: 'Hello {name}' }, hi: { title: '…' }, gu: { title: '…' } }
 *   const t = useT(STRINGS);  t('title', { name })
 * A value can also be a function of the vars, for plurals: nights: ({ n }) => (n === 1 ? '1 night' : `${n} nights`).
 * Missing keys fall back to English. Owner pages (/admin, /review) are always English.
 */
import { format } from 'date-fns'
import { enIN, gu, hi } from 'date-fns/locale'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'

export const LANGS = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'hi', label: 'हिन्दी', short: 'हि' },
  { code: 'gu', label: 'ગુજરાતી', short: 'ગુ' },
]
const CODES = LANGS.map((l) => l.code)
const DATE_LOCALES = { en: enIN, hi, gu }
const STORAGE_KEY = 'vrindavan-lang'

function initialLang() {
  try {
    const q = new URLSearchParams(window.location.search).get('lang')
    if (CODES.includes(q)) return q
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (CODES.includes(saved)) return saved
  } catch {
    /* storage blocked: fall through */
  }
  return 'en'
}

const LangContext = createContext({ lang: 'en', chosen: 'en', setLang: () => {}, owner: false })

export function I18nProvider({ children }) {
  const [chosen, setChosen] = useState(initialLang)
  const { pathname } = useLocation()
  const owner = pathname.startsWith('/admin') || pathname.startsWith('/review')
  const lang = owner ? 'en' : chosen

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en-IN' : lang
  }, [lang])

  const setLang = useCallback((code) => {
    if (!CODES.includes(code)) return
    setChosen(code)
    try {
      window.localStorage.setItem(STORAGE_KEY, code)
    } catch {
      /* ignore */
    }
  }, [])

  const value = useMemo(() => ({ lang, chosen, setLang, owner }), [lang, chosen, setLang, owner])
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}

export const useLang = () => useContext(LangContext)

function fill(str, vars) {
  if (!vars) return str
  return str.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m))
}

/** Returns t(key, vars) for a component's own dictionary. */
export function useT(dict) {
  const { lang } = useLang()
  return useCallback(
    (key, vars) => {
      const v = dict[lang]?.[key] ?? dict.en?.[key]
      if (v == null) return key
      return typeof v === 'function' ? v(vars || {}) : fill(v, vars)
    },
    [dict, lang],
  )
}

const toDate = (d) => (typeof d === 'string' ? new Date(`${d}T00:00:00`) : d)

/** Locale-aware versions of lib/dates.js `nice` / `niceLong`, plus `fmt(date, pattern)`. Digits stay 0-9. */
export function useDates() {
  const { lang } = useLang()
  return useMemo(() => {
    const locale = DATE_LOCALES[lang]
    const fmt = (d, pattern) => format(toDate(d), pattern, { locale })
    return {
      locale,
      fmt,
      nice: (d) => fmt(d, 'EEE, d MMM'),
      niceLong: (d) => fmt(d, 'EEEE, d MMMM yyyy'),
    }
  }, [lang])
}

/** Shared words several pages need. */
export const COMMON = {
  en: {
    nights: ({ n }) => (n === 1 ? '1 night' : `${n} nights`),
    loading: 'Loading',
    close: 'Close',
    retry: 'Try again',
    status_PENDING: 'Awaiting approval',
    status_APPROVED: 'Confirmed',
    status_REJECTED: 'Not confirmed',
    status_CANCELLED: 'Cancelled',
  },
  hi: {
    nights: ({ n }) => `${n} रात`,
    loading: 'लोड हो रहा है',
    close: 'बंद करें',
    retry: 'फिर से कोशिश करें',
    status_PENDING: 'मंज़ूरी का इंतज़ार',
    status_APPROVED: 'पक्की',
    status_REJECTED: 'पक्की नहीं हुई',
    status_CANCELLED: 'रद्द',
  },
  gu: {
    nights: ({ n }) => `${n} રાત`,
    loading: 'લોડ થઈ રહ્યું છે',
    close: 'બંધ કરો',
    retry: 'ફરી પ્રયાસ કરો',
    status_PENDING: 'મંજૂરીની રાહ',
    status_APPROVED: 'પાકું',
    status_REJECTED: 'પાકું થયું નથી',
    status_CANCELLED: 'રદ',
  },
}
