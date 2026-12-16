import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'

const COLORS = ['#98452e', '#cfa14a', '#728263', '#e7b8a3', '#f1cfa0', '#5b6b4c']

/** A short burst of confetti from the top of the screen. Plays once; skipped when motion is reduced. */
export default function Confetti({ pieces = 70, duration = 2600 }) {
  const reduce = useReducedMotion()
  const [done, setDone] = useState(false)
  const bits = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => {
        const r = (n) => {
          const x = Math.sin((i + 1) * 9301 + n * 49297) * 233280
          return x - Math.floor(x)
        }
        return {
          left: 50 + (r(1) - 0.5) * 30,
          dx: (r(2) - 0.5) * 110,
          rise: 18 + r(3) * 22,
          fall: 75 + r(4) * 35,
          rotate: (r(5) - 0.5) * 900,
          delay: r(6) * 0.25,
          size: 6 + r(7) * 6,
          round: r(8) > 0.7,
          color: COLORS[i % COLORS.length],
        }
      }),
    [pieces],
  )

  useEffect(() => {
    const timer = setTimeout(() => setDone(true), duration + 400)
    return () => clearTimeout(timer)
  }, [duration])

  if (reduce || done) return null
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className="absolute top-[30%] block"
          style={{
            left: `${b.left}%`,
            width: b.size,
            height: b.round ? b.size : b.size * 0.45,
            borderRadius: b.round ? 9999 : 2,
            background: b.color,
          }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{
            x: [0, b.dx * 0.6, b.dx],
            y: ['0vh', `-${b.rise}vh`, `${b.fall}vh`],
            rotate: b.rotate,
            opacity: [1, 1, 0],
          }}
          transition={{ duration: duration / 1000, delay: b.delay, ease: [0.2, 0.6, 0.4, 1], times: [0, 0.3, 1] }}
        />
      ))}
    </div>
  )
}
