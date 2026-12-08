import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Mark } from './Logo';

const COLORS = ['#ffc926', '#f3e8cc', '#f96015', '#d52518', '#18542a', '#9a8c05'];
const KEY = 'veloz-splash';

/** A short welcome: palette strips wipe away to reveal the app. Shown once per session. */
export function Splash() {
  const [show, setShow] = useState(() => {
    try {
      return !sessionStorage.getItem(KEY) && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!show) return;
    sessionStorage.setItem(KEY, '1');
    const id = setTimeout(() => setShow(false), 1500);
    return () => clearTimeout(id);
  }, [show]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div key="splash" aria-hidden className="fixed inset-0 z-[100] flex" exit={{ pointerEvents: 'none' }}>
          {COLORS.map((c, i) => (
            <motion.span key={c} className="h-full flex-1" style={{ background: c }}
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '-100%' }}
              transition={{ duration: 0.55, delay: i * 0.05, ease: [0.76, 0, 0.24, 1] }} />
          ))}
          <motion.div className="absolute inset-0 grid place-items-center"
            initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.4 }}
            transition={{ delay: 0.35, type: 'spring', stiffness: 260, damping: 18 }}>
            <div className="flex flex-col items-center gap-3 rounded-[2rem] bg-cream px-8 py-6 shadow-[6px_6px_0_0_#123f20]">
              <Mark className="h-16 w-16" />
              <span className="font-poster text-5xl uppercase tracking-[0.12em] text-forest">Veloz</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
