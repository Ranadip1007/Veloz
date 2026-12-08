import { motion } from 'framer-motion';
import { ArrowUpRight, Cake, ChefHat, Dices, Feather, Flame, Leaf, PartyPopper, ShieldCheck, Soup, Sparkles, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api, money, useFetch } from '../lib/api';
import type { Dish, Order } from '../lib/types';
import { DishCard, Empty, GRID, Heading, Photo, Rail, Reveal, Skeletons } from '../components/ui';
import { Hero } from '../components/Hero';
import { TopTen } from '../components/TopTen';

const MOODS = [['comfort', 'Comfort', Soup], ['spicy', 'Spicy', Flame], ['light', 'Light', Feather], ['sweet', 'Sweet', Cake], ['party', 'Party', PartyPopper]] as const;
const PROMISES = [[Timer, 'Minutes, not hours'], [ChefHat, 'Cooked to order'], [Leaf, 'Calories on every dish'], [ShieldCheck, 'Secure payments'], [Sparkles, '5% back in coins']] as const;

function mealNow() {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return { key: 'B', title: 'Breakfast is on' };
  if (h >= 11 && h < 16) return { key: 'L', title: 'Lunch, sorted' };
  if (h >= 16 && h < 19) return { key: 'S', title: 'Snack o’clock' };
  return { key: 'D', title: h >= 19 && h < 23 ? 'Dinner time' : 'Late night cravings' };
}

const TILE = ['bg-sun', 'bg-carrot', 'bg-forest', 'bg-tomato', 'bg-kiwi'];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '-');

const Band = ({ className, reverse = false }: { className: string; reverse?: boolean }) => (
  <div className={`py-2.5 sm:py-3 ${className}`}>
    <div className={`marquee ${reverse ? 'marquee-reverse' : ''}`}>
      {[0, 1].map((copy) => (
        <ul key={copy} aria-hidden={copy === 1} className="flex">
          {[...PROMISES, ...PROMISES].map(([Icon, text], i) => (
            <li key={i} className="flex items-center gap-3 whitespace-nowrap px-6 font-poster text-lg uppercase tracking-wide sm:text-2xl"><Icon size={20} />{text}<span aria-hidden className="pl-6">✦</span></li>
          ))}
        </ul>
      ))}
    </div>
  </div>
);

/* Two angled poster bands scrolling in opposite directions. */
const Ticker = () => (
  <div className="relative -mx-4 mt-6 overflow-hidden py-5 sm:-mx-6 sm:py-7">
    <Band className="relative z-10 -rotate-2 scale-105 bg-sun text-forest shadow-soft" />
    <Band reverse className="mt-1 rotate-[1.5deg] scale-105 bg-forest text-sun" />
  </div>
);

