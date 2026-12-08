import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, MailCheck, Minus, PartyPopper, Plus, ShoppingBag, Zap } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { api, money, useFetch } from '../lib/api';
import type { Dish, User } from '../lib/types';
import { Empty, FavButton, Modal, PasswordInput, Photo, QtyButton, useEta, VegMark } from './ui';

const FREE_DELIVERY_ABOVE = 199;

function CartDrawer() {
  const { cartOpen, setCartOpen, cart, totals, changeQty, user, setAuthOpen } = useApp();
  const eta = useEta();
  const navigate = useNavigate();
  const goal = user?.calorieGoal || 2000;
  const left = FREE_DELIVERY_ABOVE - totals.subtotal;
  const checkout = () => {
    setCartOpen(false);
    if (!user) return setAuthOpen(true);
    navigate('/checkout');
  };
  return (
    <Modal drawer open={cartOpen} onClose={() => setCartOpen(false)} title="Your cart">
      {!cart.length ? <Empty icon={ShoppingBag} title="Your cart is empty">Add something delicious to get started.</Empty> : (
        <div className="space-y-4">
          <p className="text-sm font-bold text-muted"><Zap size={15} className="mr-1 inline text-gold" fill="currentColor" />Arrives in about {eta} minutes</p>
          <div className="card p-4">
            <p className="text-sm font-bold">{left > 0 ? `Add ${money(left)} more for free delivery` : <span className="flex items-center gap-2"><PartyPopper size={16} className="text-gold" />Free delivery unlocked</span>}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-raised"><motion.div className="h-full bg-gradient-to-r from-sun via-carrot to-tomato" animate={{ width: `${Math.min(100, (totals.subtotal / FREE_DELIVERY_ABOVE) * 100)}%` }} /></div>
          </div>
          <AnimatePresence initial={false}>
            {cart.map((l) => (
              <motion.div layout key={l.dishId} exit={{ opacity: 0, x: 80 }} className="card flex items-center gap-3 p-3">
                <Photo src={l.image} alt={l.name} className="h-16 w-16 rounded-2xl" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-sm font-bold"><VegMark veg={l.isVeg} /><span className="truncate">{l.name}</span></p>
                  <p className="text-sm text-muted">{money(l.price * l.quantity)}</p>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-raised p-1.5">
                  <button onClick={() => changeQty(l.dishId, -1)} aria-label={`Remove one ${l.name}`}><Minus size={14} /></button>
                  <span className="w-5 text-center text-sm font-bold">{l.quantity}</span>
                  <button onClick={() => changeQty(l.dishId, 1)} aria-label={`Add one ${l.name}`}><Plus size={14} /></button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          <div className="card p-4">
            <p className="text-sm font-bold">Nutrition meter</p>
            <p className="text-xs text-muted">{totals.calories} kcal · {totals.protein}g protein · {Math.round((totals.calories / goal) * 100)}% of your {goal} kcal day</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-raised"><motion.div className={`h-full ${totals.calories > goal * 0.6 ? 'bg-carrot' : 'bg-kiwi'}`} animate={{ width: `${Math.min(100, (totals.calories / goal) * 100)}%` }} /></div>
          </div>
          <button onClick={checkout} className="btn-primary w-full !justify-between"><span>{money(totals.subtotal)} + fees</span><span>{user ? 'Checkout' : 'Sign in to checkout'} →</span></button>
        </div>
      )}
    </Modal>
  );
}

type AuthMode = 'login' | 'register' | 'forgot';
const AUTH_TITLE: Record<AuthMode, string> = { login: 'Welcome back', register: 'Create your account', forgot: 'Reset your password' };

function AuthModal() {
  const { authOpen, setAuthOpen, signIn, toast } = useApp();
  const [mode, setMode] = useState<AuthMode>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<{ message: string; devResetUrl?: string } | null>(null);
  const [email, setEmail] = useState('');
  const go = (m: AuthMode) => { setMode(m); setError(''); setSent(null); };
  const close = () => { setAuthOpen(false); go('login'); };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    try {
      if (mode === 'forgot') {
        setSent(await api<{ message: string; devResetUrl?: string }>('/auth/forgot-password', 'POST', body));
      } else {
        const { token, user } = await api<{ token: string; user: User }>(`/auth/${mode}`, 'POST', body);
        signIn(token, user);
        go('login');
        toast(`Welcome, ${user.name}!`);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={authOpen} onClose={close} title={AUTH_TITLE[mode]}>
      {mode === 'forgot' && sent ? (
        <div className="space-y-3 text-sm">
          <p className="flex items-start gap-2"><MailCheck size={18} className="mt-0.5 shrink-0 text-brand" />{sent.message}</p>
          {sent.devResetUrl && (
            <p className="rounded-2xl border-2 border-dashed border-line p-3 text-xs text-muted">
              Development mode, no email server set up. <a href={sent.devResetUrl} className="font-bold text-brand underline">Open the reset link</a> (also printed in the backend terminal).
            </p>
          )}
          <button onClick={() => go('login')} className="btn-ghost w-full">Back to sign in</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          {mode === 'forgot' && <p className="text-sm text-muted">Enter the email you signed up with and we'll send you a link to choose a new password.</p>}
          {mode === 'register' && <input name="name" className="input" placeholder="Your name" aria-label="Name" autoComplete="name" required />}
          <input name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" placeholder="Email" aria-label="Email" autoComplete="email" required />
          {mode !== 'forgot' && (
            <PasswordInput name="password" placeholder="Password (8+ characters)" aria-label="Password" minLength={8} maxLength={72} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required />
          )}
          {mode === 'login' && (
            <div className="text-right"><button type="button" onClick={() => go('forgot')} className="text-sm font-bold text-brand hover:underline">Forgot password?</button></div>
          )}
          {error && <p role="alert" className="text-sm font-semibold text-tomato dark:text-carrot">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Sign in'}</button>
        </form>
      )}
      {mode === 'register' && <p className="mt-3 text-center text-xs text-muted">You get 100 Veloz Coins for joining.</p>}
      {mode === 'forgot'
        ? !sent && <button onClick={() => go('login')} className="mt-4 w-full text-sm font-bold text-brand">Remembered it? Sign in</button>
        : <button onClick={() => go(mode === 'register' ? 'login' : 'register')} className="mt-4 w-full text-sm font-bold text-brand">{mode === 'register' ? 'Have an account? Sign in' : 'New here? Create an account'}</button>}
    </Modal>
  );
}

function DishSheet({ dish }: { dish: Dish }) {
  const { user, toast, cart, totals, setOpenDish, setCartOpen } = useApp();
  const inCart = cart.some((l) => l.dishId === dish._id);
  const goToCart = () => { setOpenDish(null); setCartOpen(true); };
  const reviews = useFetch<{ _id: string; userName: string; rating: number; comment: string }[]>(`/dishes/${dish._id}/reviews`);
  const eligibility = useFetch<{ canReview: boolean; reviewed: boolean }>(user ? `/dishes/${dish._id}/review-eligibility` : null);
  const review = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      await api(`/dishes/${dish._id}/reviews`, 'POST', Object.fromEntries(new FormData(form)));
      form.reset();
      reviews.reload();
      eligibility.reload();
      toast('Thanks for your review!');
    } catch (err) {
      toast((err as Error).message);
    }
  };
  return (
    <div className="space-y-4">
      <div className="relative">
        <Photo src={dish.image} alt={dish.name} className="aspect-[4/3] w-full rounded-3xl" />
        <div className="absolute right-3 top-3"><FavButton id={dish._id} /></div>
      </div>
      <p className="flex items-center gap-2 text-sm font-bold"><VegMark veg={dish.isVeg} />★ {dish.rating} ({dish.ratingCount})</p>
      <p className="text-sm text-muted">{dish.description}</p>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[['Calories', dish.calories], ['Protein', `${dish.protein}g`], ['Spice', ['None', 'Mild', 'Medium', 'Hot'][dish.spice]]].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-raised py-3"><p className="font-poster text-xl">{v}</p><p className="text-xs text-muted">{k}</p></div>
        ))}
      </div>
      <div className="flex items-center justify-between"><span className="font-poster text-3xl">{money(dish.price)}</span><QtyButton dish={dish} /></div>
      <AnimatePresence initial={false}>
        {inCart && (
          <motion.button key="go-to-cart" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} onClick={goToCart} className="btn-primary w-full !justify-between">
            <span className="flex items-center gap-2"><ShoppingBag size={18} />{totals.count} {totals.count === 1 ? 'item' : 'items'} · {money(totals.subtotal)}</span>
            <span className="flex items-center gap-1">Go to cart <ArrowRight size={18} /></span>
          </motion.button>
        )}
      </AnimatePresence>
      {reviews.data?.map((r) => (
        <div key={r._id} className="card p-3 text-sm"><b>{r.userName}</b> <span className="text-carrot">{'★'.repeat(r.rating)}</span><p className="text-muted">{r.comment}</p></div>
      ))}
      {user && eligibility.data?.canReview && (
        <form onSubmit={review} className="space-y-2 border-t border-line pt-4">
          <p className="text-sm font-bold">Had this? Rate it</p>
          <select name="rating" className="input" aria-label="Rating" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select>
          <input name="comment" className="input" maxLength={400} placeholder="How was it?" aria-label="Comment" />
          <button className="btn-ghost w-full">Post review</button>
        </form>
      )}
    </div>
  );
}

export function Overlays() {
  const { openDish, setOpenDish, toastMsg } = useApp();
  return (
    <>
      <Modal open={Boolean(openDish)} onClose={() => setOpenDish(null)} title={openDish?.name || ''}>
        {openDish && <DishSheet dish={openDish} />}
      </Modal>
      <CartDrawer />
      <AuthModal />
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[calc(.75rem+env(safe-area-inset-top))] z-[70] flex justify-center px-4">
        <AnimatePresence>
          {toastMsg && (
            <motion.div initial={{ y: -30, opacity: 0, scale: 0.8 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -20, opacity: 0, scale: 0.9 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }} className="rounded-full border-2 border-sun bg-ink px-5 py-2.5 text-sm font-bold text-bg shadow-block-sm">{toastMsg}</motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
