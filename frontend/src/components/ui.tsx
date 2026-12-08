import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, Flame, Heart, Plus, Minus, Star, UtensilsCrossed, X, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { useApp } from '../context/AppContext';
import { money, useFetch } from '../lib/api';
import { flyToCart } from '../lib/fly';
import type { Dish, Kitchen } from '../lib/types';

export function Photo({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className={`grid place-items-center bg-raised text-muted ${className}`} role="img" aria-label={alt}><UtensilsCrossed /></div>;
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`bg-raised object-cover ${className}`} />;
}

export const VegMark = ({ veg }: { veg: boolean }) => (
  <span title={veg ? 'Vegetarian' : 'Non-vegetarian'} className={`inline-grid h-4 w-4 shrink-0 place-items-center rounded border-2 bg-white ${veg ? 'border-forest' : 'border-tomato'}`}>
    <span className={`h-1.5 w-1.5 rounded-full ${veg ? 'bg-forest' : 'bg-tomato'}`} />
  </span>
);

export const Reveal = ({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) => (
  <motion.div className={className} initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}>
    {children}
  </motion.div>
);

export const Heading = ({ eyebrow, title, accent, action }: { eyebrow?: string; title: string; accent?: string; action?: ReactNode }) => (
  <Reveal className="mb-5 flex items-end justify-between gap-4">
    <div>
      {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
      <h2 className="text-[2rem] sm:text-5xl">{title} {accent && <span className="accent-serif text-brand">{accent}</span>}</h2>
    </div>
    {action}
  </Reveal>
);

export const Section = ({ title, sub, action, children }: { title: string; sub?: string; action?: ReactNode; children: ReactNode }) => (
  <section className="wrap mt-12">
    <Heading eyebrow={sub} title={title} action={action} />
    {children}
  </section>
);

export const GRID = 'grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6';

export const Skeletons = ({ n = 5, h = 'h-64' }: { n?: number; h?: string }) => (
  <div className={GRID}>{Array.from({ length: n }, (_, i) => <div key={i} className={`shimmer rounded-3xl ${h}`} />)}</div>
);

export const useEta = () => useFetch<Kitchen>('/kitchen', 30000).data?.etaMins ?? 10;

export const Empty = ({ icon: Icon = UtensilsCrossed, title, children }: { icon?: LucideIcon; title: string; children?: ReactNode }) => (
  <div className="card grid place-items-center gap-3 px-6 py-14 text-center">
    <span className="float grid h-20 w-20 place-items-center rounded-full bg-sun text-forest"><Icon size={34} strokeWidth={1.5} /></span>
    <h3 className="text-xl font-bold">{title}</h3>
    <div className="text-sm text-muted">{children}</div>
  </div>
);

export function Modal({ open, onClose, title, children, drawer = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; drawer?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className={`fixed inset-0 z-50 flex bg-night/60 backdrop-blur-sm ${drawer ? 'justify-end' : 'items-end justify-center sm:items-center sm:p-4'}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            role="dialog" aria-modal="true" aria-label={title}
            onClick={(e) => e.stopPropagation()}
            className={`flex flex-col overflow-hidden bg-bg ${drawer ? 'h-full w-full max-w-md sm:rounded-l-[2rem]' : 'max-h-[92vh] w-full max-w-md rounded-t-[2rem] sm:max-w-lg sm:rounded-[2rem] sm:border-2 sm:border-ink'}`}
            initial={drawer ? { x: '100%' } : { y: 60, scale: 0.97 }}
            animate={drawer ? { x: 0 } : { y: 0, scale: 1 }}
            exit={drawer ? { x: '100%' } : { y: 60, opacity: 0 }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          >
            <div className="flex items-center justify-between gap-3 border-b-2 border-line px-5 py-4">
              <h3 className="line-clamp-1 font-poster text-2xl font-normal uppercase tracking-wide">{title}</h3>
              <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-raised transition hover:rotate-90 hover:bg-sun hover:text-forest"><X size={18} /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function QtyButton({ dish }: { dish: Dish }) {
  const { cart, addDish, changeQty } = useApp();
  const qty = cart.find((l) => l.dishId === dish._id)?.quantity || 0;
  if (!dish.available) return <span className="rounded-xl border border-line bg-surface px-3 py-2 text-xs font-bold text-muted">Sold out</span>;
  if (!qty) {
    return (
      <motion.button whileTap={{ scale: 0.85 }} onClick={(e) => { flyToCart(e.currentTarget, dish.image); addDish(dish); }} aria-label={`Add ${dish.name}`} className="shine relative flex h-10 w-24 items-center justify-center gap-1 overflow-hidden rounded-full border-2 border-ink bg-sun text-xs font-extrabold tracking-widest text-forest shadow-block-sm transition hover:bg-brand hover:text-white">
        ADD<Plus size={14} />
      </motion.button>
    );
  }
  return (
    <div className="flex h-10 w-24 items-center justify-between rounded-full border-2 border-ink bg-brand px-3 font-extrabold text-white shadow-block-sm">
      <button onClick={() => changeQty(dish._id, -1)} aria-label={`Remove one ${dish.name}`}><Minus size={16} /></button>
      <motion.span key={qty} initial={{ scale: 1.7 }} animate={{ scale: 1 }} className="text-sm">{qty}</motion.span>
      <button onClick={() => addDish(dish)} aria-label={`Add one ${dish.name}`}><Plus size={16} /></button>
    </div>
  );
}

export function FavButton({ id }: { id: string }) {
  const { user, toggleFavorite } = useApp();
  const fav = user?.favorites.includes(id);
  return (
    <button onClick={() => toggleFavorite(id)} aria-label={fav ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={fav} className="rounded-full bg-night/45 p-2 text-white backdrop-blur-md transition hover:scale-110 hover:bg-night/70 active:scale-90">
      <Heart size={16} fill={fav ? '#ff5a3c' : 'none'} color={fav ? '#ff5a3c' : 'currentColor'} />
    </button>
  );
}

export function DishCard({ dish }: { dish: Dish }) {
  const { setOpenDish } = useApp();
  return (
    <motion.article whileHover={{ y: -8 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }} className={`group flex h-full flex-col rounded-[1.75rem] border-2 border-line bg-surface p-2 transition-[box-shadow,border-color] duration-500 hover:border-ink hover:shadow-block ${dish.available ? '' : 'opacity-60 grayscale'}`}>
      <div className="relative">
        <button onClick={() => setOpenDish(dish)} aria-label={`Details of ${dish.name}`} className="shine relative block aspect-[4/5] w-full overflow-hidden rounded-[1.35rem]">
          <Photo src={dish.image} alt={dish.name} className="h-full w-full transition duration-[900ms] ease-out group-hover:scale-110" />
          <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-night/85 to-transparent" />
          <span className="absolute bottom-7 left-3 font-poster text-2xl text-sun">{money(dish.price)}</span>
        </button>
        {(dish.bestseller || dish.isNewLaunch) && (
          <span className="pointer-events-none absolute left-2 top-2 -rotate-3 rounded-full bg-sun px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-widest text-forest shadow-sm">{dish.isNewLaunch ? 'New' : 'Loved'}</span>
        )}
        <div className="absolute right-2 top-2"><FavButton id={dish._id} /></div>
        <div className="absolute -bottom-4 right-2"><QtyButton dish={dish} /></div>
      </div>
      <button onClick={() => setOpenDish(dish)} className="flex flex-1 flex-col px-1.5 pb-1.5 pt-5 text-left">
        <span className="flex items-center gap-2">
          <VegMark veg={dish.isVeg} />
          <span className="flex items-center gap-1 text-xs font-extrabold text-gold"><Star size={12} fill="currentColor" />{dish.rating}</span>
          {dish.spice > 1 && <Flame size={13} className="text-tomato dark:text-carrot" aria-label="Spicy" />}
        </span>
        <span className="mt-1.5 line-clamp-2 font-display text-[15px] font-bold leading-snug">{dish.name}</span>
        <span className="mt-auto pt-1.5 text-[11px] font-semibold text-muted">{dish.calories} kcal · {dish.protein}g protein</span>
      </button>
    </motion.article>
  );
}

export const Rail = ({ children }: { children: ReactNode }) => (
  <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-4 pt-3 sm:-mx-6 sm:scroll-px-6 sm:gap-5 sm:px-6">{children}</div>
);

/** Password field with a show/hide toggle. Takes every normal input prop. */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? 'text' : 'password'} className={`input pr-12 ${props.className || ''}`} />
      <button
        type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
        className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-muted transition hover:bg-raised hover:text-ink"
      >
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