function Signatures({ dishes }: { dishes: Dish[] }) {
  const { setOpenDish } = useApp();
  return (
    <section className="mt-14">
      <Heading eyebrow="The Veloz collection" title="Signature" accent="plates" />
      <div className="grid auto-rows-[11rem] grid-cols-2 gap-3 sm:auto-rows-[14rem] sm:gap-4 lg:grid-cols-4">
        {dishes.slice(0, 5).map((d, i) => (
          <Reveal key={d._id} delay={i * 0.08} className={i === 0 ? 'col-span-2 row-span-2' : ''}>
            <button onClick={() => setOpenDish(d)} className="group relative h-full w-full overflow-hidden rounded-[1.75rem] text-left text-white">
              <Photo src={i === 0 ? d.image.replace('w=600', 'w=1200') : d.image} alt={d.name} className="h-full w-full transition duration-[1200ms] ease-out group-hover:scale-110" />
              <span className="shine absolute inset-0 bg-gradient-to-t from-forest/95 via-forest/20 to-transparent" />
              <span className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/15 backdrop-blur-md transition duration-500 group-hover:rotate-45 group-hover:bg-sun group-hover:text-forest"><ArrowUpRight size={18} /></span>
              <span className="absolute inset-x-0 bottom-0 p-4">
                <span className={`block font-display font-bold leading-tight ${i === 0 ? 'text-2xl sm:text-4xl' : 'text-sm sm:text-base'}`}>{d.name}</span>
                <span className="mt-1 inline-block rounded-full bg-sun px-2.5 py-0.5 text-sm font-extrabold text-forest">{money(d.price)}</span>
              </span>
            </button>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function MoodPicker() {
  const { vegMode, toast } = useApp();
  const [mood, setMood] = useState('comfort');
  const [budget, setBudget] = useState(200);
  const [picks, setPicks] = useState<Dish[]>();
  const [busy, setBusy] = useState(false);
  const decide = async () => {
    setBusy(true);
    try {
      setPicks(await api<Dish[]>(`/recommend?mood=${mood}&budget=${budget}${vegMode ? '&diet=veg' : ''}`));
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  // Hide non-veg picks immediately if Veg Mode is switched on after deciding.
  const shown = picks?.filter((d) => !vegMode || d.isVeg);
  return (
    <Reveal className="grain relative mt-14 overflow-hidden rounded-[2.25rem] bg-tomato p-5 text-cream sm:p-10">
      <Dices aria-hidden className="float absolute -right-6 -top-6 h-40 w-40 rotate-12 text-sun/15 sm:h-56 sm:w-56" />
      <p className="relative text-[11px] font-extrabold uppercase tracking-[0.28em] text-sun">Taste concierge</p>
      <h2 className="relative mt-2 text-4xl text-sun sm:text-6xl">Can't decide? <span className="accent-serif text-cream">Let Veloz pick.</span></h2>
      <div className="relative mt-4 flex flex-wrap gap-2">
        {MOODS.map(([id, label, Icon]) => (
          <button key={id} onClick={() => setMood(id)} aria-pressed={mood === id} className={`chip ${mood === id ? '!border-forest !bg-sun text-forest' : '!border-cream/25 !bg-cream/10 hover:!border-cream'}`}><Icon size={16} />{label}</button>
        ))}
      </div>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
        <label className="flex-1 text-sm font-bold">Up to {money(budget)} a dish
          <input type="range" min={50} max={600} step={25} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="mt-2 block w-full accent-[#ffc926]" />
        </label>
        <button onClick={decide} disabled={busy} className="btn-sun"><Dices size={18} />{picks ? 'Shuffle' : 'Surprise me'}</button>
      </div>
      {shown && (shown.length
        ? <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 text-ink lg:grid-cols-4">{shown.map((d) => <motion.div key={d._id} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}><DishCard dish={d} /></motion.div>)}</div>
        : <p className="mt-5 text-sm font-bold">Nothing matches that. Try a bigger budget or another mood.</p>)}
    </Reveal>
  );
}

const Item = ({ dish }: { dish: Dish }) => <div className="w-40 shrink-0 snap-start sm:w-52"><DishCard dish={dish} /></div>;

function OrderAgain({ menu }: { menu: Dish[] }) {
  const orders = useFetch<Order[]>('/orders').data;
  const ids = [...new Set(orders?.filter((o) => o.status !== 'cancelled').flatMap((o) => o.items.map((i) => i.dish)))];
  const dishes = ids.flatMap((id) => menu.find((d) => d._id === id) ?? []).slice(0, 10);
  if (!dishes.length) return null;
  return (
    <>
      <div className="mt-14"><Heading eyebrow="Your regulars" title="Order" accent="again" /></div>
      <Rail>{dishes.map((d) => <Item key={d._id} dish={d} />)}</Rail>
    </>
  );
}

function Menu({ menu }: { menu: Dish[] }) {
  const categories = [...new Set(menu.map((d) => d.category))];
  const [active, setActive] = useState(categories[0]);
  const key = categories.join('|');

  useEffect(() => {
    const watcher = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive((e.target as HTMLElement).dataset.category!)),
      { rootMargin: '-140px 0px -65% 0px' },
    );
    document.querySelectorAll('[data-category]').forEach((el) => watcher.observe(el));
    return () => watcher.disconnect();
  }, [key]);

  useEffect(() => {
    const tab = document.getElementById(`tab-${slug(active || '')}`);
    tab?.parentElement?.scrollTo({ left: tab.offsetLeft - 16, behavior: 'smooth' });
  }, [active]);

  return (
    <div className="mt-14">
      <Heading eyebrow="Everything we cook" title="Full" accent="menu" />
      <div className="sticky top-[66px] z-20 -mx-4 bg-bg/90 py-3 backdrop-blur sm:-mx-6">
        <div className="no-scrollbar relative flex gap-2 overflow-x-auto px-4 sm:px-6">
          {categories.map((c) => (
            <a key={c} id={`tab-${slug(c)}`} href={`#${slug(c)}`} className={`chip ${active === c ? 'chip-on' : ''}`}>{c}</a>
          ))}
        </div>
      </div>
      {categories.map((c) => (
        <section key={c} id={slug(c)} data-category={c} className="scroll-mt-36 pt-4">
          <h3 className="mb-4 flex items-center gap-4 font-poster text-3xl font-normal uppercase tracking-wide">{c}<span className="h-1 flex-1 rounded-full bg-gradient-to-r from-sun via-carrot to-transparent" /></h3>
          <div className={GRID}>{menu.filter((d) => d.category === c).map((d) => <Reveal key={d._id}><DishCard dish={d} /></Reveal>)}</div>
        </section>
      ))}
    </div>
  );
}

export default function Home() {
  const { vegMode, user } = useApp();
  const { data, loading, error } = useFetch<Dish[]>('/menu', 60000);
  if (loading) return <div className="wrap pt-5"><div className="shimmer mb-8 h-96 rounded-[2.25rem]" /><Skeletons n={10} /></div>;
  if (!data) return <div className="wrap pt-8"><Empty title="Couldn't load the menu">{error}</Empty></div>;

  const menu = data.filter((d) => !vegMode || d.isVeg);
  const inStock = menu.filter((d) => d.available);
  const meal = mealNow();
  const categories = [...new Set(menu.map((d) => d.category))];
  const top = [...inStock].sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount).slice(0, 10);
  const fresh = inStock.filter((d) => d.isNewLaunch).reverse();
  const signatures = inStock.filter((d) => d.isSignature);
  // The collection grid has exactly 5 slots; top it up with the best-rated other dishes so none stay empty.
  const collection = [...signatures, ...[...inStock].filter((d) => !d.isSignature).sort((x, y) => y.rating - x.rating)].slice(0, 5);
  const featured = inStock.filter((d) => d.isSignature || (d.bestseller && d.meals.includes(meal.key))).slice(0, 6);

  return (
    <div className="wrap pt-4">
      {inStock.length > 0 && <Hero dishes={featured.length ? featured : inStock.slice(0, 5)} />}
      <Ticker />

      <div className="mt-10"><Heading eyebrow="Explore" title="What are you" accent="craving?" /></div>
      <Rail>
        {categories.map((c, i) => (
          <motion.a key={c} href={`#${slug(c)}`} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="group w-24 shrink-0 snap-start text-center sm:w-28 lg:w-auto lg:flex-1">
            <span className={`shine relative block aspect-[3/4] overflow-hidden rounded-t-[3rem] rounded-b-3xl p-1.5 transition duration-500 group-hover:-translate-y-2 group-hover:-rotate-2 ${TILE[i % TILE.length]}`}>
              <Photo src={menu.find((d) => d.category === c)!.image} alt="" className="h-full w-full rounded-t-[2.75rem] rounded-b-[1.25rem]" />
            </span>
            <span className="mt-2 block text-xs font-extrabold uppercase leading-tight tracking-wide">{c}</span>
          </motion.a>
        ))}
      </Rail>

      {collection.length > 0 && <Signatures dishes={collection} />}
      {user && <OrderAgain menu={menu} />}

      <div className="mt-14"><Heading eyebrow="Right on time" title={meal.title} /></div>
      <Rail>{inStock.filter((d) => d.meals.includes(meal.key) && !d.isSignature).slice(0, 12).map((d) => <Item key={d._id} dish={d} />)}</Rail>

      <TopTen dishes={top} />

      {fresh.length > 0 && (
        <>
          <div className="mt-14"><Heading eyebrow="New this week" title="Fresh" accent="arrivals" /></div>
          <Rail>{fresh.map((d) => <Item key={d._id} dish={d} />)}</Rail>
        </>
      )}

      <MoodPicker />
      <Menu menu={menu} />
    </div>
  );
}
