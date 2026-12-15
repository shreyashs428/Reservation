import { useEffect, useRef, useState } from 'react'
import type { FormEvent, MouseEvent, ReactNode } from 'react'

const icons: Record<string, ReactNode> = {
  home: <><path d="m3 11 9-8 9 8v9H3z"/><path d="M9 20v-6h6v6M2 12l10-9 10 9"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2m-8 3h2"/></>,
  cube: <><path d="m12 3 9 5v8l-9 5-9-5V8zM3 8l9 5 9-5m-9 5v8M7.5 5.5l9 5"/></>,
  pin: <><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  spark: <><path d="M11 3l2.2 6.8L20 12l-6.8 2.2L11 21l-2.2-6.8L2 12l6.8-2.2L11 3Zm8 1v5m-2.5-2.5h5"/></>,
  right: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  left: <path d="m14 6-6 6 6 6"/>,
  next: <path d="m10 6 6 6-6 6"/>,
  down: <path d="m6 9 6 6 6-6"/>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
  users: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2m2-15a3 3 0 0 1 0 6m1 3a4 4 0 0 1 3 4v2"/></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  check: <path d="m5 12 5 5L20 7"/>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></>,
}
function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{icons[name]}</svg>
}
const wrap = 'mx-auto w-full max-w-[1280px] px-5 sm:px-9 lg:px-12'
const card = 'rounded-2xl border border-line bg-[#fffdfa] shadow-[0_4px_16px_#42331b08]'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2.5 rounded-lg bg-clay px-5 py-2.5 text-sm font-bold text-white transition-[background-color,box-shadow,transform] duration-200 hover:bg-[#7f3725] enabled:hover:shadow-md motion-safe:enabled:active:scale-[.98] disabled:cursor-not-allowed disabled:bg-[#e9dfd5] disabled:text-[#60564b]'
const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-[#fffdfa] px-4 py-2 text-sm font-bold text-ink transition-[background-color,border-color,transform] duration-200 hover:border-[#d7bcac] hover:bg-[#f2eadf] motion-safe:active:scale-[.98]'
const input = 'min-h-11 w-full rounded-lg border border-[#dbd2c4] bg-white px-3 py-2 text-sm text-ink transition-[border-color,box-shadow] placeholder:text-[#6e675b] focus:border-clay focus:shadow-[0_0_0_3px_#98452e18]'
const eyebrow = 'text-sm font-bold uppercase tracking-[.17em] text-clay'
const heading = 'font-display text-[32px] leading-tight font-semibold sm:text-[40px]'
const add = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const fromKey = (s: string) => new Date(`${s}T12:00:00`)
const pretty = (s: string) => s ? fromKey(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Select date'
const nightsBetween = (a: string, b: string) => a && b ? Math.round((+fromKey(b) - +fromKey(a)) / 86400000) : 0
const nightsOf = (a: string, b: string) => Array.from({ length: Math.max(0, nightsBetween(a, b)) }, (_, i) => dateKey(add(fromKey(a), i)))
const nextKey = (a: string, n = 1) => dateKey(add(fromKey(a), n))
const today = new Date()
const first = dateKey(today)
const last = dateKey(add(today, 90))
const monthStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1)
type Status = 'Requested' | 'Booked' | 'Declined'
type Request = { id: string; start: string; end: string; name: string; email: string; phone: string; guests: string[]; status: Status; reason?: string }
type State = { requests: Request[]; blocks: string[] }
const sample = (n: number, id: string, status: Status, name: string): Request => ({ id, start: dateKey(add(today, n)), end: dateKey(add(today, n + 2)), name, status, email: 'guest@example.com', phone: '+91 90000 00000', guests: [name] })
function initial(): State {
  try { const data = sessionStorage.getItem('vrindavan-demo-v1'); if (data) return JSON.parse(data) as State } catch { /* use sample data */ }
  return { requests: [sample(4, 'VR-4K2N8', 'Booked', 'Meera Shah'), sample(8, 'VR-2D7M4', 'Requested', 'Neel Patel'), sample(15, 'VR-9H8B3', 'Booked', 'Riya Desai')], blocks: [] }
}
const path = () => window.location.pathname.replace(/\/+$/, '') || '/'
function Logo() {
  return <a href="/" className="flex min-h-11 shrink-0 items-center gap-2.5 sm:gap-3" aria-label="74, Vrindavan home"><span className="grid size-9 place-items-center rounded-[11px] bg-clay text-white sm:size-10"><Icon name="home" size={22}/></span><span className="font-display text-[20px] leading-none font-semibold tracking-[-.035em] sm:text-[23px]">74, Vrindavan</span></a>
}
function Header({ screen, ask }: { screen: string; ask: () => void }) {
  const nav = [['/', 'calendar', 'Book a Stay'], ['/tour', 'cube', '3D Tour'], ['/nearby', 'pin', 'Nearby Guide']]
  return <header className="relative z-10 bg-[#fffdfa]"><div className={`${wrap} flex min-h-[74px] flex-wrap items-center justify-between gap-x-1.5 gap-y-1 pt-2 md:gap-x-4 md:py-0`}>
    <Logo/>
    <nav aria-label="Main navigation" className="order-last flex w-full justify-center gap-2 md:order-0 md:w-auto md:gap-3 lg:gap-8">{nav.map(([url, icon, label]) => <a key={url} href={url} aria-current={screen === url ? 'page' : undefined} className={`relative flex min-h-11 items-center gap-1.5 rounded-md px-1.5 text-sm font-bold transition-colors after:absolute after:inset-x-2 after:bottom-1 after:h-0.5 after:origin-left after:rounded-full after:bg-clay motion-safe:after:transition-transform sm:gap-2 ${screen === url ? 'text-clay after:scale-x-100' : 'text-muted after:scale-x-0 hover:text-clay hover:after:scale-x-100'}`}><Icon name={icon} size={17}/>{label}</a>)}</nav>
    <button type="button" onClick={ask} className="group inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#e4cbbd] bg-[#faf1ea] px-3 text-sm font-bold text-clay transition-colors hover:bg-[#f3e2d6] motion-safe:[&_svg]:transition-transform motion-safe:group-hover:[&_svg]:rotate-12 sm:px-4"><Icon name="spark" size={17}/><span>Ask <span className="hidden min-[380px]:inline">74, </span>Vrindavan</span></button>
  </div></header>
}
function jumpToBooking(event: MouseEvent<HTMLAnchorElement>) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const target = document.getElementById('booking')
  if (!target) return
  event.preventDefault()
  window.history.replaceState(window.history.state, '', '#booking')
  target.focus({ preventScroll: true })
  target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
function FarmhouseSeal() {
  return <svg aria-hidden="true" viewBox="0 0 140 140" className="pointer-events-none absolute right-12 bottom-27 hidden size-32 text-[#ffe7cb] drop-shadow-[0_2px_5px_#1d1b12] motion-safe:animate-seal lg:block xl:right-[max(4rem,calc((100vw-1136px)/2))]">
    <defs><path id="seal-top" d="M 20,70 A 50,50 0 0 1 120,70"/><path id="seal-bottom" d="M 20,70 A 50,50 0 0 0 120,70"/></defs>
    <circle cx="70" cy="70" r="67" fill="#282a1c" fillOpacity=".55" stroke="currentColor" strokeWidth=".9"/>
    <circle cx="70" cy="70" r="38" fill="none" stroke="currentColor" strokeWidth=".75" strokeDasharray="1 3"/>
    <g fill="currentColor" fontSize="12" fontWeight="700" letterSpacing="2.4"><text><textPath href="#seal-top" startOffset="50%" textAnchor="middle">PRIVATE STAYS</textPath></text><text><textPath href="#seal-bottom" startOffset="50%" textAnchor="middle">GUJARAT</textPath></text></g>
    <path d="M15 70h10m-5-5v10m95-5h10m-5-5v10" stroke="currentColor" fill="none"/>
    <text x="70" y="84" textAnchor="middle" fill="currentColor" className="font-display text-[38px]">74</text>
  </svg>
}
function Hero() {
  const [failed, setFailed] = useState(false)
  return <section className="relative isolate flex min-h-[405px] items-center overflow-hidden bg-[#34382c] text-white sm:min-h-[435px] lg:min-h-[470px]">
    {!failed ? <img src="/vrindavan-farmhouse.png" alt="" fetchPriority="high" onError={() => setFailed(true)} className="absolute inset-0 -z-30 size-full origin-[72%_55%] object-cover object-[center_57%] motion-safe:animate-hero-image"/> : <div className="absolute inset-0 -z-30 text-[#b8aa88]" role="img" aria-label="Farmhouse illustration"><svg viewBox="0 0 1000 400" className="ml-auto h-full w-full max-w-5xl" preserveAspectRatio="xMaxYMid slice"><path fill="currentColor" d="M490 318V167l110-77 112 77v151zM740 235h240v83H740zM380 235h90v83h-90z"/><path fill="#353a2c" d="M570 318v-92h60v92z"/></svg></div>}
    <div className="absolute inset-0 -z-20 bg-linear-to-r from-[#171a11]/95 via-[#1d2115]/67 to-[#202417]/5"/>
    <div className="absolute inset-0 -z-10 bg-linear-to-t from-[#171a12]/60 via-transparent to-transparent"/>
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-4 top-4 bottom-4 hidden border border-[#ffe2be]/30 sm:block"/>
    <div className={`${wrap} py-13 pb-19 sm:pt-11 sm:pb-18`}>
      <p className="mb-5 flex items-center gap-3 text-sm font-bold tracking-[.19em] text-[#f6d6b7] uppercase motion-safe:animate-rise"><span className="h-px w-9 bg-[#e4ad86]"/>A private family farmhouse</p>
      <h1 className="font-display text-[clamp(2.55rem,5.35vw,4.85rem)] leading-[1.04] font-semibold tracking-[-.045em] motion-safe:animate-rise motion-safe:[animation-delay:65ms]">Advance Booking for<br/><em className="font-medium text-[#f5c4a0]">74, Vrindavan</em></h1>
      <p className="mt-5 max-w-[355px] text-[16px] leading-[1.65] text-[#fff6e9] motion-safe:animate-rise motion-safe:[animation-delay:125ms]">A quiet retreat near Ahmedabad, for family and friends. Pick your dates and request a stay.</p>
      <div className="mt-7 motion-safe:animate-rise motion-safe:[animation-delay:180ms]"><a className="group inline-flex min-h-12 items-center gap-3 rounded-lg border border-[#e8ad89]/65 bg-[#a64d34] px-[18px] py-3 text-sm font-bold text-white shadow-[0_7px_22px_#171a1277] transition-colors hover:bg-clay" href="#booking" onClick={jumpToBooking}><Icon name="calendar" size={18}/>Check availability<span className="motion-safe:transition-transform motion-safe:group-hover:translate-y-0.5"><Icon name="down" size={15}/></span></a></div>
    </div>
    <FarmhouseSeal/>
    <div className="absolute right-5 bottom-4 flex flex-wrap items-center gap-2 rounded-full border border-white/35 bg-[#25261c]/90 px-3 py-1.5 text-xs font-medium text-[#fff3e2] sm:right-9 sm:bottom-10 lg:right-12"><Icon name="pin" size={14}/> Near Ahmedabad, Gujarat <span aria-hidden="true">·</span> Illustrative image</div>
  </section>
}
function VisitLinks({ nextDate }: { nextDate: string }) {
  const availability = nextDate === first ? 'Check in today' : nextDate ? pretty(nextDate) : 'No dates in booking window'
  const shortcuts = [
    { url: '#booking', icon: 'calendar', label: 'Next free check-in', detail: availability, color: 'bg-[#eaf0e4] text-olive' },
    { url: '/tour', icon: 'cube', label: 'Explore the farmhouse', detail: 'Take the 3D tour', color: 'bg-[#f5e9de] text-clay' },
    { url: '/nearby', icon: 'pin', label: 'Around Ahmedabad', detail: `Browse ${places.length} places`, color: 'bg-[#f5edd8] text-[#6d5227]' },
  ]
  return <div className={`${wrap} relative z-10 mt-4 sm:-mt-6`}>
    <nav aria-label="Plan your visit shortcuts" className={`${card} grid divide-y divide-line shadow-[0_12px_35px_#42331b18] motion-safe:animate-rise sm:grid-cols-3 sm:divide-x sm:divide-y-0`}>
      {shortcuts.map(({url, icon, label, detail, color}) => <a key={url} href={url} onClick={url === '#booking' ? jumpToBooking : undefined} className="group flex min-w-0 items-center gap-3 px-4 py-3 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-[#f7efe6] sm:first:rounded-tr-none sm:first:rounded-bl-2xl sm:last:rounded-tr-2xl sm:last:rounded-bl-none lg:px-5">
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${color} motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5`}><Icon name={icon} size={20}/></span>
        <span className="min-w-0 flex-1"><strong className="block text-sm text-ink">{label}</strong><span className="mt-0.5 block text-sm text-muted">{detail}</span></span>
        <span className="text-clay motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"><Icon name={url === '#booking' ? 'down' : 'right'} size={17}/></span>
      </a>)}
    </nav>
  </div>
}
const tones = { Free: 'bg-[#eaf0e4] text-[#384b32]', Booked: 'bg-[#efe5df] text-[#6c4238]', Requested: 'bg-[#f6ebcf] text-[#694e24]', Unavailable: 'bg-transparent text-[#6e675b]' }
function Calendar({ state, start, end, select, month, setMonth }: { state: (d: string) => keyof typeof tones; start: string; end: string; select: (d: string) => void; month: Date; setMonth: (d: Date) => void }) {
  const count = new Date(month.getFullYear(), month.getMonth()+1, 0).getDate()
  const offset = (month.getDay() + 6) % 7
  const prev = new Date(month.getFullYear(), month.getMonth()-1, 1)
  const next = new Date(month.getFullYear(), month.getMonth()+1, 1)
  return <section className={`${card} self-start border-t-[3px] border-t-[#728263] p-4 motion-safe:animate-rise sm:p-6 lg:p-7`} aria-labelledby="calendar-title">
    <div className="flex items-start gap-3.5"><span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-[#f5e9de] text-clay"><Icon name="calendar"/></span><div><h3 id="calendar-title" className="font-display text-2xl leading-tight font-semibold">Availability Calendar</h3><p className="mt-1 text-sm text-muted">Choose your check-in and check-out dates.</p></div></div>
    <div className="mt-5 flex items-center justify-between">
      <button type="button" className={`${secondary} !w-11 !px-0 disabled:opacity-45`} aria-label="Previous month" disabled={prev < monthStart(today)} onClick={() => setMonth(prev)}><Icon name="left" size={17}/></button>
      <h4 className="text-base font-bold" aria-live="polite">{month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h4>
      <button type="button" className={`${secondary} !w-11 !px-0 disabled:opacity-45`} aria-label="Next month" disabled={dateKey(next) > nextKey(last, 2)} onClick={() => setMonth(next)}><Icon name="next" size={17}/></button>
    </div>
    <div key={dateKey(month)} className="mt-3 grid grid-cols-7 gap-1 motion-safe:animate-rise motion-safe:[animation-duration:300ms] sm:gap-1.5">
      {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => <div className="py-2 text-center text-sm font-bold text-muted" key={d}>{d}</div>)}
      {Array.from({length: offset}, (_, i) => <div key={`blank${i}`}/>)}
      {Array.from({ length: count }, (_, i) => {
        const d = dateKey(add(month, i)), status = state(d), selected = d === start || d === end, inRange = !!end && d > start && d < end
        const canEnd = !!start && !end && nightsBetween(start, d) >= 1 && nightsBetween(start, d) <= 2 && nightsOf(start, d).every(n => state(n) === 'Free')
        return <button type="button" key={d} disabled={!canEnd && status !== 'Free' && !selected} aria-label={`${pretty(d)}${d === first ? ', today' : ''}, ${status}${canEnd ? ', available for check-out' : ''}`} aria-pressed={selected} onClick={() => select(d)} className={`relative h-11 rounded-md text-sm font-bold transition-[background-color,box-shadow,transform] motion-safe:enabled:active:scale-95 ${selected ? 'bg-clay text-white shadow-sm motion-safe:animate-press' : inRange ? 'bg-[#f4ded0] text-clay' : tones[status]} ${canEnd ? 'ring-1 ring-clay ring-inset' : ''} ${status === 'Free' || canEnd ? 'hover:ring-2 hover:ring-inset hover:ring-clay' : ''}`}>{i+1}{d === first && <span aria-hidden="true" className="absolute inset-x-0 bottom-1 mx-auto size-1 rounded-full bg-current"/>}</button>
      })}
    </div>
    <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-4">{(['Free','Booked','Requested'] as const).map(s => <span key={s} className="inline-flex items-center gap-2 text-sm text-muted"><span className={`size-3.5 rounded-[4px] border border-current ${tones[s]}`}/>{s}</span>)}</div>
  </section>
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid gap-1.5 text-sm font-bold text-ink">{label}{children}</label>
}
function SectionIntro({ tag, title, subtitle }: { tag: string; title: string; subtitle: string }) {
  return <div className="mb-7 motion-safe:animate-rise sm:mb-8"><p className={`${eyebrow} flex items-center gap-2.5`}><span aria-hidden="true" className="size-1.5 rotate-45 bg-clay"/>{tag}</p><h2 className={`${heading} mt-2`}>{title}</h2><p className="mt-2 text-[15px] leading-relaxed text-muted">{subtitle}</p></div>
}
const emptyGuest = { name: '', email: '', phone: '', guests: [''] }
type Guest = typeof emptyGuest
function BookingForm({ start, end, guest, setGuest, send, reset }: { start: string; end: string; guest: Guest; setGuest: (g: Guest) => void; send: (e: FormEvent) => void; reset: () => void }) {
  return <section className={`${card} self-start border-t-[3px] border-t-[#bb7d61] p-4 motion-safe:animate-rise motion-safe:[animation-delay:90ms] sm:p-6 lg:p-7`} aria-labelledby="form-title">
    <div className="mb-5 flex items-start gap-3.5"><span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-[#f5e9de] text-clay"><Icon name="users"/></span><div><h3 id="form-title" className="font-display text-2xl leading-tight font-semibold">Request a Stay</h3><p className="mt-1 text-sm text-muted">Share your details with the owner.</p></div></div>
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3" aria-live="polite">{[['Check-in',start],['Check-out',end]].map(([label, val]) => <div key={label} className={`min-w-0 rounded-lg border px-3 py-2.5 transition-colors ${val ? 'border-[#dcb799] bg-[#f8ebdf]' : 'border-line bg-[#f9f6ef]'}`}><span className="block text-sm font-bold">{label}</span><span key={val} className="mt-1 flex items-center gap-2 text-sm text-muted motion-safe:animate-press"><Icon name={val ? 'check' : 'calendar'} size={16}/>{pretty(val)}</span></div>)}</div>
    {start && <div className="mt-1 flex min-h-11 items-center justify-between text-sm text-muted"><span>{end ? `${nightsBetween(start,end)} night${nightsBetween(start,end) === 1 ? '' : 's'} selected` : 'Choose a check-out date.'}</span><button type="button" onClick={reset} className="min-h-11 px-1 font-bold text-clay">Clear dates</button></div>}
    <form onSubmit={send} className="mt-5 grid gap-4">
      <Field label="Full name"><input className={input} autoComplete="name" required placeholder="Enter your full name" value={guest.name} onChange={e => setGuest({...guest, name:e.target.value})}/></Field>
      <div className="grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-2">
        <Field label="Email address"><input className={input} type="email" autoComplete="email" required placeholder="you@example.com" value={guest.email} onChange={e => setGuest({...guest, email:e.target.value})}/></Field>
        <Field label="Phone number"><input className={input} type="tel" autoComplete="tel" required placeholder="+91" value={guest.phone} onChange={e => setGuest({...guest, phone:e.target.value})}/></Field>
      </div>
      <Field label="Number of people (including you)"><input className={input} type="number" min="1" required value={guest.guests.length} onChange={e => {const n = e.target.valueAsNumber; if (Number.isInteger(n) && n >= 1 && n <= 100) setGuest({...guest, guests:Array.from({ length:n }, (_, i) => guest.guests[i] || '')})}}/></Field>
      {guest.guests.map((name, i) => <Field key={i} label={`Guest ${i+1} name`}><input className={input} required placeholder={i === 0 ? guest.name || 'Enter guest name' : 'Enter guest name'} value={name || (i === 0 ? guest.name : '')} onChange={e => setGuest({...guest, guests:guest.guests.map((v,k) => k === i ? e.target.value : v)})}/></Field>)}
      <button type="submit" disabled={!end} className={primary}>Send booking request<Icon name="right" size={18}/></button>
      <p className="flex gap-2 text-sm leading-relaxed text-muted"><Icon name="info" size={17}/>A request is not a confirmation. The owner reviews each stay.</p>
    </form>
  </section>
}
function Sent({ request, back }: { request: Request; back: () => void }) {
  return <main className={`${wrap} py-12 sm:py-16`}><div className={`${card} mx-auto max-w-xl border-t-[3px] border-t-[#728263] p-7 text-center motion-safe:animate-rise sm:p-12`}>
    <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#eaf0e4] text-olive ring-1 ring-[#a9b89e] ring-offset-4 ring-offset-[#fffdfa]"><svg aria-hidden="true" viewBox="0 0 24 24" width="30" height="30"><path d="m5 12 5 5L20 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="24" className="motion-safe:animate-check-mark"/></svg></span>
    <p className={`${eyebrow} mt-6`}>Booking request</p><h1 className={`${heading} mt-2`}>Request sent</h1><p className="mt-3 text-muted">Thank you, {request.name}. Your stay is awaiting owner approval.</p>
    <div className="relative my-6 rounded-xl border border-line bg-paper p-5 before:absolute before:top-1/2 before:-left-px before:size-3 before:-translate-x-1/2 before:rounded-full before:border-r before:border-line before:bg-[#fffdfa] after:absolute after:top-1/2 after:-right-px after:size-3 after:translate-x-1/2 after:rounded-full after:border-l after:border-line after:bg-[#fffdfa]"><span className="block text-sm text-muted">Your reference</span><strong className="mt-1 block text-xl tracking-wider text-clay">{request.id}</strong><span className="mt-3 block border-t border-dashed border-[#d3c1a9] pt-3 text-sm">{pretty(request.start)} – {pretty(request.end)}</span></div>
    <h2 className="font-display text-xl font-semibold">What happens next?</h2><p className="mt-2 text-sm leading-relaxed text-muted">The owner reviews your request. In the live service, you’d receive an email when it’s received and again when the owner makes a decision. No emails are sent in this preview.</p><button className={`${primary} mt-6`} onClick={back}>Back to booking</button>
  </div></main>
}
const places: [string, string, number][] = [
  ['Sabarmati Ashram','Heritage',5], ['Adalaj Stepwell','Heritage',19], ['Kankaria Lake','Outdoors',5], ['Manek Chowk','Food',2], ['Rani ki Vav, Patan','Day trips',129], ['Sidi Saiyyed Mosque','Heritage',1], ['Jama Masjid','Heritage',2], ['Bhadra Fort','Heritage',2], ['Sarkhej Roza','Heritage',11], ['Hutheesing Jain Temple','Heritage',3], ['Dada Harir Stepwell','Heritage',5], ['Calico Museum of Textiles','Museums',6], ['Lalbhai Dalpatbhai Museum','Museums',5], ['Sanskar Kendra','Museums',3], ['Gujarat Science City','Museums',14], ['Auto World Vintage Car Museum','Museums',15], ['Sabarmati Riverfront','Outdoors',2], ['Law Garden','Outdoors',3], ['Parimal Garden','Outdoors',4], ['Thol Lake Bird Sanctuary','Outdoors',32], ['Nal Sarovar Bird Sanctuary','Day trips',64], ['Modhera Sun Temple','Day trips',99], ['Lothal Archaeological Site','Day trips',81], ['Indroda Nature Park','Outdoors',24], ['Akshardham, Gandhinagar','Heritage',29], ['Swati Snacks, Ahmedabad','Food',4], ['Municipal Market, CG Road','Food',4], ['Vishalla, Ahmedabad','Food',8],
]
function Nearby() {
  const [q, setQ] = useState(''), [cat, setCat] = useState('All places')
  const categories = ['All places', ...new Set(places.map(v => v[1]))]
  const results = places.filter(([n,c]) => (cat === 'All places' || cat === c) && `${n} ${c}`.toLowerCase().includes(q.trim().toLowerCase()))
  return <main className={`${wrap} py-11 sm:py-15`}>
    <div className="relative isolate mb-6 overflow-hidden rounded-2xl border border-[#e5d9c7] bg-linear-to-r from-[#f6ede1] to-[#eee6d8] px-5 pt-6 sm:px-8 sm:pt-8">
      <svg aria-hidden="true" viewBox="0 0 180 180" className="pointer-events-none absolute -right-5 -bottom-16 -z-10 size-48 text-[#9e7d5b]/25 motion-safe:animate-seal sm:right-3 sm:-bottom-8 sm:size-56"><circle cx="90" cy="90" r="68" fill="none" stroke="currentColor"/><circle cx="90" cy="90" r="58" fill="none" stroke="currentColor" strokeDasharray="2 4"/><path d="m90 8 13 69 69 13-69 13-13 69-13-69L8 90l69-13Z M50 50l40 18 40-18-18 40 18 40-40-18-40 18 18-40Z" fill="none" stroke="currentColor"/><path d="m90 17 0 73 13-13Z" fill="currentColor"/></svg>
      <SectionIntro tag="Explore Ahmedabad" title="Nearby Guide" subtitle="Discover heritage, neighbourhood favourites and day trips around Ahmedabad."/>
    </div>
    <label className="relative block max-w-md"><span className="sr-only">Search places</span><span className="pointer-events-none absolute top-3 left-3 text-muted"><Icon name="search" size={18}/></span><input className={`${input} pl-10`} type="search" placeholder="Search places" value={q} onChange={e => setQ(e.target.value)}/></label>
    <div className="mt-4 flex flex-wrap gap-2" aria-label="Categories">{categories.map(c => <button key={c} aria-pressed={cat === c} className={cat === c ? primary : secondary} onClick={() => setCat(c)}>{c}</button>)}</div>
    <p className="my-5 text-sm text-muted" aria-live="polite">{results.length} places · Approximate distances from central Ahmedabad, not the farmhouse.</p>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{results.map(([n,c,d], i) => <article key={n} className={`${card} group flex flex-col items-start p-5 transition-[border-color,box-shadow,translate] duration-300 hover:border-[#d5baa4] hover:shadow-[0_12px_28px_#42331b12] motion-safe:animate-rise motion-safe:hover:-translate-y-1`} style={{ animationDelay: `${Math.min(i, 5) * 35}ms` }}>
      <div className="flex w-full items-start justify-between gap-3"><span className="rounded-full bg-[#f5e9de] px-2.5 py-1 text-xs font-bold text-clay">{c}</span><span className="grid size-9 place-items-center rounded-full bg-[#edf0e7] text-olive motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5"><Icon name="pin" size={17}/></span></div>
      <h2 className="mt-2 font-display text-2xl font-semibold">{n}</h2><p className="mt-1 mb-4 text-sm text-muted">Approx. {d} km</p><a className={`${secondary} mt-auto`} href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(n)}`} target="_blank" rel="noreferrer">Google Maps directions <Icon name="right" size={16}/></a>
    </article>)}</div>{!results.length && <p className="rounded-xl border border-line p-6">No matching places. Try another search or category.</p>}
  </main>
}
type Point = [number,number,number]
type Face = { points: Point[]; fill: string }
function box(x: number, y: number, w: number, d: number, h: number, colors: [string,string,string], z = 0): Face[] {
  const a: Point = [x,y,z], b: Point = [x+w,y,z], c: Point = [x+w,y+d,z], f: Point = [x,y+d,z]
  const top = ([u,v]: Point): Point => [u,v,z+h]
  return [{points:[a,b,top(b),top(a)],fill:colors[0]}, {points:[b,c,top(c),top(b)],fill:colors[1]}, {points:[c,f,top(f),top(c)],fill:colors[0]}, {points:[f,a,top(a),top(f)],fill:colors[1]}, {points:[top(a),top(b),top(c),top(f)],fill:colors[2]}]
}
const stone: [string,string,string] = ['#c3a784','#a48766','#e5cdae']
const gate: [string,string,string] = ['#75513a','#543c2e','#906a4e']
const roofA: Point = [-58,-22,50], roofB: Point = [58,-22,50], roofC: Point = [58,60,50], roofD: Point = [-58,60,50], ridgeA: Point = [-58,19,78], ridgeB: Point = [58,19,78]
const model: Face[] = [
  ...box(-112,-76,224,158,5,['#ba9b74','#a88864','#dfc8a7'],-5),
  ...box(-52,-16,104,70,50,['#e4ccaa','#bb9d7a','#ecdbc1']),
  {points:[roofA,roofB,ridgeB,ridgeA],fill:'#aa6244'}, {points:[roofD,roofC,ridgeB,ridgeA],fill:'#8e4c36'},
  {points:[roofA,roofD,ridgeA],fill:'#ceae8c'}, {points:[roofB,roofC,ridgeB],fill:'#c1a17c'},
  ...box(-105,-65,72,7,23,stone), ...box(33,-65,72,7,23,stone), ...box(-105,-58,7,123,23,stone), ...box(98,-58,7,123,23,stone), ...box(-105,65,210,7,23,stone),
  ...box(-33,-68,8,13,30,stone), ...box(25,-68,8,13,30,stone), ...box(-25,-64,24.5,4,21,gate), ...box(.5,-64,24.5,4,21,gate)
]
function Tour() {
  const [angle, setAngle] = useState(34)
  const frame = useRef<number | null>(null)
  const current = useRef(34)
  const destination = useRef(34)
  const normalized = (value: number) => ((value % 360) + 360) % 360
  useEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current) }, [])
  function applyAngle(value: number) {
    current.current = value
    setAngle(value)
  }
  function turn(target: number, animate = true) {
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = null
    destination.current = target
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      applyAngle(target)
      return
    }
    const start = current.current, since = performance.now()
    function step(now: number) {
      const progress = Math.min(1, (now - since) / 420)
      applyAngle(start + (target - start) * (1 - (1 - progress) ** 3))
      frame.current = progress === 1 ? null : requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }
  const radians = angle * Math.PI / 180, c = Math.cos(radians), s = Math.sin(radians)
  const rotate = ([x,y,z]: Point) => [x*c-y*s, x*s+y*c, z]
  const draw = model.map((face, i) => {
    const pts = face.points.map(rotate), depth = pts.reduce((sum,p) => sum + p[1],0)/pts.length
    return { ...face, depth: i < 5 ? 500 + (i === 4 ? -1 : depth * .001) : depth, screen: pts.map(([x,y,z]) => `${310+x*2},${204-y*.93-z*1.7}`).join(' ') }
  }).sort((a,b) => b.depth-a.depth)
  return <main className={`${wrap} py-11 sm:py-15`}><SectionIntro tag="Around the farmhouse" title="3D Tour" subtitle="Rotate the illustrative model to see the house, compound wall and gate."/>
    <div className={`${card} overflow-hidden motion-safe:animate-rise`}>
      <div className="relative isolate border-b border-line bg-[#eee4d4] bg-[radial-gradient(#967b5738_1px,transparent_1px)] bg-size-[22px_22px] px-2 pt-10 sm:p-6">
        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-[#dbc7af] bg-[#fff7eb] px-3 py-1.5 text-xs font-bold text-[#694e24] sm:top-5 sm:left-5"><Icon name="cube" size={15}/> Interactive model</span>
        <svg className="mx-auto block w-full max-w-3xl" viewBox="0 0 620 370" role="img" aria-label="Rotatable architectural model of a simple house, wall and gate"><ellipse cx="310" cy="268" rx="220" ry="48" fill="#b9a384" opacity=".25"/>{draw.map((face,i) => <polygon key={i} points={face.screen} fill={face.fill} stroke="#6e533a" strokeWidth=".65" strokeLinejoin="round"/>)}</svg>
      </div>
      <div className="flex flex-wrap items-end gap-2.5 p-4 sm:p-6">
        <button className={secondary} onClick={() => turn(destination.current - 30)}><Icon name="left" size={17}/>Rotate left</button><button className={secondary} onClick={() => turn(destination.current + 30)}>Rotate right<Icon name="next" size={17}/></button><button className={secondary} onClick={() => turn(current.current + normalized(34 - current.current + 180) - 180)}>Reset view</button>
        <label className="flex min-w-[140px] flex-1 flex-col text-sm font-bold sm:ml-3">View angle<input className="h-11 w-full max-w-xs accent-clay" type="range" min="0" max="359" step="1" value={Math.floor(normalized(angle))} onChange={e => turn(e.target.valueAsNumber, false)}/></label>
        <p className="basis-full text-sm text-muted sm:mt-2">Illustrative only. This model is not a measured representation of the property.</p>
      </div>
    </div>
  </main>
}
function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => { if (dialog?.open) dialog.close() }
  }, [])
  return <dialog ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); close() }} className="fixed inset-0 m-auto max-h-[90dvh] w-[min(92vw,520px)] overflow-auto rounded-2xl border border-line bg-[#fffdfa] p-5 text-ink shadow-xl backdrop:bg-[#26291e]/65 motion-safe:open:animate-rise motion-safe:[animation-duration:280ms] sm:p-6"><div className="mb-4 flex items-center justify-between gap-2"><h2 className="font-display text-2xl font-semibold">{title}</h2><button className={`${secondary} !w-11 !px-0`} aria-label="Close dialog" onClick={close}><Icon name="close"/></button></div>{children}</dialog>
}
function Assistant({ close, suggest, fill }: { close: () => void; suggest: () => string; fill: (g?: Partial<Guest>, date?: string) => void }) {
  const [message,setMessage] = useState(''), [chat,setChat] = useState<{question:string; answer:string; date?:string; details?:Partial<Guest>}[]>([])
  function respond(question: string) {
    if (!question.trim()) return
    const details: Partial<Guest> = {}
    const name = question.match(/(?:my name is|name:)\s+([^,;\n]+?)(?=\s+(?:email|phone)\b|[,;\n]|$)/i)?.[1]?.trim()
    const email = question.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0]
    const phone = question.match(/(?:phone|mobile)(?:\s+is|\s*:)?\s*(\+?\d[\d -]{7,}\d)/i)?.[1]
    if (name) details.name = name
    if (email) details.email = email
    if (phone) details.phone = phone
    const requestedDates = /\b(date|dates|free|availability|available)\b/i.test(question)
    const date = requestedDates ? suggest() : ''
    const answer = Object.keys(details).length ? 'I can copy these contact details into the booking form for you to review.' : requestedDates ? (date ? `${pretty(date)} is the next free check-in for one night in this preview. This is a suggestion, not a confirmation.` : 'There’s no free check-in within the current booking window.') : /confirm|approve/i.test(question) ? 'I can’t confirm or approve a booking. The owner makes that decision.' : 'I don’t have verified property notes available in this preview, so I can’t answer questions about the farmhouse itself. I can look up a free date or help fill in contact details.'
    setChat(v => [...v,{question,answer,date,details:Object.keys(details).length ? details : undefined}]); setMessage('')
  }
  return <Modal title="Ask 74, Vrindavan" close={close}><p className="text-sm leading-relaxed text-muted">Preview assistant · Try asking for free dates or share a name, email and phone to start filling the booking form.</p><div className="my-4 flex flex-wrap gap-2"><button className={secondary} onClick={() => respond('What dates are free?')}>Find free dates</button><button className={secondary} onClick={() => respond('Can you confirm a booking?')}>How do I get confirmed?</button></div><div className="grid max-h-[36dvh] gap-3 overflow-auto" aria-live="polite">{chat.map(({question,answer,date,details},i) => <div key={i} className="rounded-xl bg-paper p-3 text-sm leading-relaxed"><p className="font-bold">{question}</p><p className="mt-1 text-muted">{answer}</p>{(date || details) && <button className={`${secondary} mt-2`} onClick={() => fill(details,date)}>Use in booking form</button>}</div>)}</div><form className="mt-4 flex gap-2" onSubmit={e => {e.preventDefault(); respond(message)}}><input className={input} aria-label="Message for booking assistant" placeholder="Ask a question…" value={message} onChange={e => setMessage(e.target.value)}/><button className={primary}>Send</button></form></Modal>
}
function Owner({ data, update }: { data: State; update: (s: State) => void }) {
  const [login,setLogin] = useState(false), [pwd,setPwd] = useState(''), [error,setError] = useState('')
  const [filter,setFilter] = useState('All requests'), [q,setQ] = useState(''), [pick,setPick] = useState<string | null>(null)
  const [reason,setReason] = useState(''), [start,setStart] = useState(first), [end,setEnd] = useState(first), [notice,setNotice] = useState('')
  const query = new URLSearchParams(window.location.search)
  const review = data.requests.find(r => r.id === (pick ?? query.get('ref')))
  const [dismissed, setDismissed] = useState(false)
  const [emailId, setEmailId] = useState('')
  const emailRequest = data.requests.find(r => r.id === emailId)
  const flagged = (r: Request) => {
    const back = data.requests.some(x => x.id !== r.id && x.status === 'Booked' && (x.end === r.start || r.end === x.start)) || data.blocks.some(d => nextKey(d) === r.start || r.end === d)
    return `${r.start === first ? '[Arriving today] ' : ''}${back ? '[Check: back-to-back] ' : ''}`
  }
  function decide(status: Status) {
    if (!review || review.status !== 'Requested') return
    if (status === 'Declined' && !reason.trim()) { setNotice('Enter a reason before declining.'); return }
    if (status === 'Booked' && nightsOf(review.start, review.end).some(d => data.blocks.includes(d) || data.requests.some(r => r.status === 'Booked' && d >= r.start && d < r.end))) { setNotice('These dates overlap a booking or family block.'); return }
    update({...data,requests:data.requests.map(r => r.id === review.id ? {...r,status,reason:status === 'Declined' ? reason.trim() : undefined} : r)})
    setPick(null); setDismissed(true); setNotice(`${review.id} ${status === 'Booked' ? 'approved' : 'declined'} in this preview.`)
  }
  if (!login) return <main className={`${wrap} py-14`}><form className={`${card} mx-auto grid max-w-md gap-4 p-7`} onSubmit={e => {e.preventDefault(); if (pwd === 'vrindavan') { setLogin(true); setError('') } else setError('That does not match the demo password.')}}><Icon name="lock" size={25}/><h1 className={heading}>Owner area</h1><p className="text-sm leading-relaxed text-muted">Preview access only. Use the demo password <strong>vrindavan</strong>. This is not a secure sign-in.</p><Field label="Password"><input className={input} type="password" required value={pwd} onChange={e => setPwd(e.target.value)}/></Field>{error && <p role="alert" className="text-sm text-clay">{error}</p>}<button className={primary}>Sign in to preview</button></form></main>
  const results = data.requests.filter(r => (filter === 'All requests' || r.status === filter) && `${r.id} ${r.name} ${r.email}`.toLowerCase().includes(q.trim().toLowerCase()))
  return <main className={`${wrap} py-10`}><SectionIntro tag="Owner area" title="Booking dashboard" subtitle="Review requests and reserve dates for family. Changes stay in this browser tab."/><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{['Requested','Booked','Declined','Blocked nights'].map(stat => <section key={stat} className={`${card} p-4 sm:p-5`}><h2 className="text-sm font-bold text-muted">{stat}</h2><p className="mt-2 font-display text-3xl">{stat === 'Blocked nights' ? data.blocks.length : data.requests.filter(r => r.status === stat).length}</p></section>)}</div>
    <div className="mt-6 grid gap-5 lg:grid-cols-[1.6fr_1fr]"><section className={`${card} p-5`}><h2 className="font-display text-2xl font-semibold">Requests</h2><div className="my-4 grid gap-2 sm:grid-cols-[1fr_auto]"><input className={input} type="search" aria-label="Search requests" placeholder="Search name, email or reference" value={q} onChange={e => setQ(e.target.value)}/><select className={input} aria-label="Filter requests" value={filter} onChange={e => setFilter(e.target.value)}>{['All requests','Requested','Booked','Declined'].map(s => <option key={s}>{s}</option>)}</select></div><div className="divide-y divide-line">{results.map(r => <article key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-bold">{r.name} <span className="text-sm font-medium text-muted">· {r.id}</span></p><p className="text-sm text-muted">{pretty(r.start)} – {pretty(r.end)}</p><p className="text-sm text-clay">{flagged(r)}{r.status}</p></div><div className="flex flex-wrap gap-2">{r.status === 'Requested' && <button className={secondary} onClick={() => setEmailId(r.id)}><Icon name="mail" size={16}/>Email preview</button>}<button className={secondary} onClick={() => {setPick(r.id); setDismissed(false); setReason(''); setNotice('')}}>Review</button></div></article>)}{!results.length && <p className="py-3 text-sm text-muted">No requests match.</p>}</div></section>
    <section className={`${card} self-start p-5`}><h2 className="font-display text-2xl font-semibold">Block family dates</h2><p className="mt-2 text-sm text-muted">Blocked dates appear as booked on the guest calendar.</p><form className="mt-4 grid gap-3" onSubmit={e => { e.preventDefault(); if (end < start) { setNotice('Choose a last night on or after the first night.'); return } const dates = nightsOf(start,nextKey(end)); if (dates.some(d => data.requests.some(r => r.status === 'Booked' && d >= r.start && d < r.end))) { setNotice('This range overlaps a confirmed stay.'); return } update({...data,blocks:[...new Set([...data.blocks,...dates])].sort()}); setNotice('Family dates blocked.') }}><Field label="First night"><input className={input} type="date" min={first} max={last} required value={start} onChange={e => setStart(e.target.value)}/></Field><Field label="Last night (inclusive)"><input className={input} type="date" min={start} max={last} required value={end} onChange={e => setEnd(e.target.value)}/></Field><button className={primary}>Block dates</button></form>{data.blocks.length > 0 && <ul className="mt-4 divide-y divide-line">{data.blocks.map(d => <li className="flex items-center justify-between gap-2 text-sm" key={d}>{pretty(d)}<button className="min-h-11 px-2 font-bold text-clay" onClick={() => { update({...data,blocks:data.blocks.filter(x => x !== d)}); setNotice('Date unblocked.') }}>Unblock</button></li>)}</ul>}</section></div>
    {notice && <p role="status" className="mt-4 rounded-lg bg-[#f5e9de] p-3 text-sm text-clay">{notice}</p>}
    {emailRequest && <Modal title="Owner email preview" close={() => setEmailId('')}><p className="text-sm text-muted">Sample notification · No email was sent.</p><p className="mt-3 font-bold">{flagged(emailRequest)}New stay request · {emailRequest.id}</p><p className="mt-2 text-sm text-muted">{emailRequest.name} requested a stay from {pretty(emailRequest.start)} to {pretty(emailRequest.end)}.</p><div className="mt-4 flex flex-wrap gap-2">{['Approve', 'Reject'].map((label,i) => <a className={i ? secondary : primary} key={label} href={`/admin/review?ref=${encodeURIComponent(emailRequest.id)}`} onClick={e => {if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {e.preventDefault(); setEmailId(''); setPick(emailRequest.id); setDismissed(false); setNotice(''); setReason('')}}}>{label}</a>)}</div><p className="mt-3 text-sm text-muted">Both links open the review. A decision requires a separate action there.</p></Modal>}
    {review && !dismissed && <Modal title={`Review ${review.id}`} close={() => {setPick(null);setDismissed(true);setNotice('')}}><p className="text-sm font-bold text-clay">{flagged(review)}{review.status}</p><p className="mt-2 font-bold">{review.name}</p><p className="text-sm text-muted">{review.email} · {review.phone}</p><p className="my-3 text-sm">{pretty(review.start)} – {pretty(review.end)} · {review.guests.length} guest(s): {review.guests.join(', ')}</p>{review.reason && <p className="text-sm">Guest message: {review.reason}</p>}{review.status === 'Requested' && <><p className="mb-3 flex gap-2 text-sm text-muted"><Icon name="info" size={17}/>Opening a review link never approves or rejects a request.</p><Field label="Decline reason"><textarea className={input} rows={3} placeholder="For example, family function" value={reason} onChange={e => setReason(e.target.value)}/></Field><button disabled={!reason.trim()} className={`${secondary} mt-2 disabled:opacity-60`} onClick={() => setReason(`Thank you for requesting a stay at 74, Vrindavan. We’re sorry we can’t host you on these dates. Reason: ${reason.trim().replace(/[.!?]+$/, '')}. We’d be happy to consider a request for another date.`)}><Icon name="spark" size={17}/>Polish with AI (preview)</button>{notice && <p role="status" className="mt-3 text-sm text-clay">{notice}</p>}<div className="mt-4 flex flex-wrap gap-2"><button className={primary} onClick={() => decide('Booked')}>Approve request</button><button className={secondary} onClick={() => decide('Declined')}>Reject request</button></div></>}</Modal>}
  </main>
}
function Footer() {
  return <footer className="border-t border-line bg-[#f1ebdf]"><div className={`${wrap} flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5`}><Logo/><p className="text-sm text-muted">Private farmhouse · Interactive preview · No emails sent</p><a href="/admin" className="flex min-h-11 items-center gap-2 text-sm font-bold text-muted hover:text-clay"><Icon name="lock" size={16}/>Owner area</a></div></footer>
}
export default function App() {
  const [screen,setScreen] = useState(path), [data,setData] = useState(initial)
  const [start,setStart] = useState(''), [end,setEnd] = useState(''), [month,setMonth] = useState(monthStart(today))
  const [guest,setGuest] = useState<Guest>(emptyGuest), [message,setMessage] = useState(''), [ask,setAsk] = useState(false)
  const [sent,setSent] = useState<Request | null>(null)
  useEffect(() => { try {sessionStorage.setItem('vrindavan-demo-v1',JSON.stringify(data))} catch { /* state still works in memory */ } },[data])
  useEffect(() => { const change = () => setScreen(path()); window.addEventListener('popstate',change); return () => window.removeEventListener('popstate',change) },[])
  function status(d: string): keyof typeof tones {
    if (d < first || d > last) return 'Unavailable'
    if (data.blocks.includes(d) || data.requests.some(r => r.status === 'Booked' && d >= r.start && d < r.end)) return 'Booked'
    return data.requests.some(r => r.status === 'Requested' && d >= r.start && d < r.end) ? 'Requested' : 'Free'
  }
  const nextDate = Array.from({length:91},(_,i) => dateKey(add(today,i))).find(d => status(d) === 'Free') || ''
  function select(d: string) {
    setMessage('')
    if (start && !end && d > start) {
      const n = nightsBetween(start,d)
      if (n > 2 || !nightsOf(start,d).every(x => status(x) === 'Free')) { setMessage('Choose a check-out 1 or 2 nights after check-in, with all nights free.'); return }
      setEnd(d)
    } else if (status(d) === 'Free') {setStart(d); setEnd('')}
  }
  function send(e: FormEvent) {
    e.preventDefault()
    if (!start || !end || nightsBetween(start,end) > 2 || !nightsOf(start,end).every(d => status(d) === 'Free')) { setMessage('Please select one or two available nights.'); return }
    if (!guest.name.trim() || !guest.phone.trim() || guest.guests.some((g,i) => !(g || (i === 0 ? guest.name : '')).trim())) return
    const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
    let id: string
    do { id = 'VR-' + Array.from(crypto.getRandomValues(new Uint8Array(5)), v => alphabet[v % alphabet.length]).join('') } while (data.requests.some(r => r.id === id))
    const request: Request = { ...guest, guests:guest.guests.map((g,i) => (g || (i===0 ? guest.name : '')).trim()), id, start, end, status:'Requested' }
    setData({...data,requests:[request,...data.requests]}); setSent(request); setStart(''); setEnd(''); setGuest(emptyGuest); window.scrollTo(0,0)
  }
  function fill(details?: Partial<Guest>, date?: string) {
    if (screen !== '/') { window.history.pushState({},'','/'); setScreen('/') }
    setAsk(false); setSent(null); setMessage('')
    if (details) setGuest(v => ({ ...v, ...details }))
    if (date && status(date) === 'Free') { setStart(date); setEnd(nextKey(date)); setMonth(monthStart(fromKey(date))) }
    requestAnimationFrame(() => { const section = document.getElementById('booking'); section?.focus({preventScroll:true}); section?.scrollIntoView() })
  }
  return <div className="flex min-h-screen flex-col"><Header screen={screen} ask={() => setAsk(true)}/><div className="grow">
    {screen === '/nearby' ? <Nearby/> : screen === '/tour' ? <Tour/> : screen.startsWith('/admin') ? <Owner data={data} update={setData}/> : sent ? <Sent request={sent} back={() => setSent(null)}/> : <main><Hero/><VisitLinks nextDate={nextDate}/><section id="booking" tabIndex={-1} className={`${wrap} scroll-mt-4 pt-9 pb-14 sm:pt-10`}><div className="flex flex-wrap items-end justify-between gap-x-5"><SectionIntro tag="Plan your visit" title="Book your stay" subtitle="Select your dates and send a request for the owner to review."/><div className="mb-6 flex items-center gap-2 rounded-lg border border-[#e5dbca] bg-[#f1ebdf] px-3 py-2 text-sm font-medium text-muted sm:mb-8"><Icon name="info" size={17}/>Up to 2 nights · Book up to 90 days ahead</div></div>{message && <p role="status" className="mb-4 rounded-lg border border-line bg-[#f5e9de] p-3 text-sm text-clay">{message}</p>}<div className="grid gap-5 lg:grid-cols-[1.15fr_1fr] lg:gap-6"><Calendar state={status} start={start} end={end} select={select} month={month} setMonth={setMonth}/><BookingForm start={start} end={end} guest={guest} setGuest={setGuest} send={send} reset={() => {setStart('');setEnd('');setMessage('')}}/></div></section></main>}
  </div><Footer/>{ask && <Assistant close={() => setAsk(false)} suggest={() => nextDate} fill={fill}/>}</div>
}
