import { CalendarDays, DoorOpen, KeyRound, Map as MapIcon, MapPinned, SquareArrowOutUpRight } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useT } from '../lib/i18n'
import Concierge, { AskButton } from './Concierge'
import LanguageSwitcher from './LanguageSwitcher'
import ShareWhatsApp from './ShareWhatsApp'
import { Badge, cx } from './ui'

export const NAV = [
  { to: '/', key: 'nav_book', icon: CalendarDays, end: true },
  { to: '/map', key: 'nav_map', icon: MapIcon },
  { to: '/house', key: 'nav_house', icon: DoorOpen },
  { to: '/nearby', key: 'nav_nearby', icon: MapPinned },
]

const STRINGS = {
  en: {
    nav_book: 'Book a Stay', nav_map: '3D Map', nav_house: 'House Tour', nav_nearby: 'Nearby Guide',
    subtitle: 'Farmhouse · Ahmedabad', home: '74, Vrindavan home', skip: 'Skip to content',
    owner: 'Owner', owner_area: 'Owner area', main: 'Main', footer: 'Footer',
    tagline: 'a family farmhouse near Ahmedabad, shared with the people we love',
    my_booking: 'My booking', share: 'Share',
    share_text: 'Book a stay at 74, Vrindavan, our family farmhouse near Ahmedabad: {url}/',
  },
  hi: {
    nav_book: 'बुकिंग', nav_map: '3D मैप', nav_house: 'घर का टूर', nav_nearby: 'आस-पास घूमें',
    subtitle: 'फ़ार्महाउस · अहमदाबाद', home: '74, Vrindavan होम', skip: 'मुख्य सामग्री पर जाएँ',
    owner: 'मालिक', owner_area: 'मालिक का पेज', main: 'मुख्य', footer: 'फ़ुटर',
    tagline: 'अहमदाबाद के पास एक पारिवारिक फ़ार्महाउस, अपनों के साथ बाँटने के लिए',
    my_booking: 'मेरी बुकिंग', share: 'शेयर करें',
    share_text: '74, Vrindavan में ठहरने के लिए बुक करें, अहमदाबाद के पास हमारा पारिवारिक फ़ार्महाउस: {url}/',
  },
  gu: {
    nav_book: 'બુકિંગ', nav_map: '3D નકશો', nav_house: 'ઘરની ટૂર', nav_nearby: 'આસપાસ ફરો',
    subtitle: 'ફાર્મહાઉસ · અમદાવાદ', home: '74, Vrindavan હોમ', skip: 'મુખ્ય સામગ્રી પર જાઓ',
    owner: 'માલિક', owner_area: 'માલિકનું પેજ', main: 'મુખ્ય', footer: 'ફૂટર',
    tagline: 'અમદાવાદ નજીક એક પારિવારિક ફાર્મહાઉસ, આપણા સ્વજનો સાથે વહેંચવા માટે',
    my_booking: 'મારું બુકિંગ', share: 'શેર કરો',
    share_text: '74, Vrindavanમાં રોકાણ બુક કરો, અમદાવાદ નજીક અમારું પારિવારિક ફાર્મહાઉસ: {url}/',
  },
}

export function LogoMark({ className = 'h-9 w-9 sm:h-10 sm:w-10' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" fill="#98452e" />
      <path d="M7.5 15.5 16 8.75l8.5 6.75" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10.25 14.25v8.5h11.5v-8.5" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      <path d="M14.4 22.75v-4.25h3.2v4.25" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="24.25" cy="8.25" r="2.1" fill="#f5c4a0" />
    </svg>
  )
}

export function Logo({ subtitle }) {
  const t = useT(STRINGS)
  return (
    <Link to="/" className="group inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg min-[400px]:gap-2.5" aria-label={t('home')}>
      <LogoMark />
      <span className="leading-none">
        <span className="block whitespace-nowrap font-display text-[18px] font-semibold leading-none tracking-[-.035em] text-ink min-[400px]:text-[20px] sm:text-[23px]">74, Vrindavan</span>
        {subtitle && <span className="mt-1 block text-[11px] font-medium text-ink-subtle">{subtitle}</span>}
      </span>
    </Link>
  )
}

const isOwnerPath = (p) => p.startsWith('/admin') || p.startsWith('/review')

function DesktopNav() {
  const t = useT(STRINGS)
  return (
    <nav aria-label={t('main')} className="hidden items-center gap-4 lg:flex xl:gap-7">
      {NAV.map(({ to, key, end, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cx(
              'relative flex h-11 items-center gap-2 rounded-md px-1.5 text-sm font-bold transition-colors after:absolute after:inset-x-2 after:bottom-1 after:h-0.5 after:origin-left after:rounded-full after:bg-forest-700 motion-safe:after:transition-transform',
              isActive ? 'text-forest-700 after:scale-x-100' : 'text-ink-muted after:scale-x-0 hover:text-forest-700 hover:after:scale-x-100',
            )
          }
        >
          <Icon aria-hidden className="h-[17px] w-[17px]" />
          {t(key)}
        </NavLink>
      ))}
    </nav>
  )
}

