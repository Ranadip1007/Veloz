import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { money } from '../lib/api';

/* Hand-built SVG charts for the admin dashboard. Series colours come from --c1..--c3 in index.css. */

export const C1 = 'var(--c1)';
export const C2 = 'var(--c2)';
export const C3 = 'var(--c3)';

/** ₹ in Indian short form: ₹950, ₹12.4k, ₹3.2L, ₹1.1Cr. */
export function compactMoney(n: number) {
  const sign = n < 0 ? '−' : '';
  const a = Math.abs(n);
  if (a >= 1e7) return `${sign}₹${trim(a / 1e7)}Cr`;
  if (a >= 1e5) return `${sign}₹${trim(a / 1e5)}L`;
  if (a >= 1e3) return `${sign}₹${trim(a / 1e3)}k`;
  return `${sign}₹${Math.round(a)}`;
}
const trim = (x: number) => (x >= 100 ? Math.round(x).toString() : x.toFixed(1).replace(/\.0$/, ''));
export const signedMoney = (n: number) => (n < 0 ? `−${money(-n)}` : money(n));

const shortDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const longDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/** Tracks an element's width so charts draw at real pixels (crisp text, no stretched strokes). */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** "Nice" axis ticks from 0 (or a negative minimum) to max. */
function ticks(min: number, max: number, count = 4) {
  const span = Math.max(1, max - Math.min(0, min));
  const raw = span / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) || pow * 10;
  const lo = Math.min(0, Math.floor(min / step) * step);
  const hi = Math.max(step, Math.ceil(max / step) * step);
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v));
  return out;
}

