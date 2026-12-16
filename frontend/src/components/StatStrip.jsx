import { animate, useInView, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

/** A number that counts up from 0 the first time it scrolls into view. */
function CountUp({ value }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' })
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(reduce ? value : 0)

  useEffect(() => {
    if (!inView) return
    if (reduce) {
      setShown(value)
      return
    }
    const controls = animate(0, value, {
      duration: Math.min(1.6, 0.6 + value / 120),
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setShown(Math.round(v)),
    })
    return () => controls.stop()
  }, [inView, value, reduce])

  return (
    <span ref={ref} className="tabular-nums">
      {/* Screen readers get the real number straight away. */}
      <span aria-hidden>{shown}</span>
      <span className="sr-only">{value}</span>
    </span>
  )
}

/** A short strip of true facts about the stay that count up when seen. */
export default function StatStrip({ t, stats }) {
  return (
    <section aria-label={t('stats_label')} className="container-page mt-10 sm:mt-14">
      <dl
        className={
          'grid gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-[0_12px_35px_#42331b14] ' +
          (stats.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4')
        }
      >
        {stats.map(({ value, label }) => (
          <div
            key={label}
            className="flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-[#fbf4ea] to-surface px-3 py-5 text-center sm:py-7"
          >
            <dt className="order-2 text-[13px] leading-5 text-ink-muted sm:text-sm">{label}</dt>
            <dd className="order-1 font-display text-4xl font-semibold text-forest-700 sm:text-5xl">
              <CountUp value={value} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
