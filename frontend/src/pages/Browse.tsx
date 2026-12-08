import { Coins, Salad } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useFetch } from '../lib/api';
import type { Coupon, Dish } from '../lib/types';
import { DishCard, Empty, GRID, Reveal, Section, Skeletons } from '../components/ui';

const GOALS: Record<string, [string, (d: Dish) => boolean]> = {
  healthy: ['All healthy', () => true],
  protein: ['High protein', (d) => d.protein >= 20],
  lowcal: ['Under 300 kcal', (d) => d.calories <= 300],
};

const OFFER = ['bg-carrot text-cream', 'bg-sun text-forest', 'bg-forest text-sun', 'bg-tomato text-sun', 'bg-kiwi text-cream'];

const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) => (
  <button onClick={onClick} aria-pressed={on} className={`chip ${on ? 'chip-on' : ''}`}>{children}</button>
);

export function Healthy() {
  const { vegMode } = useApp();
  const [goal, setGoal] = useState('healthy');
  const { data, loading, error } = useFetch<Dish[]>('/menu');
  const list = data?.filter((d) => d.isHealthy && (!vegMode || d.isVeg) && GOALS[goal][1](d));
  return (
    <>
      <div className="wrap pt-5">
        <div className="grain relative isolate overflow-hidden rounded-[2rem] bg-forest p-6 text-cream sm:p-10">
          <div aria-hidden className="blob absolute -right-16 -top-16 -z-10 h-64 w-64 bg-kiwi/50 sm:h-80 sm:w-80" />
          <Salad aria-hidden className="float absolute bottom-4 right-6 -z-10 h-24 w-24 text-sun/30 sm:h-36 sm:w-36" />
          <h1 className="max-w-xl text-5xl text-sun sm:text-7xl">Eat well, <span className="accent-serif text-cream">without the math.</span></h1>
          <p className="mt-3 max-w-lg text-sm text-cream/85">Every dish shows calories and protein, and your cart tracks them against your daily goal.</p>
        </div>
      </div>
      <Section title="Healthy picks" sub="Nutrition values are estimates">
        <div className="mb-5 flex flex-wrap gap-2">
          {Object.entries(GOALS).map(([id, [label]]) => <Chip key={id} on={goal === id} onClick={() => setGoal(id)}>{label}</Chip>)}
        </div>
        {loading ? <Skeletons /> : !list ? <Empty title="Couldn't load dishes">{error}</Empty> : !list.length ? <Empty icon={Salad} title="Nothing here yet">Try another goal.</Empty> : (
          <div className={GRID}>{list.map((d) => <DishCard key={d._id} dish={d} />)}</div>
        )}
      </Section>
    </>
  );
}

export function Offers() {
  const { toast } = useApp();
  const { data, loading, error } = useFetch<Coupon[]>('/coupons');
  const copy = (code: string) => navigator.clipboard?.writeText(code).then(() => toast(`${code} copied`), () => toast(`Use code ${code} at checkout`));
  return (
    <Section title="Offers for you" sub="Apply at checkout">
      {loading ? <Skeletons n={3} h="h-44" /> : !data ? <Empty title="Couldn't load offers">{error}</Empty> : (
        <div className="grid gap-5 md:grid-cols-3">
          {data.map((c, i) => (
            <Reveal key={c.code} delay={i * 0.1} className={`group relative h-full overflow-hidden rounded-3xl p-6 transition duration-300 hover:-rotate-1 ${OFFER[i % OFFER.length]}`}>
              <span aria-hidden className="absolute -left-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-bg" />
              <span aria-hidden className="absolute -right-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-bg" />
              <h3 className="font-poster text-4xl font-normal uppercase leading-none">{c.title}</h3>
              <p className="mt-2 text-sm opacity-85">{c.description}</p>
              <button onClick={() => copy(c.code)} className="mt-5 rounded-xl border-2 border-dashed border-current px-4 py-2 font-mono font-bold transition hover:scale-105 active:scale-95">{c.code} · Copy</button>
            </Reveal>
          ))}
        </div>
      )}
      <div className="card mt-6 p-6">
        <h3 className="flex items-center gap-2 text-xl font-bold"><Coins className="text-gold" />Veloz Coins</h3>
        <p className="mt-1 text-sm text-muted">Earn 5% of your item total on every delivered order. 1 coin is ₹1, and coins can pay up to 20% of an order.</p>
      </div>
    </Section>
  );
}
