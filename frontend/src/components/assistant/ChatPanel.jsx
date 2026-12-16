/*
  The concierge panel: header, conversation, composer.
  Desktop: a 380×560 card anchored bottom-right. Phones: a full-height sheet.
*/
import { addMonths, parseISO } from 'date-fns'
import { motion } from 'framer-motion'
import { ArrowUp, RotateCcw, Sparkles, X } from 'lucide-react'
import { forwardRef, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useDates, useLang, useT } from '../../lib/i18n'
import { Alert, Button, IconButton, cx } from '../ui'
import { Bubble, SuggestionCard, Typing } from './Messages'
import { CHAT_STRINGS, chatErrorText } from './strings'
import { MAX_CHARS } from './useChat'

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

function starters(today, t, fmt) {
  let month
  try {
    month = fmt(addMonths(today ? parseISO(today) : new Date(), 1), 'MMMM')
  } catch {
    month = fmt(new Date(2027, 0, 1), 'MMMM') // January
  }
  return [t('starter_weekends', { month }), t('starter_kids'), t('starter_approval')]
}

export const ChatPanel = forwardRef(function ChatPanel({ chat, config, isDesktop, onClose, onUseDates }, ref) {
  const { messages, sending, error, send, retry, reset } = chat
  const t = useT(CHAT_STRINGS)
  const { lang } = useLang()
  const { fmt } = useDates()
  const [draft, setDraft] = useState('')
  const titleId = useId()
  const noteId = useId()
  const inputId = useId()
  const seenIds = useRef(new Set(messages.map((m) => m.id)))
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const panelRef = useRef(null)

  const setPanel = (el) => {
    panelRef.current = el
    if (typeof ref === 'function') ref(el)
    else if (ref) ref.current = el
  }

  // Focus the composer on desktop; on phones focus the sheet so the keyboard doesn't jump up.
  useEffect(() => {
    const t = setTimeout(() => (isDesktop ? inputRef.current : panelRef.current)?.focus(), 40)
    return () => clearTimeout(t)
  }, [isDesktop])

  // Keep the newest message in view.
  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: messages.length > 1 ? 'smooth' : 'auto' })
  }, [messages.length, sending, error])

  // Grow the textarea with its content, up to ~5 lines.
  useLayoutEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`
  }, [draft])

  const submit = (text = draft) => {
    if (send(text)) {
      setDraft('')
      inputRef.current?.focus()
    }
  }

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    // Phones: the sheet covers the page, so keep Tab inside it.
    if (e.key !== 'Tab' || isDesktop || !panelRef.current) return
    const items = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null)
    if (!items.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const newChat = () => {
    reset()
    setDraft('')
    inputRef.current?.focus()
  }

  const name = config?.property_name || '74, Vrindavan'
  const empty = messages.length === 0
  const left = MAX_CHARS - draft.length
  const canSend = draft.trim().length > 0 && !sending

  return (
    <motion.div
      ref={setPanel}
      role="dialog"
      aria-modal={isDesktop ? 'false' : 'true'}
      aria-labelledby={titleId}
      aria-describedby={noteId}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      initial={{ opacity: 0, y: 16, scale: isDesktop ? 0.98 : 1 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: isDesktop ? 0.98 : 1 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      style={{ transformOrigin: 'bottom right' }}
      className={cx(
        'fixed z-[65] flex flex-col overflow-hidden bg-surface outline-none',
        isDesktop
          ? 'bottom-6 right-6 h-[560px] max-h-[calc(100dvh-3rem)] w-[380px] rounded-2xl border border-line shadow-lg'
          : 'inset-0 h-dvh w-full',
      )}
    >
      {/* Header */}
      <div className="relative border-b border-line px-4 pb-3 pt-[calc(0.875rem+env(safe-area-inset-top))] md:pt-3.5">
        <div className={cx('flex min-h-8 items-center gap-2', empty ? 'pr-10' : 'pr-36')}>
          <Sparkles aria-hidden className="h-4 w-4 shrink-0 text-forest-600" />
          <h2 id={titleId} className="truncate text-[15px] font-semibold text-ink">
            {t('title', { name })}
          </h2>
        </div>
        <p id={noteId} className="mt-0.5 text-xs leading-4 text-ink-subtle">
          {t(config?.chat_mode === 'basic' ? 'note_basic' : 'note')}
        </p>
        <div className="absolute right-2.5 top-[calc(0.875rem+env(safe-area-inset-top))] flex items-center gap-0.5 md:top-3.5">
          {!empty && (
            <Button variant="ghost" size="sm" onClick={newChat} className="px-2.5">
              <RotateCcw aria-hidden /> {t('new_chat')}
            </Button>
          )}
          <IconButton label={t('close')} icon={X} size="sm" onClick={onClose} />
        </div>
      </div>

      {/* Conversation */}
      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        {empty && (
          <div className="flex min-h-full flex-col justify-end gap-4">
            <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-sand-100 px-3.5 py-2.5 text-[14px] leading-[1.45rem] text-ink ring-1 ring-inset ring-line/70">
              {t('greeting')}
            </div>
            <div>
              <p className="mb-2 text-xs font-medium text-ink-subtle">{t('try_asking')}</p>
              <ul className="flex flex-col items-start gap-2">
                {starters(config?.today, t, fmt).map((q) => (
                  <li key={q}>
                    <button
                      type="button"
                      onClick={() => submit(q)}
                      disabled={sending}
                      className="inline-flex min-h-10 items-center rounded-full bg-surface px-3 py-1 text-left lg:min-h-8 text-[13px] font-medium text-ink-muted ring-1 ring-inset ring-line-strong transition-colors hover:bg-sand-50 hover:text-ink disabled:opacity-60"
                    >
                      {q}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div role="log" aria-live="polite" aria-relevant="additions" aria-label={t('conversation')} className={cx('space-y-3', empty && 'sr-only')}>
          {messages.map((m) => (
            <motion.div
              key={m.id}
              // Messages already there when the panel opens don't animate; new ones slide in from their side.
              initial={seenIds.current.has(m.id) ? false : { opacity: 0, y: 10, x: m.role === 'user' ? 14 : -14 }}
              animate={{ opacity: 1, y: 0, x: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-2"
            >
              <Bubble message={m} />
              {m.role === 'assistant' && m.suggestion && (
                <SuggestionCard suggestion={m.suggestion} comments={m.comments} onUse={(s) => onUseDates({ ...s, comments: m.comments })} />
              )}
            </motion.div>
          ))}
          {sending && <Typing />}
        </div>

        {error && !sending && (
          <Alert
            tone="error"
            className="mt-3"
            action={
              error.retry ? (
                <Button variant="secondary" size="sm" onClick={retry}>
                  <RotateCcw aria-hidden /> {t('retry')}
                </Button>
              ) : undefined
            }
          >
            {chatErrorText(error, t, lang)}
            {!error.retry && t('calendar_hint')}
          </Alert>
        )}
      </div>

      {/* Composer */}
      <form
        className="border-t border-line bg-surface px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 md:pb-3"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          {t('your_question')}
        </label>
        <div className="flex items-end gap-2 rounded-xl border border-line-strong bg-surface p-1.5 pl-3 shadow-xs transition-[border-color,box-shadow] focus-within:border-forest-500 focus-within:ring-3 focus-within:ring-forest-500/15">
          <textarea
            ref={inputRef}
            id={inputId}
            rows={1}
            value={draft}
            maxLength={MAX_CHARS}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                submit()
              }
            }}
            placeholder={t('placeholder')}
            className="max-h-32 min-h-10 flex-1 resize-none lg:min-h-8 bg-transparent py-1.5 text-[15px] leading-5 text-ink outline-none placeholder:text-sand-500 focus-visible:outline-none md:text-sm"
          />
          <IconButton
            type="submit"
            label={t('send')}
            icon={ArrowUp}
            variant="primary"
            size="sm"
            disabled={!canSend}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-3 px-1 text-[11px] leading-4 text-ink-subtle">
          <span className="hidden md:inline">{t('keys_hint')}</span>
          <span className="md:hidden">{t('slow_hint')}</span>
          {left <= 200 && (
            <span className={cx('tabular-nums', left <= 50 && 'text-clay-700')} aria-live="polite">
              {t('left', { n: left })}
            </span>
          )}
        </div>
      </form>
    </motion.div>
  )
})
