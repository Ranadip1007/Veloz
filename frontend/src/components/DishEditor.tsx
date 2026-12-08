import { ImageOff, Plus } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../lib/api';
import type { Dish } from '../lib/types';
import { Modal } from './ui';

const MEALS = [['B', 'Breakfast'], ['L', 'Lunch'], ['S', 'Snacks'], ['D', 'Dinner']] as const;
const MOODS = [['comfort', 'Comfort'], ['light', 'Light'], ['spicy', 'Spicy'], ['sweet', 'Sweet'], ['party', 'Party']] as const;
const SPICE = ['None', 'Mild', 'Medium', 'Hot'];
const NEW = '__new__';

type Draft = Pick<Dish, 'name' | 'category' | 'price' | 'image' | 'description' | 'isVeg' | 'isHealthy' | 'bestseller' | 'isNewLaunch' | 'isSignature' | 'available' | 'calories' | 'protein' | 'spice' | 'meals' | 'moods'>;

const blank = (category: string): Draft => ({
  name: '', category, price: 199, image: '', description: '', isVeg: true, isHealthy: false, bestseller: false,
  isNewLaunch: true, isSignature: false, available: true, calories: 400, protein: 12, spice: 0, meals: ['L', 'D'], moods: ['comfort'],
});

const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="block">
    <span className="mb-1 block text-xs font-extrabold text-muted">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
  </label>
);

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} aria-pressed={on} className={`chip !px-3 !py-1.5 text-xs ${on ? 'chip-on' : ''}`}>{children}</button>;
}

/**
 * Add or edit a dish. `dish` = edit that dish; otherwise a new dish, pre-set to `category` when given.
 * Categories come from the current menu; "New category" lets the admin type one.
 */
export function DishEditor({ open, dish, category, categories, onClose, onSaved }: {
  open: boolean; dish: Dish | null; category?: string; categories: string[]; onClose: () => void; onSaved: (d: Dish, isNew: boolean) => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={dish ? `Edit ${dish.name}` : 'Add a dish'}>
      {open && <Form key={dish?._id || category || 'new'} dish={dish} category={category} categories={categories} onSaved={onSaved} onCancel={onClose} />}
    </Modal>
  );
}

function Form({ dish, category, categories, onSaved, onCancel }: { dish: Dish | null; category?: string; categories: string[]; onSaved: (d: Dish, isNew: boolean) => void; onCancel: () => void }) {
  const [d, setD] = useState<Draft>(() => (dish ? { ...dish } : blank(category || categories[0] || '')));
  const [catMode, setCatMode] = useState(d.category && !categories.includes(d.category) ? NEW : d.category || NEW);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [imgOk, setImgOk] = useState(true);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const flip = (k: 'meals' | 'moods', v: string) => set(k, d[k].includes(v) ? d[k].filter((x) => x !== v) : [...d[k], v]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const saved = await api<Dish>(dish ? `/admin/dishes/${dish._id}` : '/admin/dishes', dish ? 'PUT' : 'POST', d);
      onSaved(saved, !dish);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex gap-3">
        <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl bg-raised text-muted">
          {d.image && imgOk ? <img src={d.image} alt="" className="h-full w-full object-cover" onError={() => setImgOk(false)} /> : <ImageOff size={22} />}
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <Field label="Dish name"><input className="input" value={d.name} onChange={(e) => set('name', e.target.value)} maxLength={80} required autoFocus /></Field>
          <Field label="Price (₹)"><input className="input" type="number" min={1} max={10000} value={d.price} onChange={(e) => set('price', Number(e.target.value))} required /></Field>
        </div>
      </div>

      <Field label="Category" hint={catMode === NEW ? 'A new category appears as its own section on the menu, after the existing ones.' : undefined}>
        <select className="input" value={catMode} onChange={(e) => { setCatMode(e.target.value); set('category', e.target.value === NEW ? '' : e.target.value); }}>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          <option value={NEW}>+ New category…</option>
        </select>
        {catMode === NEW && <input className="input mt-2" placeholder="New category name, e.g. Momos" value={d.category} onChange={(e) => set('category', e.target.value)} maxLength={40} required />}
      </Field>

      <Field label="Photo link" hint="An https:// image address (for example from Unsplash). Leave blank for a placeholder.">
        <input className="input" type="url" placeholder="https://…" value={d.image} onChange={(e) => { set('image', e.target.value); setImgOk(true); }} maxLength={500} />
      </Field>

      <Field label="Description"><textarea className="input min-h-20 resize-y" value={d.description} onChange={(e) => set('description', e.target.value)} maxLength={300} placeholder="What's in it, how it's made" /></Field>

      <div className="flex gap-2">
        <Toggle on={d.isVeg} onClick={() => set('isVeg', true)}>Veg</Toggle>
        <Toggle on={!d.isVeg} onClick={() => set('isVeg', false)}>Non-veg</Toggle>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Field label="Calories"><input className="input" type="number" min={0} max={5000} value={d.calories} onChange={(e) => set('calories', Number(e.target.value))} /></Field>
        <Field label="Protein (g)"><input className="input" type="number" min={0} max={300} value={d.protein} onChange={(e) => set('protein', Number(e.target.value))} /></Field>
        <Field label="Spice">
          <select className="input" value={d.spice} onChange={(e) => set('spice', Number(e.target.value))}>{SPICE.map((s, i) => <option key={s} value={i}>{s}</option>)}</select>
        </Field>
      </div>

      <Field label="Shown at"><div className="flex flex-wrap gap-2">{MEALS.map(([k, label]) => <Toggle key={k} on={d.meals.includes(k)} onClick={() => flip('meals', k)}>{label}</Toggle>)}</div></Field>
      <Field label="Moods (for “Surprise me”)"><div className="flex flex-wrap gap-2">{MOODS.map(([k, label]) => <Toggle key={k} on={d.moods.includes(k)} onClick={() => flip('moods', k)}>{label}</Toggle>)}</div></Field>
      <Field label="Labels">
        <div className="flex flex-wrap gap-2">
          <Toggle on={d.available} onClick={() => set('available', !d.available)}>In stock</Toggle>
          <Toggle on={d.bestseller} onClick={() => set('bestseller', !d.bestseller)}>Bestseller</Toggle>
          <Toggle on={d.isHealthy} onClick={() => set('isHealthy', !d.isHealthy)}>Healthy</Toggle>
          <Toggle on={d.isNewLaunch} onClick={() => set('isNewLaunch', !d.isNewLaunch)}>New launch</Toggle>
          <Toggle on={d.isSignature} onClick={() => set('isSignature', !d.isSignature)}>Signature</Toggle>
        </div>
      </Field>

      {error && <p role="alert" className="text-sm font-semibold text-tomato dark:text-carrot">{error}</p>}
      <div className="flex gap-2 pt-1">
        <button type="button" onClick={onCancel} className="btn-ghost flex-1">Cancel</button>
        <button className="btn-primary flex-1" disabled={busy}>{busy ? 'Saving…' : dish ? 'Save changes' : <><Plus size={16} />Add dish</>}</button>
      </div>
    </form>
  );
}
