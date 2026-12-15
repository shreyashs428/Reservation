import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { forwardRef, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { COMMON, useT } from '../../lib/i18n'
import { cx } from '../ui'

const STRINGS = {
  en: { viewer: 'Photo viewer', position: 'Photo {i} of {n}.', close: COMMON.en.close, prev: 'Previous photo', next: 'Next photo' },
  hi: { viewer: 'फ़ोटो व्यूअर', position: '{n} में से फ़ोटो {i}।', close: COMMON.hi.close, prev: 'पिछली फ़ोटो', next: 'अगली फ़ोटो' },
  gu: { viewer: 'ફોટો વ્યૂઅર', position: '{n}માંથી ફોટો {i}.', close: COMMON.gu.close, prev: 'પાછલો ફોટો', next: 'આગળનો ફોટો' },
}

/*
  Full-screen photo viewer.
  - Keyboard: Left/Right (wraps), Home/End, Escape closes. Tab is trapped inside.
  - Touch: horizontal swipe (pointer events) moves between photos.
  - Focus moves to the Close button on open; the caller restores focus on close.
  - Reduced motion: no slide, only an instant swap.
*/

const FOCUSABLE = 'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
const SWIPE_PX = 50

const DarkButton = forwardRef(function DarkButton({ label, icon: Icon, className, display = 'grid', ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        display,
        'h-11 w-11 shrink-0 place-items-center rounded-lg text-white/85 transition-colors duration-150 hover:bg-white/10 hover:text-white active:bg-white/15 focus-visible:outline-white',
        className,
      )}
      {...props}
    >
      <Icon aria-hidden className="h-5 w-5" />
    </button>
  )
})

export default function Lightbox({ photos, index, onIndexChange, onClose }) {
  const open = index != null && photos[index] != null
  const reduce = useReducedMotion()
  const t = useT(STRINGS)
  const panelRef = useRef(null)
  const closeRef = useRef(null)
  const swipe = useRef(null)
  const [dir, setDir] = useState(0)
  const total = photos.length
  const photo = open ? photos[index] : null

  const go = useCallback(
    (delta) => {
      if (!open || total < 2) return
      setDir(delta > 0 ? 1 : -1)
      onIndexChange((index + delta + total) % total)
    },
    [open, total, index, onIndexChange],
  )

  const goTo = useCallback(
    (i) => {
      if (!open || i === index) return
      setDir(i > index ? 1 : -1)
      onIndexChange(i)
    },
    [open, index, onIndexChange],
  )

  // Lock page scroll and move focus in while open.
  useEffect(() => {
    if (!open) return
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const t = setTimeout(() => closeRef.current?.focus(), 20)
    return () => {
      clearTimeout(t)
      document.body.style.overflow = overflow
    }
  }, [open])

  // Preload neighbours so arrow keys feel instant.
  useEffect(() => {
    if (!open || total < 2) return
    for (const d of [1, -1]) {
      const p = photos[(index + d + total) % total]
      if (p) {
        const img = new Image()
        img.decoding = 'async'
        img.src = p.url
      }
    }
  }, [open, index, total, photos])

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      go(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      go(-1)
    } else if (e.key === 'Home') {
      e.preventDefault()
      goTo(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      goTo(total - 1)
    } else if (e.key === 'Tab' && panelRef.current) {
      const items = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null)
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && (document.activeElement === first || !panelRef.current.contains(document.activeElement))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
  }

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' || !e.isPrimary) return
    swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
  }
  const onPointerUp = (e) => {
    const s = swipe.current
    swipe.current = null
    if (!s || s.id !== e.pointerId) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1)
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) onClose()
  }

  // Clicking the dark area around the photo closes; clicks on the photo or controls do not.
  const onBackdropClick = (e) => {
    if (e.target === e.currentTarget) onClose()
  }

  const slide = reduce ? 0 : 32
  const variants = {
    enter: (d) => ({ opacity: 0, x: d * slide }),
    center: { opacity: 1, x: 0 },
    exit: (d) => ({ opacity: 0, x: -d * slide }),
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panelRef}
          key="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={t('viewer')}
          onKeyDown={onKeyDown}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.18 }}
          className="fixed inset-0 z-[80] flex flex-col bg-sand-950/[0.97] text-white backdrop-blur-sm"
        >
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            {`${t('position', { i: index + 1, n: total })} ${photo.caption || photo.alt}`}
          </p>

          <div className="flex items-center justify-between gap-4 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5">
            <p aria-hidden className="pl-2 font-mono text-[13px] tabular-nums text-white/75">
              {index + 1} / {total}
            </p>
            <DarkButton ref={closeRef} label={t('close')} icon={X} onClick={onClose} />
          </div>

          <div
            className="relative flex min-h-0 flex-1 items-center justify-center px-3 py-3 sm:px-20"
            style={{ touchAction: 'pan-y pinch-zoom' }}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={() => (swipe.current = null)}
            onClick={onBackdropClick}
          >
            <AnimatePresence initial={false} custom={dir} mode="popLayout">
              <motion.img
                key={photo.url}
                src={photo.url}
                alt={photo.alt}
                width={photo.width || undefined}
                height={photo.height || undefined}
                decoding="async"
                draggable={false}
                custom={dir}
                variants={variants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: reduce ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="block h-auto max-h-full w-auto max-w-full select-none rounded-lg object-contain"
              />
            </AnimatePresence>

            {total > 1 && (
              <>
                <DarkButton
                  label={t('prev')}
                  icon={ChevronLeft}
                  onClick={() => go(-1)}
                  display="hidden sm:grid"
                  className="absolute left-3 top-1/2 -translate-y-1/2 bg-white/5 lg:left-5"
                />
                <DarkButton
                  label={t('next')}
                  icon={ChevronRight}
                  onClick={() => go(1)}
                  display="hidden sm:grid"
                  className="absolute right-3 top-1/2 -translate-y-1/2 bg-white/5 lg:right-5"
                />
              </>
            )}
          </div>

          <div className="flex min-h-16 items-center justify-center gap-3 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
            {total > 1 && <DarkButton label={t('prev')} icon={ChevronLeft} onClick={() => go(-1)} display="grid sm:hidden" />}
            <p className="min-w-0 flex-1 text-center text-sm leading-5 text-white/85 sm:max-w-2xl">
              {photo.caption}
            </p>
            {total > 1 && <DarkButton label={t('next')} icon={ChevronRight} onClick={() => go(1)} display="grid sm:hidden" />}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
