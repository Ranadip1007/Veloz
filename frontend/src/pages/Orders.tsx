import { motion } from 'framer-motion';
import { Bike, Check, ChefHat, CreditCard, Home, Lock, Package, Receipt, Smartphone } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { toLine, useApp } from '../context/AppContext';
import { api, money, useFetch } from '../lib/api';
import { STATUS_LABEL } from '../lib/types';
import type { Dish, Order, OrderStatus } from '../lib/types';
import { Empty, Photo, Skeletons, VegMark } from '../components/ui';
import { VelozPay } from '../components/VelozPay';

// Matches the backend: a cash order can be paid online until it is delivered.
const PAY_EARLY: OrderStatus[] = ['placed', 'preparing', 'picked_up', 'on_the_way'];

const STEPS = [['placed', Receipt], ['preparing', ChefHat], ['picked_up', Package], ['on_the_way', Bike], ['delivered', Home]] as const;

function SignInGate({ children }: { children: ReactNode }) {
  const { user, authReady, setAuthOpen } = useApp();
  if (!authReady) return <div className="wrap pt-8"><Skeletons n={2} /></div>;
  if (!user) return <div className="wrap pt-8"><Empty icon={Lock} title="Sign in to see your orders"><button onClick={() => setAuthOpen(true)} className="btn-primary">Sign in</button></Empty></div>;
  return children;
}

function useReorder() {
  const { setCart, setCartOpen, toast } = useApp();
  return async (order: Order) => {
    try {
      // Rebuild from the live menu so prices and availability are current.
      const menu = await api<Dish[]>('/menu');
      const lines = order.items.flatMap((i) => {
        const d = menu.find((m) => m._id === i.dish && m.available);
        return d ? [toLine(d, i.quantity)] : [];
      });
      if (!lines.length) return toast('Those dishes are not available right now');
      setCart(lines);
      setCartOpen(true);
    } catch (e) {
      toast((e as Error).message);
    }
  };
}

