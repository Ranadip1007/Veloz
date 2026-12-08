import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { ArrowUpRight, ChefHat, Coins, Home, ShieldCheck, Timer, Leaf, MapPin, Menu as MenuIcon, Moon, Receipt, Salad, Search, ShoppingBag, Sun, Tag, User as UserIcon, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { money } from '../lib/api';
import { useEta } from './ui';
import { Mark, Wordmark } from './Logo';

function VegSwitch({ big = false }: { big?: boolean }) {
  const { vegMode, toggleVeg } = useApp();
  return (
    <button role="switch" aria-checked={vegMode} aria-label="Veg Mode" onClick={toggleVeg} className={`flex items-center gap-2 rounded-full border-2 py-1 pl-3 pr-1 text-xs font-extrabold transition ${vegMode ? 'border-forest bg-forest/10' : 'border-line bg-surface'} ${big ? 'py-2 pl-4 pr-2 text-sm' : ''}`}>
      <span className={vegMode ? 'text-forest dark:text-kiwi' : 'text-muted'}>VEG</span>
      <span className={`flex h-5 w-9 items-center rounded-full p-0.5 transition ${vegMode ? 'justify-end bg-forest' : 'bg-line'}`}>
        <motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 30 }} className="grid h-4 w-4 place-items-center rounded-full bg-cream text-forest"><Leaf size={10} /></motion.span>
      </span>
    </button>
  );
}

