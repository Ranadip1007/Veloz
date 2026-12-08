import { Coins, Heart, Lock } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { api, useFetch } from '../lib/api';
import type { Dish, User } from '../lib/types';
import { DishCard, Empty, GRID, Skeletons } from '../components/ui';

function ProfileView({ user }: { user: User }) {
  const { setUser, signOut, toast } = useApp();
  const navigate = useNavigate();
  const [goal, setGoal] = useState(user.calorieGoal);
  const { data } = useFetch<Dish[]>('/menu');
  const favorites = data?.filter((d) => user.favorites.includes(d._id));
  const save = async () => {
    try {
      setUser(await api<User>('/auth/me', 'PATCH', { calorieGoal: goal }));
      toast('Goal saved');
    } catch (e) {
      toast((e as Error).message);
    }
  };
  return (
    <div className="wrap pt-8">
      <div className="grid gap-5 md:grid-cols-3">
        <div className="card p-6">
          <h1 className="text-2xl font-extrabold">{user.name}</h1>
          <p className="break-all text-sm text-muted">{user.email}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {user.role === 'admin' && <Link to="/admin" className="btn-primary">Admin dashboard</Link>}
            <Link to="/offers" className="btn-ghost">Offers</Link>
            <button onClick={() => { signOut(); navigate('/'); }} className="btn-ghost">Sign out</button>
          </div>
        </div>
        <div className="relative overflow-hidden rounded-3xl border-2 border-night bg-sun p-6 text-forest shadow-[5px_5px_0_0_#123f20]">
          <p className="text-sm font-bold">Veloz Coins</p>
          <p className="flex items-center gap-3 font-poster text-6xl"><Coins size={40} />{user.coins}</p>
          <p className="mt-2 text-sm font-semibold">Worth ₹{user.coins} on future orders.</p>
        </div>
        <div className="card p-6">
          <label className="text-sm font-bold">Daily calorie goal: {goal} kcal
            <input type="range" min={1200} max={3500} step={100} value={goal} onChange={(e) => setGoal(Number(e.target.value))} className="mt-3 w-full accent-green-600" />
          </label>
          <button onClick={save} disabled={goal === user.calorieGoal} className="btn-ghost mt-4">Save goal</button>
        </div>
      </div>
      <h2 className="mb-4 mt-10 text-2xl font-bold">Your favourites</h2>
      {favorites && !favorites.length
        ? <Empty icon={Heart} title="No favourites yet">Tap the heart on a dish to save it.</Empty>
        : <div className={GRID}>{favorites?.map((d) => <DishCard key={d._id} dish={d} />)}</div>}
    </div>
  );
}

export default function Profile() {
  const { user, authReady, setAuthOpen } = useApp();
  if (!authReady) return <div className="wrap pt-8"><Skeletons n={3} h="h-40" /></div>;
  if (!user) return <div className="wrap pt-8"><Empty icon={Lock} title="Sign in to view your profile"><button onClick={() => setAuthOpen(true)} className="btn-primary">Sign in</button></Empty></div>;
  return <ProfileView user={user} />;
}
