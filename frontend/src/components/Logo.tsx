/** Brand mark. `round` gives a circular badge that nests inside pill-shaped containers like the navbar. */
export function Mark({ className = 'h-10 w-10', round = false }: { className?: string; round?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx={round ? 32 : 18} fill="#18542a" />
      <path d={round ? 'M0 44 Q32 33 64 44 V64 H0z' : 'M0 46 Q32 34 64 46 V64 H0z'} fill="#f96015" />
      <circle cx={round ? 45 : 50} cy={round ? 17 : 15} r={round ? 6 : 7} fill="#ffc926" />
      <path d="M15 14h10l7 20 7-20h9L36.5 47h-9z" fill="#f3e8cc" />
    </svg>
  );
}

export const Wordmark = ({ className = 'text-2xl' }: { className?: string }) => (
  <span className={`font-poster uppercase tracking-[0.12em] ${className}`}>Veloz</span>
);
