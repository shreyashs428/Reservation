/*
  Message pieces for the concierge: chat bubbles, the typing indicator and the
  "Use these dates" suggestion card.
*/
import { isValid, parseISO } from 'date-fns'
import { ArrowRight, CalendarCheck, CircleAlert } from 'lucide-react'
import { COMMON, useDates, useT } from '../../lib/i18n'
import { Button, cx } from '../ui'
import { CHAT_STRINGS } from './strings'

/** Plain-text reply → paragraphs, with "- " lines grouped into a list. */
function ReplyText({ text }) {
  const blocks = []
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    const item = /^\s*[-•*]\s+(.*)$/.exec(line)
    const last = blocks[blocks.length - 1]
    if (item) {
      if (last?.type === 'list') last.items.push(item[1])
      else blocks.push({ type: 'list', items: [item[1]] })
    } else if (line.trim()) {
      if (last?.type === 'p' && !last.gap) last.lines.push(line)
      else blocks.push({ type: 'p', lines: [line] })
    } else if (last) {
      last.gap = true
    }
  }
  return (
    <div className="space-y-2">
      {blocks.map((b, i) =>
        b.type === 'list' ? (
          <ul key={i} className="space-y-1">
            {b.items.map((it, j) => (
              <li key={j} className="flex gap-2">
                <span aria-hidden className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-sand-500" />
                <span className="min-w-0">{it}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p key={i} className="whitespace-pre-line">
            {b.lines.join('\n')}
          </p>
        ),
      )}
    </div>
  )
}

export function Bubble({ message }) {
  const t = useT(CHAT_STRINGS)
  const mine = message.role === 'user'
  return (
    <div className={cx('flex', mine ? 'justify-end' : 'justify-start')}>
      <div className={cx('max-w-[85%]', mine && 'flex flex-col items-end')}>
        <span className="sr-only">{mine ? t('you_said') : t('assistant_said')}</span>
        <div
          className={cx(
            'break-words rounded-2xl px-3.5 py-2.5 text-[14px] leading-[1.45rem]',
            mine
              ? 'whitespace-pre-wrap rounded-br-md bg-forest-700 text-white'
              : 'rounded-bl-md bg-sand-100 text-ink ring-1 ring-inset ring-line/70',
            message.failed && 'opacity-70',
          )}
        >
          {mine ? message.content : <ReplyText text={message.content} />}
        </div>
        {message.failed && (
          <p className="mt-1 flex items-center gap-1 text-xs text-clay-700">
            <CircleAlert aria-hidden className="h-3 w-3" />
            {t('not_sent')}
          </p>
        )}
      </div>
    </div>
  )
}

export function Typing() {
  const t = useT(CHAT_STRINGS)
  return (
    <div className="flex justify-start">
      <div className="flex h-10 items-center gap-1 rounded-2xl rounded-bl-md bg-sand-100 px-4 ring-1 ring-inset ring-line/70">
        <span className="sr-only">{t('typing')}</span>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            aria-hidden
            className="h-1.5 w-1.5 animate-bounce rounded-full bg-sand-500"
            style={{ animationDelay: `${i * 140}ms`, animationDuration: '1s' }}
          />
        ))}
      </div>
    </div>
  )
}

export function SuggestionCard({ suggestion, onUse }) {
  const t = useT(CHAT_STRINGS)
  const tc = useT(COMMON)
  const { fmt } = useDates()
  const short = (d) => fmt(d, 'EEE d MMM')
  const start = parseISO(suggestion.check_in)
  const end = parseISO(suggestion.check_out)
  if (!isValid(start) || !isValid(end)) return null
  const n = suggestion.nights
  return (
    <div className="ml-0 mr-6 rounded-xl border border-forest-200 bg-forest-50/60 p-3">
      <div className="flex items-start gap-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface text-forest-700 ring-1 ring-inset ring-forest-200">
          <CalendarCheck aria-hidden className="h-3.5 w-3.5" />
        </span>
        <p className="min-w-0 pt-1 text-[13px] leading-5 text-forest-950">
          <span className="font-medium">{t('free')}</span> {short(start)} <span aria-hidden>→</span>
          <span className="sr-only">{t('to')}</span> {short(end)}
          <span className="text-forest-800"> · {tc('nights', { n })}</span>
        </p>
      </div>
      <Button size="sm" block className="mt-2.5" onClick={() => onUse(suggestion)}>
        {t('use_dates')} <ArrowRight aria-hidden />
      </Button>
    </div>
  )
}
