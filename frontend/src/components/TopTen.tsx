import { Star } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { money } from '../lib/api';
import type { Dish } from '../lib/types';
import { Heading, Photo, QtyButton, Reveal, VegMark } from './ui';

const rank = (n: number) => String(n).padStart(2, '0');

const Meta = ({ dish }: { dish: Dish }) => (
  <span className="flex items-center gap-2 text-xs font-bold text-muted">
    <VegMark veg={dish.isVeg} />
    <span className="flex items-center gap-1 text-gold"><Star size={12} fill="currentColor" />{dish.rating}</span>
    <span className="whitespace-nowrap">{dish.calories} kcal</span>
  </span>
);

export function TopTen({ dishes }: { dishes: Dish[] }) {
  const { setOpenDish } = useApp();
  return (
    <section className="mt-16">
      <Heading eyebrow="Highest rated" title="The Veloz" accent="Top 10" />

      <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {dishes.slice(0, 4).map((d, i) => (
          <li key={d._id}>
            <Reveal delay={i * 0.1} className="card group h-full overflow-hidden">
              <button onClick={() => setOpenDish(d)} aria-label={`Details of ${d.name}`} className="block aspect-[16/11] w-full overflow-hidden">
                <Photo src={d.image} alt={d.name} className="h-full w-full transition duration-700 group-hover:scale-105" />
              </button>
              <div className="p-5">
                <div className="flex items-start gap-4">
                  <span className="font-poster text-5xl leading-none text-brand">{rank(i + 1)}</span>
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold leading-snug">{d.name}</h3>
                    <div className="mt-2"><Meta dish={d} /></div>
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
                  <span className="font-display text-xl font-extrabold">{money(d.price)}</span>
                  <QtyButton dish={d} />
                </div>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>

      <ol start={5} className="mt-8 grid gap-x-12 lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-3">
        {dishes.slice(4).map((d, i) => (
          <li key={d._id} className="border-b border-line">
            <Reveal className="flex items-center gap-3 py-5 sm:gap-5">
              <span className="font-poster w-9 shrink-0 text-3xl text-brand sm:w-11 sm:text-4xl">{rank(i + 5)}</span>
              <button onClick={() => setOpenDish(d)} aria-label={`Details of ${d.name}`} className="shrink-0 overflow-hidden rounded-2xl">
                <Photo src={d.image} alt="" className="h-16 w-16 transition duration-500 hover:scale-110 sm:h-20 sm:w-20" />
              </button>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 font-display text-sm font-bold leading-snug sm:text-base">{d.name}</p>
                <div className="mt-1.5"><Meta dish={d} /></div>
                <div className="mt-2 flex items-center justify-between gap-2 sm:mt-1">
                  <p className="font-extrabold">{money(d.price)}</p>
                  <div className="sm:hidden"><QtyButton dish={d} /></div>
                </div>
              </div>
              <div className="hidden shrink-0 sm:block"><QtyButton dish={d} /></div>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}
