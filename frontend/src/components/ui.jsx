/*
  Shared UI kit. Every page builds from these pieces so spacing, radius,
  colour and focus behaviour stay consistent. See src/index.css for tokens.
*/
import { AnimatePresence, motion } from 'framer-motion'
import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert, X } from 'lucide-react'
import { forwardRef, useCallback, useEffect, useId, useRef } from 'react'
import { COMMON, useT } from '../lib/i18n'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'

export const cx = (...c) => c.filter(Boolean).join(' ')

/* ---------- Buttons ---------- */
const BUTTON_VARIANTS = {
  primary:
    'bg-forest-700 text-white shadow-[0_6px_18px_-8px_rgb(152_69_46/0.7)] hover:bg-forest-800 enabled:hover:shadow-[0_10px_26px_-8px_rgb(152_69_46/0.75)] active:bg-forest-900 disabled:bg-[#e9dfd5] disabled:text-[#60564b] disabled:shadow-none',
  secondary:
    'bg-surface text-ink shadow-xs ring-1 ring-inset ring-line hover:bg-[#f2eadf] hover:ring-[#d7bcac] active:bg-sand-100 disabled:text-sand-500 disabled:ring-line',
  accent:
    'bg-olive-800 text-white shadow-xs hover:bg-olive-900 active:bg-olive-900 disabled:bg-sand-200 disabled:text-sand-500',
  ghost: 'text-ink-muted hover:bg-sand-100 hover:text-ink active:bg-sand-200 disabled:text-sand-400',
  danger: 'bg-clay-600 text-white shadow-xs hover:bg-clay-700 active:bg-clay-800 disabled:bg-sand-200 disabled:text-sand-500',
  'danger-outline':
    'bg-surface text-clay-700 shadow-xs ring-1 ring-inset ring-clay-200 hover:bg-clay-50 hover:ring-clay-300 disabled:text-sand-500 disabled:ring-line',
}
BUTTON_VARIANTS.sky = BUTTON_VARIANTS.secondary // legacy alias

const BUTTON_SIZES = {
  sm: 'h-9 gap-1.5 px-3 text-[13px]',
  md: 'h-11 gap-2 px-4 text-sm',
  lg: 'h-12 gap-2.5 px-5 text-[15px]',
}

export function buttonClasses({ variant = 'primary', size = 'md', block = false, className } = {}) {
  return cx(
    'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-lg font-bold transition-[background-color,box-shadow,transform,color] duration-200 motion-safe:enabled:active:scale-[.98] motion-safe:[&:is(a)]:active:scale-[.98] disabled:cursor-not-allowed [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0',
    BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary,
    BUTTON_SIZES[size] || BUTTON_SIZES.md,
    block && 'w-full',
    className,
  )
}

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', block = false, loading = false, className, children, disabled, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses({ variant, size, block, className })}
      {...props}
    >
      {loading && <LoaderCircle aria-hidden className="animate-spin" />}
      {children}
    </button>
  )
})

/** A link that looks like a button. Pass `to` for in-app routes or `href` for external links. */
export function ButtonLink({ to, href, variant = 'secondary', size = 'md', block = false, className, children, ...props }) {
  const cls = buttonClasses({ variant, size, block, className })
  if (to) {
    return (
      <Link to={to} className={cls} {...props}>
        {children}
      </Link>
    )
  }
  return (
    <a href={href} className={cls} {...props}>
      {children}
    </a>
  )
}

/** Square icon-only button. `label` is required: it becomes the accessible name. */
export const IconButton = forwardRef(function IconButton(
  { label, icon: Icon, variant = 'ghost', size = 'md', className, ...props },
  ref,
) {
  // Small icon buttons stay 40px on phones and tablets so they're easy to tap; 32px from desktop width.
  const sizes = { sm: 'h-10 w-10 lg:h-8 lg:w-8', md: 'h-10 w-10', lg: 'h-12 w-12' }
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cx(buttonClasses({ variant, size }), '!px-0', sizes[size], className)}
      {...props}
    >
      <Icon aria-hidden />
    </button>
  )
})

/* ---------- Form controls ---------- */
const CONTROL =
  'block w-full rounded-lg border bg-white text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[#6e675b] focus-visible:outline-none focus:border-forest-700 focus:ring-3 focus:ring-forest-700/10 disabled:cursor-not-allowed disabled:bg-sand-50 disabled:text-ink-subtle'