export function Card({ title, sub, action, className = '', children }: { title: string; sub?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`card flex flex-col p-5 ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold normal-case tracking-tight">{title}</h2>
          {sub && <p className="text-xs text-muted">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export const Legend = ({ items }: { items: [string, string][] }) => (
  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-muted">
    {items.map(([label, color]) => <span key={label} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />{label}</span>)}
  </div>
);

function Tooltip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 80), width - 80);
  return (
    <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl border-2 border-ink bg-surface px-3 py-2 text-xs shadow-block-sm" style={{ left, top: y - 8 }}>
      {children}
    </div>
  );
}

/* ---------- KPI tile ---------- */

export function Kpi({ label, value, prev, format, invert = false, hint }: {
  label: string; value: number; prev: number; format: (n: number) => string; invert?: boolean; hint?: string;
}) {
  const change = prev ? ((value - prev) / Math.abs(prev)) * 100 : null;
  const good = change === null || Math.abs(change) < 0.5 ? null : (change > 0) !== invert;
  const Icon = change === null || Math.abs(change) < 0.5 ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="card p-4" title={hint}>
      <p className="text-xs font-bold text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-[1.7rem]">{format(value)}</p>
      <p className={`mt-1 flex items-center gap-1 text-xs font-bold ${good === null ? 'text-muted' : good ? 'text-forest dark:text-kiwi' : 'text-tomato dark:text-carrot'}`}>
        <Icon size={14} />
        {change === null ? 'No earlier data' : `${change > 0 ? '+' : ''}${change.toFixed(1)}%`}
        <span className="font-semibold text-muted">vs previous</span>
      </p>
    </div>
  );
}

/* ---------- Line / area trend with crosshair ---------- */

export interface TrendPoint { date: string; revenue: number; contribution: number }

export function TrendChart({ data }: { data: TrendPoint[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 260, top = 12, bottom = 26, left = 52, right = 8;
  const w = Math.max(0, width - left - right);
  const h = H - top - bottom;
  const values = data.flatMap((d) => [d.revenue, d.contribution]);
  const yt = ticks(Math.min(0, ...values), Math.max(1, ...values));
  const y0 = yt[0], y1 = yt[yt.length - 1];
  const y = (v: number) => top + h - ((v - y0) / (y1 - y0)) * h;
  const x = (i: number) => left + (data.length < 2 ? w / 2 : (i / (data.length - 1)) * w);
  const path = (key: keyof Omit<TrendPoint, 'date'>) => data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join('');
  const area = `${path('revenue')}L${x(data.length - 1)},${y(Math.max(0, y0))}L${x(0)},${y(Math.max(0, y0))}Z`;
  const every = Math.ceil(data.length / Math.max(2, Math.floor(w / 70)));
  const hp = hover !== null ? data[hover] : null;

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - box.left) / box.width) * (data.length - 1));
    setHover(Math.min(data.length - 1, Math.max(0, i)));
  };

  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg width={width} height={H} role="img" aria-label="Net revenue and contribution by day">
          <defs>
            <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={C1} stopOpacity="0.22" />
              <stop offset="100%" stopColor={C1} stopOpacity="0" />
            </linearGradient>
          </defs>
          {yt.map((t) => (
            <g key={t}>
              <line x1={left} x2={left + w} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'rgb(var(--muted) / .5)' : 'var(--grid)'} />
              <text x={left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[10px]">{compactMoney(t)}</text>
            </g>
          ))}
          {data.map((d, i) => (i % every === 0 || i === data.length - 1) && (
            <text key={d.date} x={x(i)} y={H - 6} textAnchor="middle" className="fill-muted text-[10px]">{shortDate(d.date)}</text>
          ))}
          <path d={area} fill="url(#trend-fill)" />
          <motion.path d={path('revenue')} fill="none" stroke={C1} strokeWidth={2} strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
          <motion.path d={path('contribution')} fill="none" stroke={C2} strokeWidth={2} strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, delay: 0.1 }} />
          {hp && hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={top} y2={top + h} stroke="rgb(var(--ink) / .35)" strokeDasharray="3 3" />
              <circle cx={x(hover)} cy={y(hp.revenue)} r={5} fill={C1} stroke="rgb(var(--surface))" strokeWidth={2} />
              <circle cx={x(hover)} cy={y(hp.contribution)} r={5} fill={C2} stroke="rgb(var(--surface))" strokeWidth={2} />
            </g>
          )}
          <rect x={left} y={top} width={w} height={h} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
        </svg>
      )}
      {hp && hover !== null && (
        <Tooltip x={x(hover)} y={Math.min(y(hp.revenue), y(hp.contribution))} width={width}>
          <p className="mb-1 font-bold">{longDate(hp.date)}</p>
          <p className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: C1 }} />Net revenue <b className="ml-auto pl-3">{signedMoney(hp.revenue)}</b></p>
          <p className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: C2 }} />Contribution <b className="ml-auto pl-3">{signedMoney(hp.contribution)}</b></p>
        </Tooltip>
      )}
    </div>
  );
}

/* ---------- Vertical bars (orders per day) ---------- */

export function BarChart({ data }: { data: { date: string; orders: number }[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 200, top = 10, bottom = 24, left = 34;
  const w = Math.max(0, width - left);
  const h = H - top - bottom;
  const yt = ticks(0, Math.max(1, ...data.map((d) => d.orders)), 3);
  const max = yt[yt.length - 1];
  const slot = w / Math.max(1, data.length);
  const gap = Math.min(2, slot * 0.2) + (slot > 14 ? slot * 0.15 : 0);
  const bw = Math.max(1, slot - gap);
  const every = Math.ceil(data.length / Math.max(2, Math.floor(w / 70)));
  const hp = hover !== null ? data[hover] : null;
  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg width={width} height={H} role="img" aria-label="Orders per day">
          {yt.map((t) => (
            <g key={t}>
              <line x1={left} x2={width} y1={top + h - (t / max) * h} y2={top + h - (t / max) * h} stroke={t === 0 ? 'rgb(var(--muted) / .5)' : 'var(--grid)'} />
              <text x={left - 6} y={top + h - (t / max) * h} dy="0.32em" textAnchor="end" className="fill-muted text-[10px]">{t}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const bh = (d.orders / max) * h;
            const r = Math.min(4, bw / 2, bh);
            const x0 = left + i * slot + gap / 2;
            const y0 = top + h - bh;
            return (
              <g key={d.date} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
                <rect x={left + i * slot} y={top} width={slot} height={h} fill="transparent" />
                {bh > 0 && (
                  <motion.path
                    initial={{ opacity: 0 }} animate={{ opacity: hover === null || hover === i ? 1 : 0.45 }}
                    d={`M${x0},${top + h}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x0 + bw - r}Q${x0 + bw},${y0} ${x0 + bw},${y0 + r}V${top + h}Z`}
                    fill={C1}
                  />
                )}
                {(i % every === 0 || i === data.length - 1) && <text x={x0 + bw / 2} y={H - 6} textAnchor="middle" className="fill-muted text-[10px]">{shortDate(d.date)}</text>}
              </g>
            );
          })}
        </svg>
      )}
      {hp && hover !== null && (
        <Tooltip x={left + hover * slot + slot / 2} y={top + h - (hp.orders / max) * h} width={width}>
          <p className="font-bold">{longDate(hp.date)}</p>
          <p>{hp.orders} {hp.orders === 1 ? 'order' : 'orders'}</p>
        </Tooltip>
      )}
    </div>
  );
}

/* ---------- Waterfall (unit economics of one order) ---------- */

export function Waterfall({ steps }: { steps: { label: string; value: number; total?: boolean }[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const H = 250, top = 22, bottom = 40;
  const h = H - top - bottom;
  let run = 0;
  const bars = steps.map((s) => {
    const from = s.total ? 0 : run;
    const to = s.total ? s.value : run + s.value;
    run = to;
    return { ...s, from, to };
  });
  const lo = Math.min(0, ...bars.flatMap((b) => [b.from, b.to]));
  const hi = Math.max(1, ...bars.flatMap((b) => [b.from, b.to]));
  const y = (v: number) => top + h - ((v - lo) / (hi - lo)) * h;
  const slot = width / Math.max(1, bars.length);
  const bw = Math.max(4, slot * 0.62);
  return (
    <div ref={ref}>
      {width > 0 && (
        <svg width={width} height={H} role="img" aria-label="Unit economics of an average order">
          <line x1={0} x2={width} y1={y(0)} y2={y(0)} stroke="rgb(var(--muted) / .5)" />
          {bars.map((b, i) => {
            const x0 = i * slot + (slot - bw) / 2;
            const yTop = y(Math.max(b.from, b.to));
            const bh = Math.max(1, Math.abs(y(b.from) - y(b.to)));
            const color = b.total ? 'rgb(var(--ink) / .8)' : b.value < 0 ? C1 : C2;
            return (
              <g key={b.label}>
                {i > 0 && <line x1={x0 - (slot - bw)} x2={x0} y1={y(b.from)} y2={y(b.from)} stroke="rgb(var(--muted) / .6)" strokeDasharray="2 2" />}
                <motion.rect initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} x={x0} y={yTop} width={bw} height={bh} rx={Math.min(4, bw / 2)} fill={color} />
                <text x={x0 + bw / 2} y={yTop - 6} textAnchor="middle" className="fill-ink text-[10px] font-bold">{b.total ? money(b.value) : `${b.value < 0 ? '−' : '+'}${money(Math.abs(b.value))}`}</text>
                <text x={x0 + bw / 2} y={H - 22} textAnchor="middle" className="fill-muted text-[10px]">{b.label.split(' ')[0]}</text>
                {b.label.includes(' ') && <text x={x0 + bw / 2} y={H - 9} textAnchor="middle" className="fill-muted text-[10px]">{b.label.split(' ').slice(1).join(' ')}</text>}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

/* ---------- Heatmap (orders by weekday × hour) ---------- */

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function Heatmap({ cells }: { cells: { day: number; hour: number; n: number }[] }) {
  const [hover, setHover] = useState<{ day: number; hour: number; n: number } | null>(null);
  const grid = Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, hr) => cells.find((c) => c.day === d && c.hour === hr)?.n || 0));
  const max = Math.max(1, ...cells.map((c) => c.n));
  const order = [1, 2, 3, 4, 5, 6, 0]; // Monday first
  return (
    <div>
      <div className="overflow-x-auto no-scrollbar">
        <div className="min-w-[560px]">
          <div className="grid grid-cols-[36px_repeat(24,minmax(0,1fr))] gap-[2px]">
            <span />
            {Array.from({ length: 24 }, (_, hr) => <span key={hr} className="text-center text-[9px] text-muted">{hr % 3 === 0 ? (hr === 0 ? '12a' : hr < 12 ? `${hr}a` : hr === 12 ? '12p' : `${hr - 12}p`) : ''}</span>)}
            {order.map((d) => (
              <div key={d} className="contents">
                <span className="self-center text-[10px] font-bold text-muted">{DAYS[d]}</span>
                {grid[d].map((n, hr) => (
                  <button
                    key={hr} type="button" aria-label={`${DAYS[d]} ${hr}:00, ${n} orders`}
                    onPointerEnter={() => setHover({ day: d, hour: hr, n })} onPointerLeave={() => setHover(null)} onFocus={() => setHover({ day: d, hour: hr, n })} onBlur={() => setHover(null)}
                    className="aspect-square rounded-[4px] outline-none ring-ink transition hover:ring-2 focus-visible:ring-2"
                    style={{ background: n ? `color-mix(in srgb, var(--c1) ${Math.round(12 + (n / max) * 88)}%, rgb(var(--raised)))` : 'rgb(var(--raised) / .6)' }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span className="min-h-4 font-bold text-ink">{hover ? `${DAYS[hover.day]} ${hover.hour}:00–${hover.hour + 1}:00 · ${hover.n} ${hover.n === 1 ? 'order' : 'orders'}` : 'Hover a cell for details'}</span>
        <span className="flex items-center gap-1.5">Fewer
          {[12, 34, 56, 78, 100].map((p) => <span key={p} className="h-3 w-3 rounded-[3px]" style={{ background: `color-mix(in srgb, var(--c1) ${p}%, rgb(var(--raised)))` }} />)}
          More</span>
      </div>
    </div>
  );
}

/* ---------- Horizontal bars with labels ---------- */

export function HBars({ rows, format = money }: { rows: { label: string; value: number; note?: string }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((s, r) => s + r.value, 0) || 1;
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => (
        <li key={r.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-bold">{r.label}</span>
            <span className="shrink-0 tabular-nums"><b>{format(r.value)}</b> <span className="text-xs text-muted">{r.note ?? `${Math.round((r.value / total) * 100)}%`}</span></span>
          </div>
          <div className="h-2 rounded-full bg-raised">
            <motion.div className="h-full rounded-full" style={{ background: C1 }} initial={{ width: 0 }} animate={{ width: `${(r.value / max) * 100}%` }} transition={{ delay: i * 0.04 }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ---------- 100% stacked bar (parts of a whole) ---------- */

export function ShareBar({ parts }: { parts: { label: string; value: number; color: string; note?: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div>
      <div className="flex h-4 gap-[2px] overflow-hidden rounded-full">
        {parts.map((p) => <motion.div key={p.label} title={`${p.label}: ${Math.round((p.value / total) * 100)}%`} initial={{ flexGrow: 0 }} animate={{ flexGrow: p.value }} className="h-full basis-0 first:rounded-l-full last:rounded-r-full" style={{ background: p.color }} />)}
      </div>
      <ul className="mt-3 space-y-1.5">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2 text-sm">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
            <span className="font-bold">{p.label}</span>
            <span className="text-xs text-muted">{p.note}</span>
            <span className="ml-auto tabular-nums"><b>{Math.round((p.value / total) * 100)}%</b></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
