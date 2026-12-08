import { motion } from 'framer-motion';
import { AlertTriangle, BarChart3, ClipboardList, Info, PackageX, Pencil, Plus, RefreshCw, Search, ShieldAlert, Table2, Timer, Trash2, UtensilsCrossed, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api, money, useFetch } from '../lib/api';
import { STATUS_LABEL } from '../lib/types';
import type { Dish, Order, OrderStatus } from '../lib/types';
import { Empty, Skeletons } from '../components/ui';
import { DishEditor } from '../components/DishEditor';
import { BarChart, C1, C2, C3, Card, compactMoney, Heatmap, HBars, Kpi, Legend, ShareBar, signedMoney, TrendChart, Waterfall, type TrendPoint } from '../components/charts';

interface Pair { value: number; prev: number }
interface Stats {
  days: number;
  assumptions: { foodCostPct: number; packagingPerOrder: number; riderPayoutPerOrder: number; gatewayFeePct: number; fixedCostsMonthly: number };
  kpis: Record<'netRevenue' | 'gmv' | 'orders' | 'aov' | 'contribution' | 'marginPct' | 'activeCustomers' | 'repeatRate', Pair>;
  customers: { total: number; new: number };
  ops: { cancelRate: number; cancelled: number; inProgress: number; soldOut: number };
  unit: { food: number; discounts: number; fees: number; foodCost: number; packaging: number; rider: number; gateway: number; contribution: number };
  pnl: {
    gmv: number; taxes: number; tips: number; discount: number; coins: number; foodSales: number; fees: number;
    netRevenue: number; foodCost: number; packaging: number; riders: number; gateway: number; contribution: number;
    fixedCosts: number; operatingProfit: number; breakEvenOrdersPerDay: number | null; ordersPerDay: number;
  };
  series: (TrendPoint & { orders: number })[];
  heat: { day: number; hour: number; n: number }[];
  byMethod: { _id: 'cod' | 'upi' | 'card'; orders: number; value: number }[];
  topDishes: { _id: string; sold: number; revenue: number }[];
  categories: { _id: string; revenue: number; sold: number }[];
  recent: Pick<Order, '_id' | 'orderNumber' | 'status' | 'bill' | 'payment' | 'createdAt' | 'items'>[];
}
type AdminOrder = Order & { user?: { name: string; email: string } | null };