function List() {
  const { data, loading, error } = useFetch<Order[]>('/orders', 10000);
  const reorder = useReorder();
  return (
    <div className="wrap max-w-3xl pt-8">
      <h1 className="mb-5 text-3xl font-extrabold">Your orders</h1>
      {loading ? <Skeletons n={2} h="h-32" /> : !data ? <Empty title="Couldn't load orders">{error}</Empty> : !data.length ? <Empty icon={Receipt} title="No orders yet"><Link to="/" className="btn-primary">Order something</Link></Empty> : (
        <div className="space-y-4">
          {data.map((o) => (
            <div key={o._id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{o.items.length === 1 ? o.items[0].name : `${o.items[0].name} + ${o.items.length - 1} more`}</h2>
                  <p className="text-xs text-muted">{new Date(o.createdAt).toLocaleString('en-IN')} · {o.orderNumber}</p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${o.status === 'cancelled' ? 'bg-tomato/15 text-tomato dark:text-carrot' : o.status === 'delivered' ? 'bg-forest/15 dark:bg-kiwi/20 text-forest dark:text-kiwi' : 'bg-brand/15 text-brand'}`}>{STATUS_LABEL[o.status]}</span>
              </div>
              <p className="mt-2 text-sm text-muted">{o.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="mr-auto font-extrabold">{money(o.bill.total)}</span>
                <button onClick={() => reorder(o)} className="btn-ghost !py-2">Reorder</button>
                <Link to={`/orders/${o.orderNumber}`} className="btn-primary !py-2">Details</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const CONFETTI = ['#ffc926', '#f3e8cc', '#f96015', '#d52518', '#18542a', '#9a8c05'];
const Confetti = () => (
  <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden motion-reduce:hidden">
    {Array.from({ length: 60 }, (_, i) => (
      <motion.span key={i} className="absolute top-0 h-3 w-2 rounded-sm" style={{ left: `${(i * 37) % 100}%`, background: CONFETTI[i % CONFETTI.length] }}
        initial={{ y: -20, opacity: 1 }} animate={{ y: '105vh', rotate: 360 + i * 20, opacity: 0 }} transition={{ duration: 2 + (i % 7) * 0.25, delay: (i % 10) * 0.06, ease: 'easeIn' }} />
    ))}
  </div>
);

function Detail({ number }: { number: string }) {
  const { toast, refreshUser, user } = useApp();
  const { data: order, loading, error, setData } = useFetch<Order>(`/orders/${number}`, 5000);
  const [payWith, setPayWith] = useState<'upi' | 'card' | null>(null);
  const fresh = (useLocation().state as { fresh?: boolean } | null)?.fresh;
  useEffect(() => { if (order?.status === 'delivered') void refreshUser(); }, [order?.status, refreshUser]);

  if (loading) return <div className="wrap pt-8"><Skeletons n={2} /></div>;
  if (!order) return <div className="wrap pt-8"><Empty title="Couldn't load this order">{error}</Empty></div>;
  const step = STEPS.findIndex(([s]) => s === order.status);

  const cancel = async () => {
    try {
      setData(await api<Order>(`/orders/${number}/cancel`, 'POST'));
      void refreshUser();
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const paid = (o: Order) => {
    setPayWith(null);
    setData(o);
    toast('Payment received. Thank you!');
  };

  const canPayOnline = order.payment.status === 'pending'
    && (order.status === 'awaiting_payment' || (order.payment.method === 'cod' && PAY_EARLY.includes(order.status)));

  const paymentText ={ paid: 'paid', refund_due: 'refund pending', pending: 'unpaid' }[order.payment.status];

  return (
    <div className="wrap max-w-2xl space-y-5 pt-8">
      {fresh && <Confetti />}
      <div className="card p-4 text-center sm:p-6">
        <p className="text-sm font-bold text-muted">Order {order.orderNumber}</p>
        <h1 className="mt-1 text-3xl font-extrabold">{STATUS_LABEL[order.status]}</h1>
        {order.scheduledFor && <p className="text-sm text-muted">Scheduled for {new Date(order.scheduledFor).toLocaleString('en-IN')}</p>}
        {step >= 0 && (
          <ol className="relative mt-8 grid grid-cols-5">
            <li aria-hidden className="absolute left-[10%] right-[10%] top-5 h-1 rounded bg-raised">
              <motion.div className="h-full rounded bg-gradient-to-r from-brand to-brand2" animate={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} transition={{ duration: 0.8 }} />
            </li>
            {STEPS.map(([s, Icon], i) => {
              const pulsing = i === step && s !== 'delivered';
              return (
                <li key={s} aria-current={i === step ? 'step' : undefined} className="relative flex flex-col items-center gap-2">
                  <motion.span animate={pulsing ? { scale: [1, 1.18, 1] } : { scale: 1 }} transition={{ repeat: pulsing ? Infinity : 0, duration: 1.4 }} className={`grid h-11 w-11 place-items-center rounded-full ${i <= step ? 'bg-brand text-white' : 'bg-raised text-muted'}`}>
                    {i < step ? <Check size={18} /> : <Icon size={18} />}
                  </motion.span>
                  <span className="text-[10px] font-bold sm:text-xs">{STATUS_LABEL[s]}</span>
                </li>
              );
            })}
          </ol>
        )}
        {(order.status === 'placed' || order.status === 'awaiting_payment') && <button onClick={cancel} className="mt-6 text-sm font-bold text-tomato dark:text-carrot underline">Cancel order</button>}
        {order.payment.status === 'refund_due' && <p className="mt-4 text-sm font-semibold text-muted">A refund of {money(order.bill.total)} is pending.</p>}
      </div>
      {canPayOnline && (
        <div className="card p-5">
          <h2 className="text-lg font-bold">{order.status === 'awaiting_payment' ? 'Complete your payment' : 'Pay online now'}</h2>
          <p className="mt-1 text-sm text-muted">
            {order.status === 'awaiting_payment'
              ? 'Your payment did not go through. Try again to confirm the order.'
              : `Skip the cash. Pay ${money(order.bill.total)} before the rider arrives, or pay cash on delivery as planned.`}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button onClick={() => setPayWith('upi')} className="btn-primary"><Smartphone size={18} />Pay by UPI</button>
            <button onClick={() => setPayWith('card')} className="btn-ghost"><CreditCard size={18} />Pay by card</button>
          </div>
        </div>
      )}
      <VelozPay order={payWith ? order : null} method={payWith || 'upi'} name={user?.name || ''} onClose={() => setPayWith(null)} onPaid={paid} />
      <div className="card p-5">
        <h2 className="text-lg font-bold">Your items</h2>
        {order.items.map((i) => (
          <div key={i.dish} className="mt-3 flex items-center gap-3">
            <Photo src={i.image} alt="" className="h-12 w-12 rounded-xl" />
            <VegMark veg={i.isVeg} />
            <span className="flex-1 text-sm font-semibold">{i.quantity} × {i.name}</span>
            <span className="text-sm">{money(i.price * i.quantity)}</span>
          </div>
        ))}
        <div className="mt-4 flex justify-between gap-3 border-t border-line pt-4 font-extrabold">
          <span>Total ({order.payment.method.toUpperCase()}{order.payment.demo && ', demo'} · {paymentText})</span>
          <span>{money(order.bill.total)}</span>
        </div>
        {order.payment.instrument && <p className="mt-2 text-xs text-muted">Paid with {order.payment.instrument} · Transaction {order.payment.gatewayPaymentId}</p>}
        <p className="mt-3 text-sm text-muted">{order.address.tag}: {order.address.line}</p>
      </div>
      <Link to="/orders" className="btn-ghost w-full">All orders</Link>
    </div>
  );
}

export default function Orders() {
  const { number } = useParams();
  return <SignInGate>{number ? <Detail number={number} /> : <List />}</SignInGate>;
}
