/*
  One transient confirmation at a time ("Approved Priya Desai…").
  The wrapper is a permanent polite live region so screen readers hear each new message.
  Auto-dismisses after a few seconds; hovering or focusing it pauses the timer.
*/
import { AnimatePresence, motion } from 'framer-motion'
import { CircleCheck, Info, TriangleAlert, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { cx } from '../../components/ui'

const TONES = {
  success: [CircleCheck, 'text-forest-300'],
  warn: [TriangleAlert, 'text-marigold-300'],
  info: [Info, 'text-sand-300'],
}

export default function Toast({ toast, onDismiss, duration = 6500 }) {
  const [paused, setPaused] = useState(false)

  useEffect(() => setPaused(false), [toast?.id])

  useEffect(() => {
    if (!toast || paused) return
    const t = setTimeout(onDismiss, duration)
    return () => clearTimeout(t)
  }, [toast, paused, onDismiss, duration])

  const [Icon, iconCls] = TONES[toast?.tone] || TONES.success

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex justify-center px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:justify-end sm:px-6 sm:pb-6"
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl bg-sand-900 py-3 pl-4 pr-2 text-white shadow-lg"
          >
            <Icon aria-hidden className={cx('mt-0.5 h-4 w-4 shrink-0', iconCls)} />
            <div className="min-w-0 flex-1 text-sm leading-5">
              <p className="font-medium">{toast.title}</p>
              {toast.body && <p className="mt-0.5 break-words text-sand-300">{toast.body}</p>}
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="-my-2 grid h-10 w-10 shrink-0 place-items-center rounded-lg text-sand-300 transition-colors duration-150 hover:bg-white/10 hover:text-white"
            >
              <X aria-hidden className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  )
}
