import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { api, tokenStore } from '../lib/api';
import type { Dish, User } from '../lib/types';

export interface CartLine { dishId: string; name: string; price: number; image: string; isVeg: boolean; calories: number; protein: number; quantity: number }
export const toLine = (d: Dish, quantity = 1): CartLine => ({
  dishId: d._id, name: d.name, price: d.price, image: d.image, isVeg: d.isVeg, calories: d.calories, protein: d.protein, quantity,
});

function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(value)); }, [key, value]);
  return [value, setValue] as const;
}

function useAppState() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [vegMode, setVegMode] = useStored('veloz-veg', false);
  const [cart, setCart] = useStored<CartLine[]>('veloz-bag', []);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(() => !tokenStore.get());
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [toastMsg, setToast] = useState('');
  const [openDish, setOpenDish] = useState<Dish | null>(null);

  const toast = useCallback((m: string) => setToast(m), []);
  useEffect(() => {
    if (!toastMsg) return;
    const id = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(id);
  }, [toastMsg]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('veloz-theme', dark ? 'dark' : 'light');
  }, [dark]);

  // Switch the theme in one step: every element's own colour transition is turned off for that
  // instant (otherwise each fades at its own speed), and the browser cross-fades the whole page at once.
  const toggleDark = useCallback(() => {
    const root = document.documentElement;
    const next = !root.classList.contains('dark');
    const apply = () => {
      root.classList.add('theme-switching');
      root.classList.toggle('dark', next);
      flushSync(() => setDark(next));
      void root.offsetHeight; // apply the new colours while transitions are off
      requestAnimationFrame(() => root.classList.remove('theme-switching'));
    };
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (doc.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) doc.startViewTransition(apply);
    else apply();
  }, []);
  useEffect(() => { document.documentElement.classList.toggle('veg', vegMode); }, [vegMode]);

  const refreshUser = useCallback(async () => {
    if (tokenStore.get()) {
      try {
        setUser(await api<User>('/auth/me'));
      } catch (e) {
        if ((e as Error).message.includes('sign in')) tokenStore.set(null);
      }
    }
    setAuthReady(true);
  }, []);
  useEffect(() => { void refreshUser(); }, [refreshUser]);

  const signIn = (token: string, u: User) => { tokenStore.set(token); setUser(u); setAuthOpen(false); };
  const signOut = () => { tokenStore.set(null); setUser(null); setCart([]); };

  const addDish = (dish: Dish) => {
    if (!cart.some((l) => l.dishId === dish._id)) toast(`${dish.name} added`);
    setCart((lines) => (lines.some((l) => l.dishId === dish._id)
      ? lines.map((l) => (l.dishId === dish._id ? { ...l, quantity: Math.min(20, l.quantity + 1) } : l))
      : [...lines, toLine(dish)]));
  };

  const changeQty = (dishId: string, delta: number) =>
    setCart((lines) => lines
      .map((l) => (l.dishId === dishId ? { ...l, quantity: Math.min(20, l.quantity + delta) } : l))
      .filter((l) => l.quantity > 0));

  const totals = useMemo(() => cart.reduce(
    (t, l) => ({
      count: t.count + l.quantity,
      subtotal: t.subtotal + l.price * l.quantity,
      calories: t.calories + l.calories * l.quantity,
      protein: t.protein + l.protein * l.quantity,
    }),
    { count: 0, subtotal: 0, calories: 0, protein: 0 },
  ), [cart]);

  const toggleFavorite = async (dishId: string) => {
    if (!user) return setAuthOpen(true);
    try {
      setUser(await api<User>(`/auth/favorites/${dishId}`, 'POST'));
    } catch (e) {
      toast((e as Error).message);
    }
  };

  return {
    dark, toggleDark, vegMode, toggleVeg: () => setVegMode((v) => !v),
    user, setUser, authReady, signIn, signOut, refreshUser, toggleFavorite,
    cart, totals, addDish, changeQty, clearCart: () => setCart([]), setCart,
    openDish, setOpenDish,
    cartOpen, setCartOpen, searchOpen, setSearchOpen, authOpen, setAuthOpen, toast, toastMsg,
  };
}

const Ctx = createContext<ReturnType<typeof useAppState> | null>(null);
export const AppProvider = ({ children }: { children: ReactNode }) => <Ctx.Provider value={useAppState()}>{children}</Ctx.Provider>;
export const useApp = () => useContext(Ctx)!;