const NEXT: OrderStatus[] = ['placed', 'preparing', 'picked_up', 'on_the_way', 'delivered', 'cancelled'];
const METHOD: Record<string, [string, string]> = { upi: ['UPI', C1], card: ['Card', C2], cod: ['Cash on delivery', C3] };
const pct = (n: number) => `${n.toFixed(1)}%`;
const count = (n: number) => n.toLocaleString('en-IN');
const time = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const STATUS_TONE: Record<OrderStatus, string> = {
  awaiting_payment: 'bg-raised text-muted', placed: 'bg-sun/30 text-ink', preparing: 'bg-sun/30 text-ink', picked_up: 'bg-carrot/20 text-ink',
  on_the_way: 'bg-carrot/20 text-ink', delivered: 'bg-forest/15 text-forest dark:bg-kiwi/20 dark:text-kiwi', cancelled: 'bg-tomato/15 text-tomato dark:text-carrot',
};
const StatusPill = ({ s }: { s: OrderStatus }) => <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${STATUS_TONE[s]}`}>{STATUS_LABEL[s]}</span>;

/* ---------- Overview ---------- */

function Overview({ s }: { s: Stats }) {
  const [table, setTable] = useState(false);
  const k = s.kpis;
  const a = s.assumptions;
  const p = s.pnl;
  const noData = !k.orders.value;

  return (
    <div className="space-y-5">
      {noData && (
        <div className="card flex items-start gap-3 border-dashed p-4 text-sm">
          <Info size={18} className="mt-0.5 shrink-0 text-brand" />
          <p>No orders in this period yet. To preview the dashboard with sample data, run <code className="rounded bg-raised px-1.5 py-0.5 font-bold">npm run seed:demo</code> (remove it later with <code className="rounded bg-raised px-1.5 py-0.5 font-bold">npm run seed:demo -- --clear</code>).</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Kpi label="Net revenue" value={k.netRevenue.value} prev={k.netRevenue.prev} format={compactMoney} hint="Food sales − discounts − coins + delivery & platform fees. Excludes GST and tips." />
        <Kpi label="Contribution profit" value={k.contribution.value} prev={k.contribution.prev} format={compactMoney} hint="Net revenue minus food, packaging, rider and payment costs" />
        <Kpi label="Orders" value={k.orders.value} prev={k.orders.prev} format={count} />
        <Kpi label="Average order value" value={k.aov.value} prev={k.aov.prev} format={money} hint="Average amount a customer paid (GMV ÷ orders)" />
        <Kpi label="Gross order value (GMV)" value={k.gmv.value} prev={k.gmv.prev} format={compactMoney} hint="Everything customers paid, including GST and tips" />
        <Kpi label="Contribution margin" value={k.marginPct.value} prev={k.marginPct.prev} format={pct} hint="Contribution as a share of net revenue" />
        <Kpi label="Active customers" value={k.activeCustomers.value} prev={k.activeCustomers.prev} format={count} hint="Customers who ordered in this period" />
        <Kpi label="Repeat rate" value={k.repeatRate.value} prev={k.repeatRate.prev} format={pct} hint="Share of active customers who ordered 2+ times" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card
          className="lg:col-span-2" title="Revenue and profit" sub={`Per day, last ${s.days} days`}
          action={
            <button onClick={() => setTable(!table)} className="chip !px-3 !py-1.5 text-xs" aria-pressed={table}>
              {table ? <><BarChart3 size={14} />Chart</> : <><Table2 size={14} />Table</>}
            </button>
          }
        >
          <div className="mb-3"><Legend items={[['Net revenue', C1], ['Contribution profit', C2]]} /></div>
          {table ? (
            <div className="max-h-[260px] overflow-y-auto text-sm">
              <table className="w-full">
                <thead className="sticky top-0 bg-surface text-left text-xs text-muted"><tr><th className="py-1.5">Date</th><th className="text-right">Orders</th><th className="text-right">Net revenue</th><th className="text-right">Contribution</th></tr></thead>
                <tbody>{[...s.series].reverse().map((d) => <tr key={d.date} className="border-t border-line"><td className="py-1.5">{d.date}</td><td className="text-right tabular-nums">{d.orders}</td><td className="text-right tabular-nums">{signedMoney(d.revenue)}</td><td className="text-right tabular-nums">{signedMoney(d.contribution)}</td></tr>)}</tbody>
              </table>
            </div>
          ) : <TrendChart data={s.series} />}
        </Card>

        <Card title="Unit economics" sub="What one average order earns">
          <Waterfall steps={[
            { label: 'Food sales', value: s.unit.food, total: true },
            { label: 'Discounts & coins', value: s.unit.discounts },
            { label: 'Delivery & fees', value: s.unit.fees },
            { label: 'Food cost', value: s.unit.foodCost },
            { label: 'Packaging', value: s.unit.packaging },
            { label: 'Rider payout', value: s.unit.rider },
            { label: 'Payment fees', value: s.unit.gateway },
            { label: 'Profit per order', value: s.unit.contribution, total: true },
          ]} />
          <div className="mt-2"><Legend items={[['Adds', C2], ['Costs', C1], ['Total', 'rgb(var(--ink) / .8)']]} /></div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Orders per day" sub={`${p.ordersPerDay} a day on average`}>
          <BarChart data={s.series} />
        </Card>
        <Card className="lg:col-span-2" title="Busiest hours" sub="Orders by weekday and hour (IST): plan kitchen shifts and rider cover">
          <Heatmap cells={s.heat} />
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Profit and loss" sub={`Last ${s.days} days, fixed costs prorated`}>
          <dl className="space-y-1.5 text-sm">
            {([
              ['Gross order value (GMV)', p.gmv, 'muted'],
              ['− GST collected (to government)', -p.taxes, 'muted'],
              ['− Tips (to riders)', -p.tips, 'muted'],
              ['Food sales', p.foodSales, 'strong'],
              ['− Discounts and coins', -(p.discount + p.coins), ''],
              ['+ Delivery and platform fees', p.fees, ''],
              ['Net revenue', p.netRevenue, 'strong'],
              [`− Food cost (${a.foodCostPct}%)`, -p.foodCost, ''],
              ['− Packaging', -p.packaging, ''],
              ['− Rider payouts', -p.riders, ''],
              [`− Payment fees (${a.gatewayFeePct}% online)`, -p.gateway, ''],
              ['Contribution profit', p.contribution, 'strong'],
              ['− Fixed costs (rent, salaries)', -p.fixedCosts, ''],
            ] as const).map(([label, v, tone]) => (
              <div key={label} className={`flex justify-between gap-3 ${tone === 'strong' ? 'border-t border-line pt-1.5 font-bold' : tone === 'muted' ? 'text-muted' : ''}`}>
                <dt>{label}</dt><dd className="tabular-nums">{signedMoney(v)}</dd>
              </div>
            ))}
            <div className="mt-2 flex justify-between gap-3 rounded-2xl bg-raised px-3 py-2.5 font-display text-base font-extrabold">
              <dt>Operating profit</dt>
              <dd className={`tabular-nums ${p.operatingProfit < 0 ? 'text-tomato dark:text-carrot' : 'text-forest dark:text-kiwi'}`}>{signedMoney(p.operatingProfit)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-muted">
            {p.breakEvenOrdersPerDay === null
              ? 'Each order currently loses money before fixed costs: raise prices or cut variable costs to break even.'
              : <>Break-even needs about <b className="text-ink">{p.breakEvenOrdersPerDay} orders a day</b>; you are doing <b className="text-ink">{p.ordersPerDay}</b>.</>}
          </p>
        </Card>

        <Card title="Sales by category" sub="Food sales, before discounts">
          {s.categories.length ? <HBars rows={s.categories.slice(0, 8).map((c) => ({ label: c._id, value: c.revenue }))} format={compactMoney} /> : <p className="text-sm text-muted">No sales yet.</p>}
        </Card>

        <div className="flex flex-col gap-5">
          <Card title="Payment mix" sub="Share of orders">
            {s.byMethod.length
              ? <ShareBar parts={s.byMethod.map((m) => ({ label: METHOD[m._id]?.[0] || m._id, color: METHOD[m._id]?.[1] || C3, value: m.orders, note: `${count(m.orders)} · ${compactMoney(m.value)}` }))} />
              : <p className="text-sm text-muted">No payments yet.</p>}
          </Card>
          <Card title="Operations">
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center gap-2"><Timer size={16} className="text-brand" />In progress<b className="ml-auto">{s.ops.inProgress}</b></li>
              <li className="flex items-center gap-2"><XCircle size={16} className="text-tomato dark:text-carrot" />Cancelled<b className="ml-auto">{s.ops.cancelled} · {pct(s.ops.cancelRate)}</b></li>
              <li className="flex items-center gap-2"><PackageX size={16} className="text-muted" />Dishes sold out<b className="ml-auto">{s.ops.soldOut}</b></li>
              <li className="flex items-center gap-2"><UtensilsCrossed size={16} className="text-muted" />Customers<b className="ml-auto">{count(s.customers.total)} · +{count(s.customers.new)} new</b></li>
            </ul>
          </Card>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3" title="Best sellers" sub="By food sales">
          {s.topDishes.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted"><tr><th className="pb-2">#</th><th className="pb-2">Dish</th><th className="pb-2 text-right">Sold</th><th className="pb-2 text-right">Sales</th><th className="pb-2 text-right">Est. margin</th></tr></thead>
                <tbody>
                  {s.topDishes.map((d, i) => (
                    <tr key={d._id} className="border-t border-line">
                      <td className="py-2 font-poster text-lg text-brand">{i + 1}</td>
                      <td className="py-2 font-bold">{d._id}</td>
                      <td className="py-2 text-right tabular-nums">{count(d.sold)}</td>
                      <td className="py-2 text-right tabular-nums">{money(d.revenue)}</td>
                      <td className="py-2 text-right tabular-nums text-muted">{money(Math.round(d.revenue * (1 - a.foodCostPct / 100)))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="text-sm text-muted">No sales yet.</p>}
        </Card>
        <Card className="lg:col-span-2" title="Latest orders">
          {s.recent.length ? (
            <ul className="space-y-2.5">
              {s.recent.map((o) => (
                <li key={o._id} className="flex items-center gap-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{o.orderNumber}</p>
                    <p className="truncate text-xs text-muted">{time(o.createdAt)} · {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</p>
                  </div>
                  <div className="text-right"><p className="font-bold tabular-nums">{money(o.bill.total)}</p><StatusPill s={o.status} /></div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">No orders yet.</p>}
        </Card>
      </div>

      <p className="flex items-start gap-2 text-xs text-muted">
        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
        Costs are estimates from backend/.env: food {a.foodCostPct}% of sales, packaging {money(a.packagingPerOrder)} and rider {money(a.riderPayoutPerOrder)} per order, payment fees {a.gatewayFeePct}% of online payments, fixed costs {money(a.fixedCostsMonthly)} a month. Change them there and restart the server.
      </p>
    </div>
  );
}

/* ---------- Orders ---------- */

const ORDER_FILTERS = [['', 'All'], ['active', 'Active'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']] as const;

function OrdersTab({ patch }: { patch: (path: string, body: object, reload: () => void) => void }) {
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const query = new URLSearchParams({ ...(status && { status }), ...(q.trim() && { q: q.trim() }) }).toString();
  const orders = useFetch<AdminOrder[]>(`/admin/orders${query ? `?${query}` : ''}`, 10000);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {ORDER_FILTERS.map(([v, label]) => <button key={v} onClick={() => setStatus(v)} aria-pressed={status === v} className={`chip ${status === v ? 'chip-on' : ''}`}>{label}</button>)}
        <label className="relative ml-auto w-full sm:w-64">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order number" aria-label="Search order number" className="input !py-2.5 pl-9" />
        </label>
      </div>
      {orders.loading && !orders.data && <Skeletons n={4} h="h-20" />}
      {orders.data && !orders.data.length && <Empty icon={ClipboardList} title="No orders match">Try another filter.</Empty>}
      <div className="space-y-3">
        {orders.data?.map((o) => (
          <div key={o._id} className="card flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 font-bold">{o.orderNumber} <StatusPill s={o.status} /></p>
              <p className="mt-0.5 text-xs text-muted">{time(o.createdAt)}{o.user ? ` · ${o.user.name}` : ''} · {o.address?.line}</p>
              <p className="mt-1 text-xs">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</p>
            </div>
            <span className="text-sm font-bold">{money(o.bill.total)} · {o.payment.method.toUpperCase()} · {o.payment.status.replace('_', ' ')}</span>
            {['delivered', 'cancelled', 'awaiting_payment'].includes(o.status) ? null : (
              <select className="input !w-auto" aria-label={`Status of ${o.orderNumber}`} value={o.status} onChange={(e) => patch(`/admin/orders/${o._id}`, { status: e.target.value }, orders.reload)}>
                {NEXT.map((n) => <option key={n} value={n}>{STATUS_LABEL[n]}</option>)}
              </select>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Menu ---------- */

function MenuTab({ patch }: { patch: (path: string, body: object, reload: () => void) => void }) {
  const { toast } = useApp();
  const dishes = useFetch<Dish[]>('/admin/dishes');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [stock, setStock] = useState<'all' | 'in' | 'out'>('all');
  const [editor, setEditor] = useState<{ dish: Dish | null; category?: string } | null>(null);
  const [confirmId, setConfirmId] = useState('');
  const cats = useMemo(() => [...new Set(dishes.data?.map((d) => d.category))], [dishes.data]);
  const list = dishes.data?.filter((d) => (!cat || d.category === cat)
    && (stock === 'all' || (stock === 'in') === d.available)
    && d.name.toLowerCase().includes(q.trim().toLowerCase()));
  const groups = cats.map((c) => [c, list?.filter((d) => d.category === c) || []] as const).filter(([, ds]) => ds.length);

  const remove = async (d: Dish) => {
    try {
      await api(`/admin/dishes/${d._id}`, 'DELETE');
      toast(`${d.name} removed from the menu`);
      setConfirmId('');
      dishes.reload();
    } catch (e) {
      toast((e as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative w-full sm:w-64">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search dishes" aria-label="Search dishes" className="input !py-2.5 pl-9" />
        </label>
        <select value={cat} onChange={(e) => setCat(e.target.value)} className="input !w-auto !py-2.5" aria-label="Category">
          <option value="">All categories ({cats.length})</option>
          {cats.map((c) => <option key={c}>{c}</option>)}
        </select>
        {(['all', 'in', 'out'] as const).map((v) => <button key={v} onClick={() => setStock(v)} aria-pressed={stock === v} className={`chip ${stock === v ? 'chip-on' : ''}`}>{v === 'all' ? 'All' : v === 'in' ? 'In stock' : 'Sold out'}</button>)}
        <button onClick={() => setEditor({ dish: null, category: cat || undefined })} className="btn-primary ml-auto !py-2.5"><Plus size={16} />Add dish</button>
      </div>

      {dishes.loading && <Skeletons h="h-20" />}
      {list && !list.length && <Empty title="No dishes match">Try another search or filter.</Empty>}

      {groups.map(([c, ds]) => (
        <section key={c}>
          <div className="mb-2 mt-6 flex items-center gap-3">
            <h3 className="font-display text-xl font-bold">{c}</h3>
            <span className="rounded-full bg-raised px-2.5 py-0.5 text-xs font-bold text-muted">{ds.length}</span>
            <span className="h-px flex-1 bg-line" />
            <button onClick={() => setEditor({ dish: null, category: c })} className="chip !px-3 !py-1.5 text-xs"><Plus size={14} />Add to {c}</button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {ds.map((d) => (
              <div key={d._id} className={`card flex flex-wrap items-center gap-3 p-3 ${d.available ? '' : 'opacity-75'}`}>
                <img src={d.image} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-2xl bg-raised object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{d.name}</p>
                  <p className="text-xs text-muted">{d.isVeg ? 'Veg' : 'Non-veg'} · ★ {d.rating} ({d.ratingCount})</p>
                </div>
                <label className="sr-only" htmlFor={`price-${d._id}`}>Price of {d.name}</label>
                <span className="text-sm text-muted">₹</span>
                <input key={d.price} id={`price-${d._id}`} type="number" min={1} defaultValue={d.price} className="input !w-20 !px-2 !py-2" onBlur={(e) => Number(e.target.value) !== d.price && Number(e.target.value) >= 1 && patch(`/admin/dishes/${d._id}`, { price: Number(e.target.value) }, dishes.reload)} />
                <button onClick={() => patch(`/admin/dishes/${d._id}`, { available: !d.available }, dishes.reload)} className={`chip !px-3 ${d.available ? 'text-forest dark:text-kiwi' : 'text-tomato dark:text-carrot'}`}>{d.available ? 'In stock' : 'Sold out'}</button>
                <div className="flex w-full justify-end gap-2 border-t border-line pt-2">
                  {confirmId === d._id ? (
                    <>
                      <span className="mr-auto self-center text-xs font-bold">Remove {d.name} from the menu?</span>
                      <button onClick={() => setConfirmId('')} className="chip !px-3 !py-1.5 text-xs">Keep</button>
                      <button onClick={() => remove(d)} className="chip !border-tomato !bg-tomato !px-3 !py-1.5 text-xs text-white">Remove</button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => setEditor({ dish: d })} className="chip !px-3 !py-1.5 text-xs"><Pencil size={13} />Edit</button>
                      <button onClick={() => setConfirmId(d._id)} className="chip !px-3 !py-1.5 text-xs text-tomato dark:text-carrot"><Trash2 size={13} />Remove</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      <DishEditor
        open={Boolean(editor)} dish={editor?.dish || null} category={editor?.category} categories={cats}
        onClose={() => setEditor(null)}
        onSaved={(saved, isNew) => { setEditor(null); dishes.reload(); toast(isNew ? `${saved.name} added to ${saved.category}` : `${saved.name} saved`); }}
      />
    </div>
  );
}

/* ---------- Shell ---------- */

const TABS = [['overview', 'Overview', BarChart3], ['orders', 'Orders', ClipboardList], ['menu', 'Menu', UtensilsCrossed]] as const;

function Dashboard() {
  const { toast, user } = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('overview');
  const [days, setDays] = useState(30);
  const stats = useFetch<Stats>(tab === 'overview' ? `/admin/stats?days=${days}` : null, 30000);

  const patch = async (path: string, body: object, reload: () => void) => {
    try {
      await api(path, 'PATCH', body);
      reload();
    } catch (e) {
      toast((e as Error).message);
    }
  };

  return (
    <div className="wrap pb-10 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Veloz business</p>
          <h1 className="text-4xl sm:text-5xl">Dashboard</h1>
          <p className="mt-1 text-sm text-muted">Signed in as {user?.email}</p>
        </div>
        {tab === 'overview' && (
          <div className="flex items-center gap-2">
            <div className="flex rounded-full border-2 border-line bg-surface p-1" role="group" aria-label="Time range">
              {[7, 30, 90].map((d) => (
                <button key={d} onClick={() => setDays(d)} aria-pressed={days === d} className={`relative rounded-full px-4 py-1.5 text-sm font-extrabold transition ${days === d ? 'text-bg' : 'text-muted hover:text-ink'}`}>
                  {days === d && <motion.span layoutId="range-pill" className="absolute inset-0 -z-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
                  <span className="relative">{d}d</span>
                </button>
              ))}
            </div>
            <button onClick={stats.reload} className="chip !p-2.5" aria-label="Refresh"><RefreshCw size={16} /></button>
          </div>
        )}
      </div>

      <div className="mt-5 flex gap-2 border-b-2 border-line pb-3">
        {TABS.map(([t, label, Icon]) => <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={`chip ${tab === t ? 'chip-on' : ''}`}><Icon size={16} />{label}</button>)}
      </div>

      <div className="mt-6">
        {tab === 'overview' && (stats.error && !stats.data
          ? <Empty icon={AlertTriangle} title="Could not load the dashboard">{stats.error}</Empty>
          : !stats.data ? <div className="space-y-4"><Skeletons n={4} h="h-28" /><Skeletons n={2} h="h-72" /></div> : <Overview s={stats.data} />)}
        {tab === 'orders' && <OrdersTab patch={patch} />}
        {tab === 'menu' && <MenuTab patch={patch} />}
      </div>
    </div>
  );
}

export default function Admin() {
  const { user, authReady, setAuthOpen } = useApp();
  if (!authReady) return <div className="wrap pt-8"><Skeletons /></div>;
  if (user?.role !== 'admin') {
    return (
      <div className="wrap pt-8">
        <Empty icon={ShieldAlert} title="Admins only">
          <p>Sign in with the admin account set in backend/.env.</p>
          {!user && <button onClick={() => setAuthOpen(true)} className="btn-primary mt-4">Sign in</button>}
        </Empty>
      </div>
    );
  }
  return <Dashboard />;
}
