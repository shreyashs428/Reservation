/*
  Guest assistant ("Ask about 74, Vrindavan") chat widget.
  Shown whenever /api/config reports a chat_mode other than "off": "ai" answers with
  Claude and its calendar tools, "basic" with the offline helper when no API key is set.

  The "Ask 74, Vrindavan" button in the header (AskButton below) opens the chat
  panel (components/assistant/ChatPanel.jsx) through a window event; the
  conversation is kept in sessionStorage by useChat. Escape or the close button
  returns focus to whichever button opened it. "Use these dates" on a suggestion goes to /?in=…&out=…#book.
*/
import { AnimatePresence, motion } from 'framer-motion'
import { Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLang, useT } from '../lib/i18n'
import { PREFILL_EVENT, PREFILL_KEY } from '../lib/prefill'
import { useConfig } from '../lib/useConfig'
import { ChatPanel } from './assistant/ChatPanel'
import { CHAT_STRINGS } from './assistant/strings'
import { useChat } from './assistant/useChat'

const DESKTOP = '(min-width: 768px)'
const OPEN_EVENT = 'vrindavan:ask'

/** True when the guest chat can answer (Claude or the offline helper). */
export const chatAvailable = (config) =>
  config?.chat_mode ? config.chat_mode !== 'off' : Boolean(config?.assistant_enabled)

/** Header button in the demo's style. Hidden when the assistant is off. */
export function AskButton() {
  const { config } = useConfig()
  const t = useT(CHAT_STRINGS)
  const { lang } = useLang()
  if (!chatAvailable(config)) return null
  const name = config.property_name || '74, Vrindavan'
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={t('launcher_label', { name })}
      onClick={(e) => window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: e.currentTarget }))}
      className="chat-pulse group inline-flex h-11 items-center gap-2 rounded-lg border border-[#e4cbbd] bg-[#faf1ea] px-3 text-sm font-bold text-forest-700 transition-colors hover:bg-[#f3e2d6] sm:px-4"
    >
      <Sparkles aria-hidden className="h-[17px] w-[17px] motion-safe:transition-transform motion-safe:group-hover:rotate-12" />
      <span>
        {t('launcher')}
        {lang === 'en' && <span className="hidden xl:inline"> {name}</span>}
      </span>
    </button>
  )
}

function useIsDesktop() {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(DESKTOP).matches)
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP)
    const on = () => setMatch(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return match
}

export default function Concierge() {
  const { config } = useConfig()
  if (!chatAvailable(config)) return null
  return <ConciergeWidget config={config} />
}

function ConciergeWidget({ config }) {
  const t = useT(CHAT_STRINGS)
  const [open, setOpen] = useState(false)
  const chat = useChat()
  const isDesktop = useIsDesktop()
  const navigate = useNavigate()
  const launcherRef = useRef(null)
  const returnFocus = useRef(false)

  useEffect(() => {
    const onAsk = (e) => {
      launcherRef.current = e.detail || document.activeElement
      setOpen(true)
    }
    window.addEventListener(OPEN_EVENT, onAsk)
    return () => window.removeEventListener(OPEN_EVENT, onAsk)
  }, [])

  const close = (restore = true) => {
    returnFocus.current = restore
    setOpen(false)
  }

  // Back on the launcher after closing.
  useEffect(() => {
    if (open || !returnFocus.current) return
    returnFocus.current = false
    const t = setTimeout(() => launcherRef.current?.focus(), 30)
    return () => clearTimeout(t)
  }, [open])

  // The phone sheet covers the page: stop the page behind it from scrolling.
  useEffect(() => {
    if (!open || isDesktop) return
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
    }
  }, [open, isDesktop])

  const applyDates = ({ check_in, check_out, comments }) => {
    close(false)
    // The note for the comments box travels through sessionStorage, never the URL.
    if (comments) {
      try {
        sessionStorage.setItem(PREFILL_KEY, JSON.stringify({ comments }))
      } catch {
        /* storage blocked: the dates still go through */
      }
      setTimeout(() => window.dispatchEvent(new CustomEvent(PREFILL_EVENT)), 400)
    }
    navigate(`/?in=${check_in}&out=${check_out}#book`)
  }

  return (
    <>
      <AnimatePresence>
        {open && <ChatPanel chat={chat} config={config} isDesktop={isDesktop} onClose={() => close(true)} onUseDates={applyDates} />}
      </AnimatePresence>
    </>
  )
}