function MobileTabBar() {
  const t = useT(STRINGS)
  return (
    <nav
      aria-label={t('main')}
      className="glass fixed inset-x-0 bottom-0 z-40 border-t border-line/70 pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {NAV.map(({ to, key, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cx(
                  'flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                  isActive ? 'text-forest-700' : 'text-ink-subtle hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className={cx('grid h-7 w-12 place-items-center rounded-full transition-colors', isActive && 'bg-forest-50')}>
                    <Icon aria-hidden className="h-[18px] w-[18px]" />
                  </span>
                  <span className="max-w-full truncate px-1">{t(key)}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function Footer({ owner }) {
  const t = useT(STRINGS)
  return (
    <footer className="mt-20 border-t border-line bg-sand-100">
      <div className="container-page flex flex-col gap-4 py-8 text-sm text-ink-subtle sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <LogoMark className="h-6 w-6" />
          <p>
            <span className="font-medium text-ink-muted">74, Vrindavan</span> · {owner ? 'a family farmhouse near Ahmedabad, shared with the people we love' : t('tagline')}
          </p>
        </div>
        {!owner && (
          <nav aria-label={t('footer')} className="flex flex-wrap items-center gap-x-5 lg:gap-y-2">
            {NAV.map(({ to, key }) => (
              <Link key={to} to={to} className="inline-flex min-h-11 items-center hover:text-ink lg:min-h-0">
                {t(key)}
              </Link>
            ))}
            <Link to="/my-booking" className="inline-flex min-h-11 items-center hover:text-ink lg:min-h-0">
              {t('my_booking')}
            </Link>
            <Link to="/admin" className="inline-flex min-h-11 items-center gap-1.5 font-bold lg:min-h-0 text-ink-muted hover:text-forest-700">
              <KeyRound aria-hidden className="h-4 w-4" />
              {t('owner_area')}
            </Link>
            <ShareWhatsApp
              variant="link"
              label={t('share')}
              text={t('share_text', { url: typeof window !== 'undefined' ? window.location.origin : '' })}
            />
          </nav>
        )}
      </div>
    </footer>
  )
}

/** The owner's way in: an icon button on phones, a dark pill with a key on wider screens. */
function OwnerButton() {
  const t = useT(STRINGS)
  return (
    <Link
      to="/admin"
      aria-label={t('owner_area')}
      title={t('owner_area')}
      className="group relative inline-flex h-11 w-11 shrink-0 items-center justify-center gap-2 overflow-hidden rounded-full bg-olive-800 text-sm font-bold text-white shadow-[0_6px_16px_-8px_rgb(38_47_34/0.7)] ring-1 ring-olive-900/20 transition-all duration-200 hover:-translate-y-px hover:bg-olive-900 hover:shadow-[0_10px_22px_-10px_rgb(38_47_34/0.8)] focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-y-0 sm:w-auto sm:pl-3 sm:pr-4"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-white/15 opacity-0 transition-all duration-500 group-hover:left-[120%] group-hover:opacity-100 motion-reduce:hidden"
      />
      <span className="grid h-7 w-7 place-items-center rounded-full bg-white/12 ring-1 ring-white/20">
        <KeyRound aria-hidden className="h-4 w-4 text-marigold-200 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-rotate-45" />
      </span>
      <span className="hidden sm:inline">{t('owner')}</span>
    </Link>
  )
}

export function Layout({ children }) {
  const { pathname } = useLocation()
  const owner = isOwnerPath(pathname)
  const t = useT(STRINGS)

  return (
    <div className={cx('relative flex min-h-dvh flex-col', !owner && 'pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0')}>
      <a
        href="#main"
        className="sr-only z-[80] rounded-lg bg-surface px-4 py-2 text-sm font-medium text-ink shadow-md focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
      >
        {t('skip')}
      </a>

      <header className="glass sticky top-0 z-40 border-b border-line/70 shadow-[0_6px_24px_-18px_rgb(66_51_27/0.45)]">
        <div className="container-page flex h-[74px] items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Logo subtitle={owner ? 'Owner area' : undefined} />
            {owner && (
              <span className="hidden sm:inline-flex">
                <Badge tone="dark">Owner</Badge>
              </span>
            )}
          </div>

          {!owner && <DesktopNav />}

          {owner ? (
            <Link
              to="/"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium text-ink-muted transition-colors hover:bg-sand-100 hover:text-ink"
            >
              View site <SquareArrowOutUpRight aria-hidden className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <div className="flex items-center gap-1 sm:gap-1.5">
              <LanguageSwitcher />
              <AskButton />
              <OwnerButton />
            </div>
          )}
        </div>
      </header>

      <div className="flex-1">{children}</div>

      <Footer owner={owner} />

      {!owner && <MobileTabBar />}
      {!owner && <Concierge />}
    </div>
  )
}