function ThemeButton() {
  const { dark, toggleDark } = useApp();
  return (
    <button onClick={toggleDark} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} className="grid h-10 w-10 place-items-center rounded-full transition hover:bg-raised">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={String(dark)} className="block" initial={{ rotate: -90, scale: 0.4, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} exit={{ rotate: 90, scale: 0.4, opacity: 0 }} transition={{ duration: 0.2 }}>
          {dark ? <Sun size={20} className="text-sun" /> : <Moon size={20} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

const links = [['/', 'Menu'], ['/healthy', 'Healthy'], ['/offers', 'Offers'], ['/orders', 'Orders']] as const;

/* Full-screen menu for phones and tablets, laid out as colour blocks from the palette. */
const TILES = [
  ['/', 'Menu', 'bg-sun text-tomato', 'Everything we cook'],
  ['/healthy', 'Healthy', 'bg-kiwi text-cream', 'Eat well, no maths'],
  ['/offers', 'Offers', 'bg-carrot text-sun', 'Coupons and coins'],
  ['/orders', 'Orders', 'bg-tomato text-sun', 'Track and reorder'],
] as const;

function MenuSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, setAuthOpen } = useApp();
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey); };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-[60] flex flex-col bg-cream text-night lg:hidden"
          initial={{ clipPath: 'circle(0% at calc(100% - 2.5rem) 2.5rem)' }} animate={{ clipPath: 'circle(150% at calc(100% - 2.5rem) 2.5rem)' }} exit={{ clipPath: 'circle(0% at calc(100% - 2.5rem) 2.5rem)' }}
          transition={{ duration: 0.55, ease: [0.76, 0, 0.24, 1] }}>
          <div className="flex items-center justify-between px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
            <Link to="/" onClick={onClose} className="flex items-center gap-2"><Mark className="h-10 w-10" /><Wordmark className="text-lg" /></Link>
            <button onClick={onClose} aria-label="Close menu" className="grid h-11 w-11 place-items-center rounded-full border-2 border-night bg-sun"><X size={20} /></button>
          </div>
          <nav className="grid flex-1 grid-cols-2 gap-2 px-2 sm:gap-3 sm:px-3">
            {TILES.map(([to, label, cls, sub], i) => (
              <motion.div key={to} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 + i * 0.07, type: 'spring', stiffness: 260, damping: 22 }} className={i === 0 ? 'row-span-2' : i === 3 ? 'col-span-2 sm:col-span-1' : ''}>
                <NavLink to={to} onClick={onClose} className={`group relative flex h-full min-h-[7.5rem] flex-col justify-end overflow-hidden rounded-[1.75rem] p-4 sm:p-6 ${cls}`}>
                  <ArrowUpRight className="absolute right-4 top-4 transition duration-300 group-hover:rotate-45" />
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] opacity-80">{sub}</span>
                  <span className="font-poster text-5xl uppercase leading-none sm:text-7xl">{label}</span>
                </NavLink>
              </motion.div>
            ))}
          </nav>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 }} className="m-2 flex flex-wrap items-center gap-2 rounded-[1.75rem] bg-forest p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] text-cream sm:m-3">
            <span className="dark mr-auto flex items-center gap-1 rounded-full bg-cream/10"><VegSwitch /><ThemeButton /></span>
            {user
              ? <Link to="/profile" onClick={onClose} className="btn-sun !py-2">{user.name.split(' ')[0]}'s profile</Link>
              : <button onClick={() => { onClose(); setAuthOpen(true); }} className="btn-sun !py-2">Sign in</button>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Navbar() {
  const { totals, setCartOpen, user, setAuthOpen, setSearchOpen } = useApp();
  const eta = useEta();
  const { pathname } = useLocation();
  const { scrollY, scrollYProgress } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 24));
  useEffect(() => setMenuOpen(false), [pathname]);
  const address = user?.addresses[0];
  return (
    <>
      <header className={`sticky top-0 z-40 w-full border-b-2 transition-[background-color,border-color,box-shadow] duration-500 ${scrolled ? 'border-ink bg-surface/90 shadow-block-sm backdrop-blur-xl' : 'border-line bg-surface/80 backdrop-blur-md'}`}>
        <motion.div aria-hidden style={{ scaleX: scrollYProgress }} className="absolute inset-x-0 -bottom-[2px] h-[3px] origin-left bg-gradient-to-r from-sun via-carrot to-tomato" />
        <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center gap-1.5 px-3 sm:gap-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="Veloz home">
            <Mark round className="h-10 w-10" />
            <span className="hidden pr-1 xl:block"><Wordmark className="text-lg" /></span>
          </Link>
          <Link to={user ? '/profile' : '/'} className="min-w-0 leading-tight">
            <span className="flex items-center gap-1 whitespace-nowrap text-sm font-extrabold"><MapPin size={13} className="shrink-0 text-brand" />{eta} min</span>
            <span className="block max-w-[5.5rem] truncate text-[11px] text-muted xs:max-w-[8rem] sm:max-w-[12rem] lg:max-w-[8rem] xl:max-w-[12rem]">{address ? `${address.tag}: ${address.line}` : 'Kolkata'}</span>
          </Link>

          <nav className="mx-auto hidden h-10 shrink-0 items-center gap-0.5 rounded-full bg-raised/70 p-0.5 lg:flex">
            {links.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `relative flex h-9 items-center rounded-full px-4 text-sm font-extrabold transition-colors xl:px-5 ${isActive ? 'text-night' : 'text-muted hover:text-ink'}`}>
                {({ isActive }) => <>{isActive && <motion.span layoutId="nav-pill" transition={{ type: 'spring', stiffness: 420, damping: 32 }} className="absolute inset-0 rounded-full border-2 border-night bg-sun" />}<span className="relative">{label}</span></>}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1.5 lg:ml-0">
            <button onClick={() => setSearchOpen(true)} aria-label="Search" title="Search (Ctrl+K)" className="group flex h-10 items-center gap-2 rounded-full px-2.5 transition hover:bg-raised md:border-2 md:border-line md:pr-3">
              <Search size={19} className="transition group-hover:rotate-12 group-hover:text-brand" />
              <span className="hidden text-xs font-bold text-muted md:inline lg:hidden xl:inline">Search</span>
              <kbd className="hidden rounded-md bg-raised px-1.5 text-[10px] font-bold text-muted xl:inline">Ctrl K</kbd>
            </button>
            <span className="hidden sm:block"><VegSwitch /></span>
            <span className="hidden sm:block"><ThemeButton /></span>
            {user
              ? <Link to="/profile" aria-label="Profile" className="hidden h-10 w-10 place-items-center rounded-full border-2 border-ink bg-sun font-poster text-lg text-night transition hover:rotate-6 lg:grid">{user.name[0].toUpperCase()}</Link>
              : <button onClick={() => setAuthOpen(true)} className="btn-ghost hidden h-10 !px-4 !py-0 lg:inline-flex">Sign in</button>}
            <motion.button id="cart-button" whileTap={{ scale: 0.88 }} onClick={() => setCartOpen(true)} aria-label={`Cart, ${totals.count} items`} className="relative flex h-10 items-center gap-2 rounded-full bg-ink px-3 text-bg transition hover:bg-brand hover:text-white">
              <ShoppingBag size={19} />
              {totals.count > 0 && <span className="hidden text-xs font-extrabold sm:inline">{money(totals.subtotal)}</span>}
              {totals.count > 0 && <motion.span key={totals.count} initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 15 }} className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full border-2 border-surface bg-tomato px-1 text-[10px] font-extrabold text-white">{totals.count}</motion.span>}
            </motion.button>
            <button onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen} className="grid h-10 w-10 place-items-center rounded-full bg-sun text-night transition hover:rotate-90 lg:hidden"><MenuIcon size={19} /></button>
          </div>
        </div>
      </header>
      <MenuSheet open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}

