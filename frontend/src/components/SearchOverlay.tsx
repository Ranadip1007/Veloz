import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Clock, Search, SearchX, ShoppingBag, Sparkles, Star, TrendingUp, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { money, useFetch } from '../lib/api';
import type { Dish } from '../lib/types';
import { DishCard, Empty, Photo, QtyButton, Rail, VegMark } from './ui';

const RECENT_KEY = 'veloz-searches';
const TRENDING = ['Biryani', 'Ramen', 'Boba', 'Burrata', 'Coffee', 'Dosa'];
const HINTS = ['royal biryani', 'salmon uramaki', 'velvet cappuccino', 'molten brownie', 'protein bowl'];
const FILTERS: Record<string, [string, (d: Dish) => boolean]> = {
  fresh: ['New arrivals', (d) => d.isNewLaunch],
  nonveg: ['Non-veg', (d) => !d.isVeg],
  healthy: ['Healthy', (d) => d.isHealthy],
  budget: ['Under ₹150', (d) => d.price < 150],
  top: ['Rated 4.7+', (d) => d.rating >= 4.7],
};

const readRecent = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
  } catch {
    return [];
  }
};

function Highlight({ text, term }: { text: string; term: string }) {
  const at = term ? text.toLowerCase().indexOf(term) : -1;
  if (at < 0) return <>{text}</>;
  return <>{text.slice(0, at)}<mark className="bg-transparent text-brand">{text.slice(at, at + term.length)}</mark>{text.slice(at + term.length)}</>;
}

const Label = ({ children }: { children: string }) => <p className="eyebrow mb-4 mt-10">{children}</p>;