function FieldMessage({ id, error, hint }) {
  if (error) {
    return (
      <p id={id} role="alert" className="mt-1.5 flex items-start gap-1.5 text-[13px] leading-5 text-clay-700">
        <CircleAlert aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {error}
      </p>
    )
  }
  if (hint) {
    return (
      <p id={id} className="mt-1.5 text-[13px] leading-5 text-ink-subtle">
        {hint}
      </p>
    )
  }
  return null
}

/**
 * Labelled text input or textarea with hint and error text.
 * Label sits above the control; errors are announced via aria-describedby.
 */
export const Field = forwardRef(function Field(
  { label, hint, error, optional = false, icon: Icon, textarea = false, rows = 3, className, inputClassName, id: idProp, ...props },
  ref,
) {
  const autoId = useId()
  const id = idProp || autoId
  const msgId = `${id}-msg`
  const Comp = textarea ? 'textarea' : 'input'
  return (
    <div className={className}>
      {label && (
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          <label htmlFor={id} className="text-sm font-medium text-ink">
            {label}
          </label>
          {optional && <span className="text-xs text-ink-subtle">Optional</span>}
        </div>
      )}
      <div className="relative">
        {Icon && (
          <Icon
            aria-hidden
            className={cx(
              'pointer-events-none absolute left-3 h-4 w-4 text-sand-500',
              textarea ? 'top-3' : 'top-1/2 -translate-y-1/2',
            )}
          />
        )}
        <Comp
          ref={ref}
          id={id}
          rows={textarea ? rows : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? msgId : undefined}
          className={cx(
            CONTROL,
            error ? 'border-clay-400 focus:border-clay-500 focus:ring-clay-500/15' : 'border-line-strong hover:border-sand-400',
            Icon ? 'pl-9' : 'pl-3',
            'pr-3',
            textarea ? 'min-h-[88px] resize-y py-2.5 leading-6' : 'h-10',
            inputClassName,
          )}
          {...props}
        />
      </div>
      <FieldMessage id={msgId} error={error} hint={hint} />
    </div>
  )
})

/** Native select styled to match Field. */
export const Select = forwardRef(function Select(
  { label, hint, error, className, id: idProp, children, ...props },
  ref,
) {
  const autoId = useId()
  const id = idProp || autoId
  const msgId = `${id}-msg`
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? msgId : undefined}
          className={cx(CONTROL, 'h-10 appearance-none pl-3 pr-9', error ? 'border-clay-400' : 'border-line-strong hover:border-sand-400')}
          {...props}
        >
          {children}
        </select>
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sand-500"
        >
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <FieldMessage id={msgId} error={error} hint={hint} />
    </div>
  )
})

/* ---------- Surfaces ---------- */
export function Card({ as: Comp = 'div', className, children, ...props }) {
  return (
    <Comp className={cx('rounded-2xl border border-line bg-surface shadow-sm', className)} {...props}>
      {children}
    </Comp>
  )
}

export function CardHeader({ title, description, icon: Icon, actions, className, as: Heading = 'h2' }) {
  return (
    <div className={cx('flex items-start justify-between gap-4 border-b border-line px-5 py-4', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sand-100 text-ink-muted">
            <Icon aria-hidden className="h-4 w-4" />
          </span>
        )}
        <div className="min-w-0">
          <Heading className="text-[15px] font-semibold text-ink">{title}</Heading>
          {description && <p className="mt-0.5 text-sm text-ink-subtle">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}

/* ---------- Badges and status ---------- */
const BADGE_TONES = {
  neutral: 'bg-sand-100 text-sand-700 ring-sand-200',
  brand: 'bg-forest-100 text-forest-800 ring-forest-200',
  success: 'bg-olive-100 text-olive-800 ring-olive-200',
  accent: 'bg-marigold-50 text-marigold-800 ring-marigold-200',
  danger: 'bg-clay-50 text-clay-700 ring-clay-200',
  dark: 'bg-sand-900 text-white ring-sand-900',
}

export function Badge({ tone = 'neutral', icon: Icon, className, children }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset',
        BADGE_TONES[tone] || BADGE_TONES.neutral,
        className,
      )}
    >
      {Icon && <Icon aria-hidden className="h-3 w-3" />}
      {children}
    </span>
  )
}

