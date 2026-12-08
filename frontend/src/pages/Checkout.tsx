import { motion } from 'framer-motion';
import { Banknote, Check, Coins, CreditCard, Leaf, Lock, ShoppingBag, Smartphone, Tag, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { api, money, useFetch } from '../lib/api';
import type { Address, Bill, Coupon, Order, User } from '../lib/types';
import { Empty, Skeletons } from '../components/ui';
import { VelozPay } from '../components/VelozPay';

const METHODS = [
  ['upi', 'UPI', 'GPay, PhonePe, Paytm', Smartphone],
  ['card', 'Card', 'Credit or debit', CreditCard],
  ['cod', 'Cash', 'Pay on delivery', Banknote],
] as const;

interface Quote { bill: Bill; couponCode?: string; couponError?: string | null; paymentMode: string }

function CheckoutForm({ user }: { user: User }) {
  const { cart, clearCart, toast, refreshUser, setUser } = useApp();
  const navigate = useNavigate();
  const [address, setAddress] = useState<Address>(user.addresses[0] || { tag: 'Home', line: '', landmark: '' });
  const [method, setMethod] = useState<'upi' | 'card' | 'cod'>('upi');
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState('');
  const [tip, setTip] = useState(0);
  const [useCoins, setUseCoins] = useState(false);
  const [noCutlery, setNoCutlery] = useState(true);
  const [when, setWhen] = useState('');
  const [instructions, setInstructions] = useState('');
  const [split, setSplit] = useState(1);
  const [quote, setQuote] = useState<Quote>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState<Order | null>(null);
  const { data: coupons } = useFetch<Coupon[]>('/coupons');

  const applyCode = (c: string) => { setCode(c); setApplied(c); };
  const removeCode = () => { setCode(''); setApplied(''); };

  const items = cart.map((l) => ({ dishId: l.dishId, quantity: l.quantity }));
  const payload = JSON.stringify({ items, couponCode: applied, tip, useCoins });
  useEffect(() => {
    if (!JSON.parse(payload).items.length) return;
    let live = true;
    api<Quote>('/orders/quote', 'POST', JSON.parse(payload))
      .then((q) => { if (live) { setQuote(q); setError(''); } })
      .catch((e: Error) => { if (live) { setQuote(undefined); setError(e.message); } });
    return () => { live = false; };
  }, [payload]);

  const finish = (order: Order) => {
    clearCart();
    void refreshUser();
    navigate(`/orders/${order.orderNumber}`, { replace: true, state: { fresh: true } });
  };

  const abandon = async (order: Order) => {
    await api(`/orders/${order.orderNumber}/cancel`, 'POST').catch(() => {});
    void refreshUser();
    toast('Payment cancelled. Your cart is saved.');
  };

  const placeOrder = async () => {
    if (address.line.trim().length < 8) return toast('Enter a complete delivery address');
    setBusy(true);
    try {
      const { order } = await api<{ order: Order }>('/orders', 'POST', {
        items, couponCode: quote?.couponCode, tip, useCoins, noCutlery, instructions, address,
        paymentMethod: method,
        scheduledFor: when ? new Date(when).toISOString() : undefined,
      });
      if (!user.addresses.length) {
        void api<User>('/auth/me', 'PATCH', { addresses: [address] }).then(setUser).catch(() => {});
      }
      if (order.status === 'awaiting_payment') setPaying(order); // opens Veloz Pay
      else finish(order);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // Closing the payment window before paying cancels the order and keeps the cart.
  const closePayment = () => {
    if (paying) void abandon(paying);
    setPaying(null);
  };

  const bill = quote?.bill;
  const rows: [string, number][] = bill ? [
    ['Item total', bill.subtotal], ['Delivery fee', bill.deliveryFee], ['Platform fee', bill.platformFee], ['GST', bill.taxes],
    ['Rider tip', bill.tip], ['Coupon discount', -bill.discount], ['Veloz Coins', -bill.coinsUsed],
  ] : [];

  return (
    <div className="wrap grid gap-6 pt-8 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-5">
        <h1 className="text-3xl font-extrabold">Checkout</h1>
        <div className="card space-y-3 p-5">
          <h2 className="text-lg font-bold">Delivery address</h2>
          <div className="flex gap-2">
            {['Home', 'Work', 'Other'].map((t) => <button key={t} onClick={() => setAddress({ ...address, tag: t })} aria-pressed={address.tag === t} className={`chip ${address.tag === t ? 'chip-on' : ''}`}>{t}</button>)}
          </div>
          <textarea className="input" rows={2} maxLength={250} value={address.line} onChange={(e) => setAddress({ ...address, line: e.target.value })} placeholder="Flat, building, street, area, city" aria-label="Address" />
          <input className="input" maxLength={100} value={address.landmark} onChange={(e) => setAddress({ ...address, landmark: e.target.value })} placeholder="Landmark (optional)" aria-label="Landmark" />
        </div>
        <div className="card space-y-3 p-5">
          <h2 className="text-lg font-bold">Preferences</h2>
          <label className="block text-sm font-semibold">Schedule (leave empty to deliver now)
            <input type="datetime-local" className="input mt-1" value={when} onChange={(e) => setWhen(e.target.value)} />
          </label>
          <input className="input" maxLength={200} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Cooking or delivery instructions" aria-label="Instructions" />
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={noCutlery} onChange={(e) => setNoCutlery(e.target.checked)} className="h-4 w-4 accent-green-600" /><Leaf size={16} className="text-forest dark:text-kiwi" />Skip cutlery and cut plastic waste</label>
        </div>
        <div className="card p-5">
          <h2 className="mb-3 text-lg font-bold">Payment method</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {METHODS.map(([id, label, sub, Icon]) => (
              <motion.button whileTap={{ scale: 0.96 }} key={id} onClick={() => setMethod(id)} aria-pressed={method === id} className={`rounded-2xl border-2 p-4 text-left transition ${method === id ? 'border-brand bg-brand/10' : 'border-line'}`}>
                <Icon className="text-brand" />
                <p className="mt-2 font-bold">{label}</p>
                <p className="text-xs text-muted">{sub}</p>
              </motion.button>
            ))}
          </div>
          {quote?.paymentMode === 'veloz' && method !== 'cod' && <p className="mt-3 text-xs font-semibold text-carrot">Secured by Veloz Pay, in test mode: no real money moves. Test UPI IDs and cards are shown in the payment window.</p>}
          {method === 'cod' && <p className="mt-3 text-xs text-muted">Pay cash to the rider, or pay online from the order page any time before delivery.</p>}
          {quote?.paymentMode === 'disabled' && method !== 'cod' && <p className="mt-3 text-xs font-semibold text-tomato dark:text-carrot">Online payments are not configured. Please pay by cash.</p>}
        </div>
      </div>

      <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
        <div className="card p-5">
          <h2 className="text-lg font-bold">Your order</h2>
          <ul className="mt-2 space-y-1 text-sm text-muted">
            {cart.map((l) => <li key={l.dishId} className="flex justify-between gap-3"><span>{l.quantity} × {l.name}</span><span>{money(l.price * l.quantity)}</span></li>)}
          </ul>
          <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); setApplied(code.trim().toUpperCase()); }}>
            <input className="input uppercase" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Coupon code" aria-label="Coupon code" />
            <button className="btn-ghost">Apply</button>
          </form>
          {quote?.couponError && <p className="mt-2 text-xs font-bold text-tomato dark:text-carrot">{quote.couponError}</p>}
          {quote?.couponCode && (
            <p className="mt-2 flex items-center gap-2 text-xs font-bold text-forest dark:text-kiwi">
              {quote.couponCode} applied
              <button type="button" onClick={removeCode} className="inline-flex items-center gap-0.5 text-muted underline"><X size={12} />Remove</button>
            </p>
          )}
          {coupons && coupons.length > 0 && (
            <div className="mt-3">
              <p className="flex items-center gap-1.5 text-sm font-bold"><Tag size={14} className="text-brand" />Available offers</p>
              <ul className="mt-2 space-y-2">
                {coupons.map((c) => {
                  const on = applied === c.code;
                  return (
                    <li key={c.code}>
                      <button
                        type="button"
                        onClick={() => (on ? removeCode() : applyCode(c.code))}
                        aria-pressed={on}
                        className={`flex w-full items-start justify-between gap-3 rounded-2xl border-2 border-dashed p-3 text-left transition ${on ? 'border-brand bg-brand/10' : 'border-line hover:border-brand'}`}
                      >
                        <span className="min-w-0">
                          <span className="block font-mono text-sm font-bold">{c.code}</span>
                          <span className="block text-xs font-semibold">{c.title}</span>
                          <span className="block text-xs text-muted">{c.description}</span>
                        </span>
                        <span className={`shrink-0 text-xs font-bold ${on ? 'text-forest dark:text-kiwi' : 'text-brand'}`}>
                          {on ? <span className="inline-flex items-center gap-1"><Check size={14} />Applied</span> : 'Apply'}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <label className="mt-3 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={useCoins} onChange={(e) => setUseCoins(e.target.checked)} className="h-4 w-4 accent-amber-500" /><Coins size={16} className="text-gold" />Use coins (you have {user.coins})</label>
          <p className="mt-4 text-sm font-bold">Tip your rider</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {[0, 20, 30, 50].map((t) => <button key={t} onClick={() => setTip(t)} aria-pressed={tip === t} className={`chip !px-3 ${tip === t ? 'chip-on' : ''}`}>{t ? money(t) : 'None'}</button>)}
          </div>
          <dl className="mt-5 space-y-1.5 border-t border-line pt-4 text-sm">
            {rows.filter(([, v], i) => i < 2 || v !== 0).map(([k, v]) => (
              <div key={k} className={`flex justify-between ${v < 0 ? 'text-forest dark:text-kiwi' : 'text-muted'}`}><dt>{k}</dt><dd>{v < 0 ? `−${money(-v)}` : v ? money(v) : 'Free'}</dd></div>
            ))}
            <div className="flex justify-between pt-2 text-lg font-extrabold"><dt>To pay</dt><dd>{bill ? money(bill.total) : '—'}</dd></div>
          </dl>
          {error && <p role="alert" className="mt-2 text-sm font-bold text-tomato dark:text-carrot">{error}</p>}
          <button onClick={placeOrder} disabled={busy || !bill || (method !== 'cod' && quote?.paymentMode === 'disabled')} className="btn-primary mt-4 w-full">{busy ? 'Placing order…' : method === 'cod' ? 'Place order' : 'Pay now'}</button>
          {error && <button onClick={clearCart} className="mt-3 w-full text-sm font-bold text-muted underline">Empty cart and start over</button>}
        </div>
        {bill && (
          <div className="card p-5">
            <h3 className="flex items-center gap-2 font-bold"><Users size={18} className="text-brand" />Split with friends</h3>
            <label className="mt-2 block text-sm text-muted">{split} {split === 1 ? 'person' : 'people'} · <b className="text-ink">{money(Math.ceil(bill.total / split))} each</b>
              <input type="range" min={1} max={10} value={split} onChange={(e) => setSplit(Number(e.target.value))} className="mt-2 w-full accent-[rgb(var(--brand))]" />
            </label>
          </div>
        )}
      </aside>

      <VelozPay order={paying} method={method === 'card' ? 'card' : 'upi'} name={user.name} onClose={closePayment} onPaid={(o) => { setPaying(null); finish(o); }} />
    </div>
  );
}

export default function Checkout() {
  const { user, authReady, cart, setAuthOpen } = useApp();
  if (!authReady) return <div className="wrap pt-8"><Skeletons n={2} /></div>;
  if (!user) return <div className="wrap pt-8"><Empty icon={Lock} title="Sign in to checkout"><button onClick={() => setAuthOpen(true)} className="btn-primary">Sign in</button></Empty></div>;
  if (!cart.length) return <div className="wrap pt-8"><Empty icon={ShoppingBag} title="Your cart is empty"><Link to="/" className="btn-primary">Browse food</Link></Empty></div>;
  return <CheckoutForm user={user} />;
}
