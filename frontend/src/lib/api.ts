import { useCallback, useEffect, useState } from 'react';

const BASE = `${import.meta.env.VITE_API_URL || ''}/api`;
export const tokenStore = {
  get: () => localStorage.getItem('veloz-token'),
  set: (t: string | null) => (t ? localStorage.setItem('veloz-token', t) : localStorage.removeItem('veloz-token')),
};

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = tokenStore.get();
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message || 'Cannot reach the server. Is the backend running?');
  return data as T;
}

/** GET with loading and error state. Pass null to skip. Optionally polls. */
export function useFetch<T>(path: string | null, pollMs = 0) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: string }>({ path: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    api<T>(path)
      .then((data) => live && setState({ path, data }))
      .catch((e: Error) => live && setState((s) => ({ path, data: s.path === path ? s.data : undefined, error: e.message })));
    return () => { live = false; };
  }, [path, tick]);
  useEffect(() => {
    if (!pollMs) return;
    const id = setInterval(() => setTick((t) => t + 1), pollMs);
    return () => clearInterval(id);
  }, [pollMs]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const fresh = state.path === path;
  return {
    data: fresh ? state.data : undefined,
    error: fresh ? state.error : undefined,
    loading: Boolean(path) && !fresh,
    reload,
    setData: (data: T) => setState({ path, data }),
  };
}

export const money = (n: number) => `₹${n.toLocaleString('en-IN')}`;