export function MobileNav() {
  const { totals, setCartOpen, user, setAuthOpen } = useApp();
  const { pathname } = useLocation();
  const items = [['/', 'Menu', Home], ['/healthy', 'Healthy', Salad], ['/offers', 'Offers', Tag], ['/orders', 'Orders', Receipt]] as const;
  const tab = ({ isActive }: { isActive: boolean }) => `relative flex flex-col items-center gap-0.5 py-2 text-[10px] font-extrabold uppercase tracking-wide transition-colors ${isActive ? 'text-night' : 'text-muted'}`;
  const Pill = ({ show }: { show: boolean }) => show ? <motion.span layoutId="tab-pill" transition={{ type: 'spring', stiffness: 420, damping: 32 }} className="absolute inset-x-1 inset-y-1 -z-10 rounded-2xl bg-sun" /> : null;
  return (
    <>
      <AnimatePresence>
        {totals.count > 0 && pathname !== '/checkout' && (
          <motion.button initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} onClick={() => setCartOpen(true)} className="btn-primary fixed inset-x-3 bottom-[calc(80px+env(safe-area-inset-bottom))] z-30 mx-auto max-w-lg !justify-between lg:hidden">
            <span>{totals.count} item{totals.count > 1 && 's'} · {money(totals.subtotal)}</span><span>View cart →</span>
          </motion.button>
        )}
      </AnimatePresence>
      <nav aria-label="Primary" className="fixed inset-x-2 bottom-[calc(.5rem+env(safe-area-inset-bottom))] z-30 mx-auto grid max-w-lg grid-cols-5 rounded-[1.4rem] border-2 border-ink bg-surface/95 p-1 shadow-block-sm backdrop-blur-xl lg:hidden">
        {items.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end={to === '/'} className={tab}>
            {({ isActive }) => <><Pill show={isActive} /><Icon size={19} strokeWidth={isActive ? 2.6 : 2} />{label}</>}
          </NavLink>
        ))}
        {user
          ? <NavLink to="/profile" className={tab}>{({ isActive }) => <><Pill show={isActive} /><UserIcon size={19} />Profile</>}</NavLink>
          : <button onClick={() => setAuthOpen(true)} className="flex flex-col items-center gap-0.5 py-2 text-[10px] font-extrabold uppercase tracking-wide text-muted"><UserIcon size={19} />Sign in</button>}
      </nav>
    </>
  );
}

const footerLinks = [['/', 'Menu'], ['/healthy', 'Healthy picks'], ['/offers', 'Offers'], ['/orders', 'Your orders']];
const zones = ['Park Street', 'Salt Lake', 'New Town', 'Ballygunge', 'Gariahat', 'Esplanade', 'Alipore', 'Behala'];
const trust = [
  [ChefHat, 'Cooked to order', 'Fresh from our kitchen'],
  [ShieldCheck, 'Secure payments', 'UPI, cards & cash'],
  [Timer, 'Fast delivery', 'Minutes, not hours'],
  [Coins, '5% back', 'In coins on every order'],
] as const;
const STRIPE =['bg-sun', 'bg-carrot', 'bg-tomato', 'bg-forest', 'bg-kiwi'];

