import { ChevronDown, Languages } from 'lucide-react'
import { LANGS, useLang } from '../lib/i18n'
import { cx } from './ui'

/** Compact language picker for the guest header. A native select: keyboard and screen-reader friendly everywhere. */
export default function LanguageSwitcher({ className }) {
  const { chosen, setLang } = useLang()
  const current = LANGS.find((l) => l.code === chosen) || LANGS[0]
  return (
    <label
      className={cx(
        'relative inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-ink-muted transition-colors focus-within:ring-2 focus-within:ring-forest-500/40 hover:bg-sand-100 hover:text-ink',
        className,
      )}
    >
      <Languages aria-hidden className="h-4 w-4 shrink-0" />
      <span aria-hidden className="hidden min-[400px]:inline sm:hidden">{current.short}</span>
      <span aria-hidden className="hidden sm:inline">{current.label}</span>
      <ChevronDown aria-hidden className="hidden h-3.5 w-3.5 shrink-0 opacity-70 min-[400px]:block" />
      <select
        value={chosen}
        onChange={(e) => setLang(e.target.value)}
        aria-label="Language / भाषा / ભાષા"
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {LANGS.map((l) => (
          <option key={l.code} value={l.code} lang={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  )
}
