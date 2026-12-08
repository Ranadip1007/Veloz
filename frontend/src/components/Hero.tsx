import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { ArrowRight, Dumbbell, Flame, Plus, Star, Timer } from 'lucide-react';
import { useEffect, useState, type PointerEvent } from 'react';
import { useApp } from '../context/AppContext';
import { money } from '../lib/api';
import { flyToCart } from '../lib/fly';
import type { Dish } from '../lib/types';
import { Photo, useEta } from './ui';

const ease = [0.22, 1, 0.36, 1] as const;

/* Each word rises out of a mask, one after another. */
const Words = ({ text, className = '', delay = 0 }: { text: string; className?: string; delay?: number }) => (
  <span className={`block ${className}`}>
    {text.split(' ').map((w, i) => (
      <span key={i} className="inline-block overflow-hidden pb-1 align-bottom">
        <motion.span className="inline-block pr-[0.22em]" initial={{ y: '110%', rotate: 6 }} animate={{ y: 0, rotate: 0 }} transition={{ duration: 0.8, delay: delay + i * 0.08, ease }}>{w}</motion.span>
      </span>
    ))}
  </span>
);

export function Hero({ dishes }: { dishes: Dish[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const eta = useEta();
  const { addDish, setOpenDish } = useApp();

  // The plate tilts toward the pointer.
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-14, 14]), { stiffness: 120, damping: 14 });
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [12, -12]), { stiffness: 120, damping: 14 });
  const move = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - r.left) / r.width - 0.5);
    y.set((e.clientY - r.top) / r.height - 0.5);
  };

  useEffect(() => {
    if (paused) return;
    const id = setTimeout(() => setI((n) => (n + 1) % dishes.length), 5000);
    return () => clearTimeout(id);
  }, [i, paused, dishes.length]);

  const index = i % dishes.length;
  const d = dishes[index];

  return (
    <section className="grid gap-2 sm:gap-3 lg:grid-cols-12">
      {/* Main forest panel */}
      <div
        onPointerMove={move}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setPaused(true)}
        onPointerLeave={() => { setPaused(false); x.set(0); y.set(0); }}
        className="grain relative isolate overflow-hidden rounded-[2rem] bg-forest text-cream sm:rounded-[2.25rem] lg:col-span-8"
      >
        <div aria-hidden className="blob absolute -right-24 -top-24 -z-10 h-72 w-72 bg-kiwi/40 blur-2xl sm:h-96 sm:w-96" />
        <div aria-hidden className="absolute -bottom-10 -left-10 -z-10 h-40 w-40 rounded-full bg-carrot/30 blur-2xl" />

        <div className="grid items-center gap-4 p-5 sm:grid-cols-[1.2fr_1fr] sm:p-8 lg:p-10">
          <div className="order-2 min-w-0 sm:order-1">
            <motion.p initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }} className="inline-flex items-center gap-2 rounded-full bg-sun px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.2em] text-forest">
              <Timer size={13} />Kitchen open
            </motion.p>
            <h1 className="mt-4 text-[3rem] leading-[0.9] text-sun xs:text-[3.4rem] sm:text-6xl xl:text-[5.5rem]">
              <Words text="Fine food" delay={0.15} />
              <Words text="at full speed." className="text-cream" delay={0.35} />
            </h1>
            <AnimatePresence mode="wait">
              <motion.div key={d._id} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -18 }} transition={{ duration: 0.35 }} className="mt-4 border-l-4 border-sun pl-4 sm:mt-5">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-cream/60">Now plating</p>
                <p className="mt-0.5 line-clamp-1 font-display text-xl font-bold sm:text-2xl">{d.name}</p>
                <p className="hidden min-h-[2.5rem] max-w-md text-sm text-cream/70 line-clamp-2 sm:block">{d.description}</p>
              </motion.div>
            </AnimatePresence>
            <div className="mt-5 flex flex-wrap gap-2.5 sm:gap-3">
              <button onClick={(e) => { flyToCart(e.currentTarget, d.image); addDish(d); }} className="btn-sun">
                <Plus size={17} />Add for {money(d.price)}
              </button>
              <button onClick={() => setOpenDish(d)} className="btn border-2 border-cream/30 text-cream hover:border-cream hover:bg-cream hover:text-forest">Details<ArrowRight size={16} /></button>
            </div>
          </div>

          <div className="relative order-1 mx-auto aspect-square w-full max-w-[13rem] xs:max-w-[15rem] sm:order-2 sm:max-w-sm" style={{ perspective: 900 }}>
            <svg viewBox="0 0 200 200" className="absolute inset-0 motion-safe:animate-[spin_30s_linear_infinite]" aria-hidden>
              <defs><path id="ring" d="M100 100 m-92 0 a92 92 0 1 1 184 0 a92 92 0 1 1 -184 0" /></defs>
              <text className="fill-sun text-[8.5px] font-bold uppercase" letterSpacing="3.4">
                <textPath href="#ring" textLength="574">Veloz kitchen • cooked to order • delivered hot • Veloz kitchen •</textPath>
              </text>
            </svg>
            <motion.div className="absolute inset-[11%]" style={{ rotateX, rotateY }}>
              <AnimatePresence mode="popLayout">
                <motion.div key={d._id} className="absolute inset-0" initial={{ opacity: 0, scale: 0.55, rotate: -90 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 1.2, rotate: 70 }} transition={{ duration: 0.9, ease }}>
                  <Photo src={d.image} alt={d.name} className="h-full w-full rounded-full shadow-[0_40px_70px_-20px_rgb(0_0_0/.75)] ring-4 ring-sun/70" />
                </motion.div>
              </AnimatePresence>
            </motion.div>
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.8, type: 'spring', stiffness: 300, damping: 12 }} className="absolute -right-1 top-3 sm:right-0">
              <span className="wobble grid h-16 w-16 place-items-center rounded-full border-2 border-forest bg-tomato text-center font-poster text-sm uppercase leading-none text-sun sm:h-20 sm:w-20 sm:text-base">Hot<br />&amp; fresh</span>
            </motion.span>
          </div>
        </div>

        <div className="flex justify-center gap-2 pb-5 sm:justify-start sm:px-8 lg:px-10" role="group" aria-label="Featured dishes">
          {dishes.map((item, n) => (
            <button key={item._id} onClick={() => setI(n)} aria-label={`Show ${item.name}`} aria-current={n === index} className={`h-2 rounded-full transition-all duration-500 ${n === index ? 'w-10 bg-sun' : 'w-3 bg-cream/30 hover:bg-cream/60'}`} />
          ))}
        </div>
      </div>

      {/* Side colour blocks */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:col-span-4 lg:grid-cols-1">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.6, ease }} className="relative flex flex-col justify-between overflow-hidden rounded-[2rem] bg-sun p-4 text-tomato sm:rounded-[2.25rem] sm:p-6">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-forest">Delivered in</p>
          <p className="font-poster text-6xl uppercase leading-none sm:text-7xl xl:text-8xl">{eta}<span className="text-3xl sm:text-4xl"> min</span></p>
          <p className="text-xs font-bold text-forest/80">Live estimate, based on kitchen load</p>
          <Timer aria-hidden className="absolute -right-4 -top-4 h-24 w-24 rotate-12 text-tomato/10 sm:h-32 sm:w-32" />
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.6, ease }} className="relative flex flex-col overflow-hidden rounded-[2rem] bg-carrot p-4 text-cream sm:rounded-[2.25rem] sm:p-6">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-sun">On the plate</p>
          <AnimatePresence mode="wait">
            <motion.ul key={d._id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }} className="mt-2 grid gap-1.5 sm:mt-3 sm:gap-2">
              <li className="flex items-center gap-2 font-poster text-2xl uppercase sm:text-3xl"><Star size={20} className="shrink-0 text-sun" fill="currentColor" />{d.rating}<span className="font-sans text-xs font-bold normal-case text-cream/80">rating</span></li>
              <li className="flex items-center gap-2 font-poster text-2xl uppercase sm:text-3xl"><Flame size={20} className="shrink-0 text-sun" />{d.calories}<span className="font-sans text-xs font-bold normal-case text-cream/80">kcal</span></li>
              <li className="flex items-center gap-2 font-poster text-2xl uppercase sm:text-3xl"><Dumbbell size={20} className="shrink-0 text-sun" />{d.protein}g<span className="font-sans text-xs font-bold normal-case text-cream/80">protein</span></li>
            </motion.ul>
          </AnimatePresence>
          <button onClick={() => setOpenDish(d)} className="group mt-auto hidden items-center justify-between gap-2 border-t-2 border-cream/25 pt-3 text-left text-sm font-extrabold lg:flex">
            <span className="line-clamp-1">Full nutrition &amp; reviews</span>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sun text-forest transition group-hover:rotate-[-45deg]"><ArrowRight size={16} /></span>
          </button>
        </motion.div>
      </div>
    </section>
  );
}