export const Footer = () => (
  <footer className="relative mt-24 overflow-hidden bg-night pb-[calc(84px+env(safe-area-inset-bottom))] text-ivory lg:pb-0">
    <div aria-hidden className="flex h-3">{STRIPE.map((c) => <span key={c} className={`flex-1 ${c}`} />)}</div>
    <div aria-hidden className="pointer-events-none absolute -top-32 left-1/2 h-64 w-[60rem] -translate-x-1/2 rounded-full bg-sun/10 blur-3xl" />
    <div className="wrap relative grid gap-12 pb-10 pt-16 md:grid-cols-12">
      <div className="md:col-span-5">
        <div className="flex items-center gap-3"><Mark /><Wordmark className="text-xl" /></div>
        <p className="mt-5 max-w-sm font-poster text-4xl uppercase leading-[0.95] text-sun sm:text-5xl">Fine food, <span className="accent-serif text-cream">at the speed of</span> craving.</p>
        <p className="mt-4 flex items-center gap-2 text-sm text-ivory/60">
          <MapPin size={14} className="text-carrot" />Kitchen in Kolkata
        </p>
      </div>
      <nav aria-label="Footer" className="md:col-span-2">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-sun/80">Explore</p>
        <div className="mt-4 grid gap-3 text-sm font-bold text-ivory/70">
          {footerLinks.map(([to, label]) => <Link key={to} to={to} className="w-fit transition hover:translate-x-1 hover:text-sun">{label}</Link>)}
        </div>
      </nav>
      <div className="md:col-span-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-sun/80">Delivering across Kolkata</p>
          <span className="flex items-center gap-1.5 rounded-full bg-kiwi/15 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-kiwi">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-kiwi" />{zones.length} zones live
          </span>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2">
          {zones.map(z => (
            <li key={z} className="group flex items-center gap-1.5 rounded-full border-2 border-ivory/15 bg-ivory/[0.03] px-3 py-1 text-xs font-bold text-ivory/75 transition hover:-rotate-2 hover:border-sun hover:bg-sun hover:text-night">
              <MapPin size={11} className="text-carrot transition group-hover:text-night" />{z}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-ivory/50">Not on the list? We're expanding to new neighbourhoods soon.</p>

        <div className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {trust.map(([Icon, title, sub]) => (
            <div key={title} className="rounded-2xl border border-ivory/10 bg-ivory/[0.04] p-3 transition hover:border-sun/40 hover:bg-ivory/[0.07]">
              <Icon size={16} className="text-sun" />
              <p className="mt-2 text-xs font-extrabold text-ivory/90">{title}</p>
              <p className="text-[11px] leading-snug text-ivory/50">{sub}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
    <div className="wrap relative flex flex-col gap-2 border-t border-ivory/10 py-5 text-xs text-ivory/45 sm:flex-row sm:items-center sm:justify-between">
      <span>© {new Date().getFullYear()} Veloz · Made with love in the City of Joy</span>
      <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-kiwi" />Kitchen live · Kolkata, West Bengal</span>
    </div>
    {/* Drawn as SVG on its own GPU layer: the browser rasterises the giant word once and then only moves it,
        instead of re-drawing (and re-hinting) the glyph edges at every scroll step, which made the V shimmer. */}
    <svg aria-hidden viewBox="0 0 1000 350" preserveAspectRatio="xMidYMax meet" style={{ transform: 'translateZ(0)', willChange: 'transform', backfaceVisibility: 'hidden' }} className="pointer-events-none mx-auto block h-auto w-full max-w-[1800px] select-none px-2 text-sun/15">
      <defs>
        <linearGradient id="footer-o" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffc926" />
          <stop offset="100%" stopColor="#f96015" />
        </linearGradient>
      </defs>
      {/* V, E, L and Z stand on the bottom edge. The O is slightly smaller, sun-to-carrot, and floats centred
          on the other letters' height so it never touches the ground. */}
      <text x="500" y="350" textAnchor="middle" fontSize="360" fill="currentColor" textRendering="geometricPrecision" className="font-poster uppercase">
        VEL<tspan dy="-10" fontSize="340" fill="url(#footer-o)" fillOpacity="0.6">O</tspan><tspan dy="10">Z</tspan>
      </text>
    </svg>
  </footer>
);