function Panel() {
  const { setSearchOpen, vegMode, openDish, setOpenDish, cartOpen, setCartOpen, totals } = useApp();
  const { data, loading, error } = useFetch<Dish[]>('/menu');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<string[]>([]);
  const [recent, setRecent] = useState(readRecent);
  const [hint, setHint] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    input.current?.focus();
    const id = setInterval(() => setHint((n) => (n + 1) % HINTS.length), 2200);
    return () => { clearInterval(id); previous?.focus(); };
  }, []);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [openDish, cartOpen]);

  useEffect(() => {
    // Escape closes the dish sheet or cart first, when one is open above the search.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !openDish && !cartOpen && setSearchOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openDish, cartOpen, setSearchOpen]);

  const remember = (term: string) => {
    const t = term.trim();
    if (t.length < 2) return;
    const next = [t, ...recent.filter((r) => r.toLowerCase() !== t.toLowerCase())].slice(0, 5);
    setRecent(next);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  };
  const pick = (term: string) => { setQuery(term); remember(term); };

  const menu = (data || []).filter((d) => !vegMode || d.isVeg);
  const active = filters.filter((f) => !(vegMode && f === 'nonveg'));
  const term = query.trim().toLowerCase();
  const searching = term.length > 0 || active.length > 0;
  const results = menu
    .filter((d) => `${d.name} ${d.category} ${d.description}`.toLowerCase().includes(term) && active.every((f) => FILTERS[f][1](d)))
    // Name matches first, then by rating.
    .sort((a, b) => Number(b.name.toLowerCase().includes(term)) - Number(a.name.toLowerCase().includes(term)) || b.rating - a.rating);
  const categories = [...new Set(menu.map((d) => d.category))];
  const fresh = menu.filter((d) => d.isNewLaunch && d.available).reverse();
  const popular = menu.filter((d) => d.bestseller && d.available).sort((a, b) => b.rating - a.rating).slice(0, 4);

  const row = (d: Dish, i: number) => (
    <motion.li key={d._id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }} className="card flex items-center gap-3 p-2.5 transition duration-300 hover:-translate-y-0.5 hover:shadow-soft">
      <button onClick={() => { remember(query); setOpenDish(d); }} className="group flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="shrink-0 overflow-hidden rounded-2xl"><Photo src={d.image} alt="" className="h-20 w-20 transition duration-500 group-hover:scale-110" /></span>
        <span className="min-w-0">
          <span className="line-clamp-2 font-display text-sm font-bold leading-snug"><Highlight text={d.name} term={term} /></span>
          <span className="mt-1 flex items-center gap-2 text-xs font-bold text-muted">
            <VegMark veg={d.isVeg} />
            <span className="flex items-center gap-1 text-gold"><Star size={11} fill="currentColor" />{d.rating}</span>
          </span>
          <span className="mt-1 flex items-center gap-2 text-sm font-extrabold">{money(d.price)}{d.isNewLaunch && <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[9px] uppercase tracking-widest text-brand">New</span>}</span>
        </span>
      </button>
      <div className="shrink-0 self-center"><QtyButton dish={d} /></div>
    </motion.li>
  );

  return (
    <motion.div
      role="dialog" aria-modal="true" aria-label="Search the menu"
      className="fixed inset-0 z-[45] overflow-y-auto overscroll-contain bg-bg"
      initial={{ opacity: 0, clipPath: 'circle(0% at 85% 4%)' }}
      animate={{ opacity: 1, clipPath: 'circle(160% at 85% 4%)' }}
      exit={{ opacity: 0, clipPath: 'circle(0% at 85% 4%)' }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="sticky top-0 z-10 border-b border-line bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <h2 className="truncate text-xl font-extrabold sm:text-3xl">What sounds <span className="accent-serif text-brand">good?</span></h2>
          <div className="flex shrink-0 items-center gap-2">
            {totals.count > 0 && (
              <motion.button initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} onClick={() => setCartOpen(true)} aria-label={`Cart, ${totals.count} items`} className="flex items-center gap-2 rounded-full bg-ink py-2 pl-3 pr-4 text-sm font-extrabold text-bg transition hover:scale-105">
                <ShoppingBag size={16} />{totals.count}<span className="hidden sm:inline">· {money(totals.subtotal)}</span>
              </motion.button>
            )}
            <button onClick={() => setSearchOpen(false)} aria-label="Close search" className="rounded-full border border-line bg-surface p-2.5 transition hover:rotate-90 hover:border-brand"><X size={18} /></button>
          </div>
        </div>
      </div>
      <div className="relative mx-auto max-w-4xl px-4 pb-16 pt-6 sm:px-6">

        <form onSubmit={(e) => { e.preventDefault(); remember(query); input.current?.blur(); }} className="rounded-full bg-gradient-to-r from-accent via-brand to-brand2 p-[1.5px] shadow-soft">
          <div className="flex items-center gap-3 rounded-full bg-surface px-5">
            <Search size={20} className="shrink-0 text-brand" />
            <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search" placeholder={`Try “${HINTS[hint]}”`} className="min-w-0 flex-1 bg-transparent py-4 font-display text-lg outline-none placeholder:text-muted focus-visible:outline-none" />
            {query && <button type="button" onClick={() => { setQuery(''); input.current?.focus(); }} aria-label="Clear search" className="rounded-full bg-raised p-1.5"><X size={14} /></button>}
          </div>
        </form>

        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto py-1">
          {Object.entries(FILTERS).filter(([id]) => !(vegMode && id === 'nonveg')).map(([id, [label]]) => (
            <button key={id} onClick={() => setFilters((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]))} aria-pressed={active.includes(id)} className={`chip ${active.includes(id) ? 'chip-on' : ''}`}>{label}</button>
          ))}
        </div>

        {loading ? <div className="mt-8 grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((n) => <div key={n} className="shimmer h-24 rounded-3xl" />)}</div>
          : !data ? <div className="mt-8"><Empty title="Couldn't load the menu">{error}</Empty></div>
          : searching ? (
            <>
              <p aria-live="polite" className="eyebrow mb-3 mt-8">{results.length} {results.length === 1 ? 'dish' : 'dishes'} found</p>
              {results.length
                ? <ul className="grid gap-3 sm:grid-cols-2">{results.map(row)}</ul>
                : <Empty icon={SearchX} title="Nothing matches yet">Try another word or remove a filter.</Empty>}
            </>
          ) : (
            <>
              {recent.length > 0 && (
                <>
                  <div className="flex items-end justify-between">
                    <Label>Recent</Label>
                    <button onClick={() => { setRecent([]); localStorage.removeItem(RECENT_KEY); }} className="mb-3 text-xs font-bold text-muted underline">Clear</button>
                  </div>
                  <div className="flex flex-wrap gap-2">{recent.map((r) => <button key={r} onClick={() => pick(r)} className="chip"><Clock size={14} className="text-muted" />{r}</button>)}</div>
                </>
              )}
              <Label>Trending now</Label>
              <div className="flex flex-wrap gap-2">
                {TRENDING.map((t) => <button key={t} onClick={() => pick(t)} className="chip"><TrendingUp size={14} className="text-brand" />{t}</button>)}
              </div>
              {fresh.length > 0 && (
                <>
                  <div className="mb-4 mt-10 flex items-end justify-between">
                    <div>
                      <p className="eyebrow flex items-center gap-1.5"><Sparkles size={12} />Fresh arrivals</p>
                      <p className="mt-1 font-display text-xl font-extrabold">New on the menu this week</p>
                    </div>
                    <button onClick={() => setFilters(['fresh'])} className="text-sm font-bold text-brand">See all</button>
                  </div>
                  <Rail>{fresh.map((d) => <div key={d._id} className="w-40 shrink-0 snap-start sm:w-48"><DishCard dish={d} /></div>)}</Rail>
                </>
              )}
              <Label>Browse by craving</Label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                {categories.map((c, i) => (
                  <motion.button key={c} onClick={() => setQuery(c)} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.04 }} className="group relative h-24 overflow-hidden rounded-3xl text-left text-white">
                    <Photo src={menu.find((d) => d.category === c)!.image} alt="" className="h-full w-full transition duration-700 group-hover:scale-110" />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/85 to-black/20" />
                    <ArrowUpRight size={16} className="absolute right-2.5 top-2.5 transition group-hover:rotate-45 group-hover:text-accent" />
                    <span className="absolute inset-x-3 bottom-2.5 text-xs font-extrabold leading-tight">{c}</span>
                  </motion.button>
                ))}
              </div>
              <Label>Loved right now</Label>
              <ul className="grid gap-3 sm:grid-cols-2">{popular.map(row)}</ul>
            </>
          )}
      </div>

    </motion.div>
  );
}

export function SearchOverlay() {
  const { searchOpen, setSearchOpen } = useApp();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).matches('input, textarea, select');
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setSearchOpen]);
  return <AnimatePresence>{searchOpen && <Panel />}</AnimatePresence>;
}