const STATUS = {
  PENDING: { tone: 'accent', dot: 'bg-marigold-500', label: 'Awaiting approval' },
  APPROVED: { tone: 'success', dot: 'bg-olive-500', label: 'Confirmed' },
  REJECTED: { tone: 'neutral', dot: 'bg-sand-400', label: 'Not confirmed' },
  CANCELLED: { tone: 'neutral', dot: 'bg-sand-400', label: 'Cancelled' },
}

export function StatusPill({ status, className, label, tone }) {
  const t = useT(COMMON)
  const s = STATUS[status] || { tone: 'neutral', dot: 'bg-sand-400', label: status }
  return (
    <Badge tone={tone || s.tone} className={className}>
      <span aria-hidden className={cx('h-1.5 w-1.5 rounded-full', tone === 'danger' ? 'bg-clay-500' : s.dot)} />
      {label || (STATUS[status] ? t(`status_${status}`) : s.label)}
    </Badge>
  )
}

/* ---------- Alerts ---------- */
const ALERT_TONES = {
  info: ['bg-sand-50 text-ink ring-line', Info, 'text-ink-subtle'],
  success: ['bg-forest-50 text-forest-950 ring-forest-200', CircleCheck, 'text-forest-600'],
  warn: ['bg-marigold-50 text-sand-900 ring-marigold-200', TriangleAlert, 'text-marigold-700'],
  error: ['bg-clay-50 text-clay-900 ring-clay-200', CircleAlert, 'text-clay-600'],
}

export function Alert({ tone = 'info', title, children, action, className }) {
  const [cls, Icon, iconCls] = ALERT_TONES[tone] || ALERT_TONES.info
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className={cx('flex gap-3 rounded-lg px-3.5 py-3 text-sm ring-1 ring-inset', cls, className)}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <Icon aria-hidden className={cx('mt-0.5 h-4 w-4 shrink-0', iconCls)} />
      <div className="min-w-0 flex-1 leading-5">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className={title ? 'mt-0.5 opacity-90' : ''}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </motion.div>
  )
}

