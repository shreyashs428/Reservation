import { useT } from '../lib/i18n'
import { cx } from './ui'

const STRINGS = {
  en: { label: 'Share on WhatsApp', opens: ' (opens WhatsApp)' },
  hi: { label: 'WhatsApp पर शेयर करें', opens: ' (WhatsApp खुलेगा)' },
  gu: { label: 'WhatsApp પર શેર કરો', opens: ' (WhatsApp ખૂલશે)' },
}

/** WhatsApp's mark, drawn inline so no image request is needed. */
function WhatsAppIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.84 9.84 0 0 0 12.04 2Zm0 18.15h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.23 8.23 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24a8.19 8.19 0 0 1 8.24 8.25c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.17.24-.64.8-.78.97-.14.16-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28Z" />
    </svg>
  )
}

export function whatsappUrl(text) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}

/**
 * Opens WhatsApp (app or web) with a ready-to-send message.
 * `text` should already include the link it shares.
 */
export default function ShareWhatsApp({ text, label, variant = 'button', className }) {
  const t = useT(STRINGS)
  const cls =
    variant === 'link'
      ? 'inline-flex min-h-11 items-center gap-1.5 hover:text-ink lg:min-h-0'
      : 'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-surface px-4 text-sm font-medium text-ink shadow-xs ring-1 ring-inset ring-line-strong transition-colors hover:bg-sand-50 hover:ring-sand-400'
  return (
    <a href={whatsappUrl(text)} target="_blank" rel="noopener noreferrer" className={cx(cls, className)}>
      <WhatsAppIcon className={cx('h-4 w-4', variant === 'button' && 'text-forest-600')} />
      {label ?? t('label')}
      <span className="sr-only">{t('opens')}</span>
    </a>
  )
}