/* ---------- Segmented control (single choice, arrow-key navigation) ---------- */
export function Segmented({ options, value, onChange, label, className, size = 'md' }) {
  const refs = useRef([])
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )
  const move = (to) => {
    const next = (to + options.length) % options.length
    onChange(options[next].value)
    refs.current[next]?.focus()
  }
  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault()
      move(index + 1)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault()
      move(index - 1)
    } else if (e.key === 'Home') {
      e.preventDefault()
      move(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      move(options.length - 1)
    }
  }
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cx('inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-sand-100 p-1 ring-1 ring-inset ring-line no-scrollbar', className)}
    >
      {options.map((o, i) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            ref={(el) => (refs.current[i] = el)}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cx(
              'inline-flex shrink-0 items-center gap-1.5 rounded-md font-medium transition-colors duration-150',
              size === 'sm' ? 'h-10 px-3 text-[13px] lg:h-7 lg:px-2.5' : 'h-10 px-3 text-sm lg:h-8',
              selected ? 'bg-surface text-ink shadow-xs ring-1 ring-line' : 'text-ink-muted hover:text-ink',
            )}
          >
            {o.icon && <o.icon aria-hidden className="h-3.5 w-3.5" />}
            {o.label}
            {o.count != null && (
              <span className={cx('tabular-nums text-xs', selected ? 'text-ink-subtle' : 'text-sand-500')}>{o.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Toggle chip for filters. Uses aria-pressed. */
export function Chip({ selected = false, icon: Icon, count, className, children, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx(
        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium ring-1 ring-inset transition-colors duration-150',
        selected
          ? 'bg-forest-700 text-white ring-forest-700 hover:bg-forest-800'
          : 'bg-surface text-ink-muted ring-line-strong hover:bg-sand-50 hover:text-ink',
        className,
      )}
      {...props}
    >
      {Icon && <Icon aria-hidden className="h-3.5 w-3.5" />}
      {children}
      {count != null && <span className={cx('tabular-nums text-xs', selected ? 'text-forest-100' : 'text-sand-500')}>{count}</span>}
    </button>
  )
}

/* ---------- Feedback ---------- */
export function Spinner({ className, label }) {
  const t = useT(COMMON)
  label = label ?? t('loading')
  return (
    <span role="status" className={cx('inline-flex items-center text-ink-subtle', className)}>
      <LoaderCircle aria-hidden className="h-4 w-4 animate-spin" />
      <span className="sr-only">{label}</span>
    </span>
  )
}

export function Skeleton({ className }) {
  return <div aria-hidden className={cx('shimmer rounded-md', className)} />
}

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cx('flex flex-col items-center px-6 py-12 text-center', className)}>
      {Icon && (
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-sand-100 text-ink-subtle ring-1 ring-inset ring-line">
          <Icon aria-hidden className="h-5 w-5" />
        </span>
      )}
      <p className="mt-4 text-[15px] font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-subtle">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/* ---------- Page scaffolding ---------- */
export function PageHeader({ eyebrow, title, description, actions, className }) {
  return (
    <header className={cx('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {eyebrow && (
          <p className="eyebrow flex items-center gap-2.5">
            <span aria-hidden className="h-1.5 w-1.5 rotate-45 bg-forest-700" />
            {eyebrow}
          </p>
        )}
        <h1 className="display mt-2 text-[34px] leading-tight sm:text-[44px]">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-[15px] leading-6 text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function Stat({ label, value, hint, icon: Icon, tone = 'neutral', className }) {
  const iconTone = {
    neutral: 'bg-sand-100 text-ink-muted',
    brand: 'bg-forest-50 text-forest-700',
    accent: 'bg-marigold-50 text-marigold-700',
    danger: 'bg-clay-50 text-clay-700',
  }
  return (
    <Card className={cx('p-4', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-ink-subtle">{label}</p>
        {Icon && (
          <span className={cx('grid h-7 w-7 place-items-center rounded-md', iconTone[tone] || iconTone.neutral)}>
            <Icon aria-hidden className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-subtle">{hint}</p>}
    </Card>
  )
}

export function Kbd({ children, className }) {
  return (
    <kbd
      className={cx(
        'inline-flex h-5 min-w-5 items-center justify-center rounded border border-line bg-sand-50 px-1 font-mono text-[11px] font-medium text-ink-muted',
        className,
      )}
    >
      {children}
    </kbd>
  )
}

/* ---------- Modal dialog: focus trap, Escape to close, focus restore ---------- */
const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function Modal({ open, onClose, title, description, children, footer, size = 'md', initialFocusRef, dismissible = true }) {
  const closeLabel = useT(COMMON)('close')
  const panelRef = useRef(null)
  const restoreRef = useRef(null)
  const titleId = useId()
  const descId = useId()

  const close = useCallback(() => {
    if (dismissible) onClose?.()
  }, [dismissible, onClose])

  useEffect(() => {
    if (!open) return
    restoreRef.current = document.activeElement
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const t = setTimeout(() => {
      const target = initialFocusRef?.current || panelRef.current?.querySelector(FOCUSABLE) || panelRef.current
      target?.focus()
    }, 30)
    return () => {
      clearTimeout(t)
      document.body.style.overflow = overflow
      const el = restoreRef.current
      if (el && typeof el.focus === 'function') el.focus()
    }
  }, [open, initialFocusRef])

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'Tab' || !panelRef.current) return
    const items = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null)
    if (!items.length) {
      e.preventDefault()
      return
    }
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const widths = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl' }

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6" onKeyDown={onKeyDown}>
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-sand-950/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={close}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descId : undefined}
            tabIndex={-1}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={cx(
              'relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-lg outline-none sm:rounded-2xl',
              widths[size] || widths.md,
            )}
          >
            <div className="flex items-start justify-between gap-4 px-5 pb-3 pt-5">
              <div className="min-w-0">
                <h2 id={titleId} className="font-display text-2xl font-semibold leading-tight text-ink">
                  {title}
                </h2>
                {description && (
                  <p id={descId} className="mt-1 text-sm text-ink-subtle">
                    {description}
                  </p>
                )}
              </div>
              {dismissible && <IconButton label={closeLabel} icon={X} size="sm" onClick={onClose} className="-mr-1.5 -mt-1" />}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
            {footer && (
              <div className="flex flex-col-reverse gap-2 border-t border-line bg-sand-25 px-5 py-3.5 sm:flex-row sm:justify-end">{footer}</div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/* ---------- Page transition wrapper (renders <main id="main">) ---------- */
export function Page({ children, className }) {
  return (
    <motion.main
      id="main"
      tabIndex={-1}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] } }}
      exit={{ opacity: 0, y: -10, transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } }}
      className={cx('outline-none', className)}
    >
      {children}
    </motion.main>
  )
}

export const fadeUp = {
  hidden: { opacity: 0, y: 8 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: 0.04 * i, duration: 0.35, ease: [0.22, 1, 0.36, 1] } }),
}
