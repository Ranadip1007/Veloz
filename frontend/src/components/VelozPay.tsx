import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ChevronDown, CreditCard, FlaskConical, Loader2, Lock, Nfc, ShieldCheck, Smartphone, X, XCircle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, money, useFetch } from '../lib/api';
import type { Order } from '../lib/types';

type Method = 'upi' | 'card';
type Step = 'form' | 'upi_wait' | 'otp' | 'success' | 'failed';
interface TestDetails { upi: { id: string; outcome: string }[]; cards: { number: string; brand: string; outcome: string }[]; otp: string }
interface PayConfig { mode: 'veloz' | 'disabled'; test: TestDetails | null }
interface Paid { status: 'paid'; order: Order }

const SESSION_SECONDS = 300;
const digits = (s: string) => s.replace(/\D/g, '');
const brandOf = (n: string) => (/^4/.test(n) ? 'Visa' : /^(5[1-5]|2[2-7])/.test(n) ? 'Mastercard' : /^3[47]/.test(n) ? 'Amex' : /^(60|65|81|82|508)/.test(n) ? 'RuPay' : '');
const groupCard = (n: string) => n.replace(/(\d{4})(?=\d)/g, '$1 ');
const OUTCOME: Record<string, string> = { success: 'Succeeds', failed: 'Fails', declined: 'Declined', insufficient_funds: 'No balance', expired: 'Times out' };

function luhn(n: string) {
  let sum = 0;
  for (let i = 0; i < n.length; i++) {
    let d = Number(n[n.length - 1 - i]);
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return n.length >= 12 && sum % 10 === 0;
}

// Card faces by network. Fixed colours so the card looks the same in light and dark mode.
const CARD_FACE: Record<string, string> = {
  Visa: 'linear-gradient(135deg, #1d3f94 0%, #0c1f55 60%, #071338 100%)',
  Mastercard: 'linear-gradient(135deg, #3a3a3a 0%, #1b1b1b 55%, #0a0a0a 100%)',
  Amex: 'linear-gradient(135deg, #2f8a96 0%, #145566 60%, #0b3440 100%)',
  RuPay: 'linear-gradient(135deg, #2a6b3c 0%, #154525 60%, #0b2a16 100%)',
  '': 'linear-gradient(135deg, #1f5a32 0%, #123f20 55%, #0a2914 100%)',
};

function NetworkMark({ brand }: { brand: string }) {
  if (brand === 'Mastercard') {
    return <span aria-label="Mastercard" className="flex"><span className="h-7 w-7 rounded-full bg-[#eb001b]" /><span className="-ml-3 h-7 w-7 rounded-full bg-[#f79e1b]/90 mix-blend-screen" /></span>;
  }
  if (!brand) return <span className="font-poster text-lg tracking-wider text-[#ffc926]">VELOZ</span>;
  return <span className={`font-display text-xl font-extrabold tracking-tight text-white ${brand === 'Visa' ? 'italic' : ''}`}>{brand === 'Amex' ? 'AMEX' : brand === 'Visa' ? 'VISA' : brand}</span>;
}

/** A card that fills in as the customer types, and turns over for the CVV. */
function CardPreview({ number, name, expiry, cvv, flipped }: { number: string; name: string; expiry: string; cvv: string; flipped: boolean }) {
  const brand = brandOf(number);
  const shown = (number + '•'.repeat(Math.max(0, 16 - number.length))).slice(0, Math.max(16, number.length));
  const face = { background: CARD_FACE[brand], backfaceVisibility: 'hidden' as const };
  return (
    <div className="mx-auto aspect-[1.586] w-full max-w-[340px] [perspective:1200px]">
      <motion.div className="relative h-full w-full [transform-style:preserve-3d]" animate={{ rotateY: flipped ? 180 : 0 }} transition={{ type: 'spring', stiffness: 120, damping: 18 }}>
        <div className="absolute inset-0 overflow-hidden rounded-2xl p-5 text-white shadow-[0_24px_48px_-20px_rgba(0,0,0,.55)]" style={face}>
          <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10" />
          <span aria-hidden className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/5" />
          <div className="relative flex items-start justify-between">
            <span aria-hidden className="grid h-9 w-12 grid-cols-3 gap-px overflow-hidden rounded-md bg-gradient-to-br from-[#f6d77a] to-[#b98b2c] p-1 opacity-90">
              {Array.from({ length: 6 }, (_, i) => <span key={i} className="rounded-[2px] border border-black/15" />)}
            </span>
            <Nfc size={22} className="opacity-70" />
          </div>
          <p className="relative mt-5 font-mono text-[1.15rem] tracking-[0.14em] sm:text-xl">{groupCard(shown)}</p>
          <div className="relative mt-4 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[9px] uppercase tracking-[0.2em] opacity-60">Card holder</p>
              <p className="truncate text-sm font-bold uppercase tracking-wide">{name.trim() || 'Your name'}</p>
            </div>
            <div className="shrink-0">
              <p className="text-[9px] uppercase tracking-[0.2em] opacity-60">Expires</p>
              <p className="font-mono text-sm font-bold">{expiry || 'MM/YY'}</p>
            </div>
            <div className="shrink-0"><NetworkMark brand={brand} /></div>
          </div>
        </div>
        <div className="absolute inset-0 overflow-hidden rounded-2xl text-white shadow-[0_24px_48px_-20px_rgba(0,0,0,.55)] [transform:rotateY(180deg)]" style={face}>
          <div className="mt-6 h-11 bg-black/80" />
          <div className="mx-5 mt-5 flex items-center gap-3">
            <div className="h-9 flex-1 rounded bg-[repeating-linear-gradient(135deg,#f3e8cc_0_6px,#e4d6b0_6px_12px)]" />
            <div className="grid h-9 w-16 place-items-center rounded bg-white font-mono font-bold italic text-[#14321c]">{cvv ? '•'.repeat(cvv.length) : 'CVV'}</div>
          </div>
          <p className="mx-5 mt-4 text-[9px] leading-relaxed opacity-60">Never share your CVV or OTP with anyone, including Veloz staff.</p>
        </div>
      </motion.div>
    </div>
  );
}

/** Countdown ring around a phone, shown while the UPI request waits for approval. */
function CountdownRing({ left }: { left: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto h-36 w-36">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="6" className="stroke-line" />
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="6" strokeLinecap="round" className="stroke-brand transition-[stroke-dashoffset] duration-1000 ease-linear"
          strokeDasharray={c} strokeDashoffset={c * (1 - left / SESSION_SECONDS)} />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          <motion.div animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}><Smartphone size={30} className="mx-auto text-brand" /></motion.div>
          <p className="mt-1 font-mono text-sm font-bold">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-[0.16em] text-muted">{label}{hint}</span>
      <span className="mt-1.5 block">{children}</span>
    </label>
  );
}

const input = 'w-full rounded-xl border-2 border-line bg-bg/60 px-4 py-3 text-[15px] font-semibold outline-none transition placeholder:font-normal placeholder:text-muted/70 focus:border-brand focus:bg-surface';

/**
 * Veloz Pay checkout window: UPI collect request or card with OTP.
 * Test mode: only the test UPI IDs and cards from backend/.env are accepted, and other card numbers
 * are refused here so they never leave the browser.
 */
export function VelozPay({ order, method, name, onClose, onPaid }: {
  order: Order | null; method: Method; name: string; onClose: () => void; onPaid: (order: Order) => void;
}) {
  const { data: config } = useFetch<PayConfig>(order ? '/orders/payment-config' : null);
  const [tab, setTab] = useState<Method>(method);
  const [step, setStep] = useState<Step>('form');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [label, setLabel] = useState('');
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [vpa, setVpa] = useState('');
  const [card, setCard] = useState({ number: '', expiry: '', cvv: '', name });
  const [cvvFocus, setCvvFocus] = useState(false);
  const [otp, setOtp] = useState('');
  const [paidOrder, setPaidOrder] = useState<Order | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [showTest, setShowTest] = useState(true);
  const otpRef = useRef<HTMLInputElement>(null);

  // Fresh window for every order.
  const orderNumber = order?.orderNumber;
  useEffect(() => {
    setTab(method); setStep('form'); setError(''); setVpa(''); setOtp(''); setPaidOrder(null); setConfirmClose(false);
    setCard({ number: '', expiry: '', cvv: '', name });
  }, [orderNumber, method, name]);

  const onPaidRef = useRef(onPaid);
  useEffect(() => { onPaidRef.current = onPaid; });
  const succeed = useCallback((paid: Paid) => { setPaidOrder(paid.order); setStep('success'); }, []);
  const fail = useCallback((e: unknown) => { setError((e as Error).message); setStep('failed'); }, []);

  // A paid order is never cancelled by closing the window: closing then means "continue".
  const close = useCallback(() => {
    if (paidOrder) return onPaidRef.current(paidOrder);
    if ((step === 'upi_wait' || step === 'otp') && !confirmClose) return setConfirmClose(true);
    onClose();
  }, [paidOrder, step, confirmClose, onClose]);

  // Escape to close, and no page scrolling behind the window.
  useEffect(() => {
    if (!orderNumber) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [orderNumber, close]);

  // While the customer approves the UPI request in their app, ask the server for the result.
  useEffect(() => {
    if (step !== 'upi_wait' || !orderNumber) return;
    let live = true;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(async () => {
      try {
        const r = await api<{ status: string; order?: Order }>(`/orders/${orderNumber}/pay/status`);
        if (live && r.status === 'paid') { clearInterval(poll); succeed(r as Paid); }
      } catch (e) {
        if (live) { clearInterval(poll); fail(e); }
      }
    }, 1500);
    return () => { live = false; clearInterval(poll); clearInterval(tick); };
  }, [step, orderNumber, succeed, fail]);

  const test = config?.test;
  const number = digits(card.number);
  const amex = brandOf(number) === 'Amex';
  const otpLength = test?.otp.length || 6;

  const run = async (fn: () => Promise<void>) => {
    setError('');
    setBusy(true);
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const payUpi = (e: FormEvent) => {
    e.preventDefault();
    if (!order) return;
    void run(async () => {
      const r = await api<{ label: string; expiresAt: string }>(`/orders/${order.orderNumber}/pay/upi`, 'POST', { vpa: vpa.trim() });
      setLabel(r.label);
      setDeadline(new Date(r.expiresAt).getTime());
      setNow(Date.now());
      setStep('upi_wait');
    });
  };

  const payCard = (e: FormEvent) => {
    e.preventDefault();
    if (!order) return;
    if (!luhn(number)) return setError('Check the card number');
    if (test && !test.cards.some((c) => c.number === number)) return setError('Veloz Pay is in test mode. Use one of the test cards below.');
    void run(async () => {
      const r = await api<{ label: string }>(`/orders/${order.orderNumber}/pay/card`, 'POST', { ...card, number });
      setCard((c) => ({ ...c, cvv: '' })); // never keep the CVV around
      setLabel(r.label);
      setOtp('');
      setStep('otp');
    });
  };

  const submitOtp = (value: string) => {
    if (!order || busy) return;
    setError('');
    setBusy(true);
    api<Paid>(`/orders/${order.orderNumber}/pay/otp`, 'POST', { otp: value })
      .then(succeed)
      .catch((err: Error) => {
        if (/tries left/.test(err.message)) { setError(err.message); setOtp(''); otpRef.current?.focus(); } else fail(err);
      })
      .finally(() => setBusy(false));
  };

  const fillCard = (n: string) => {
    setCard({ number: groupCard(n), expiry: '12/30', cvv: brandOf(n) === 'Amex' ? '1234' : '123', name: card.name || name });
    setError('');
  };

  const left = Math.max(0, Math.round((deadline - now) / 1000));
  const items = order?.items || [];
  const payLabel = order ? <><Lock size={16} />Pay {money(order.bill.total)}</> : null;

  return (
    <AnimatePresence>
      {order && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a2914]/70 backdrop-blur-md sm:items-center sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
          <motion.div role="dialog" aria-modal="true" aria-label="Veloz Pay" onClick={(e) => e.stopPropagation()}
            className="relative grid max-h-[94vh] w-full max-w-[880px] grid-cols-1 overflow-y-auto rounded-t-[2rem] bg-surface shadow-[0_40px_80px_-30px_rgba(0,0,0,.6)] sm:rounded-[2rem] md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:overflow-hidden"
            initial={{ y: 40, scale: 0.97, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: 'spring', damping: 28, stiffness: 280 }}>

            {/* Order summary: always forest green, in both themes. */}
            <aside className="grain relative overflow-hidden bg-[#123f20] p-5 text-[#f3e8cc] sm:p-7">
              <span aria-hidden className="blob pointer-events-none absolute -right-24 -top-24 h-64 w-64 bg-[#ffc926]/10" />
              <span aria-hidden className="blob pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 bg-[#f96015]/10" />
              <div className="relative flex items-center justify-between">
                <p className="flex items-center gap-2">
                  <span className="font-poster text-2xl tracking-wide text-[#f3e8cc]">VELOZ</span>
                  <span className="rounded-md bg-[#ffc926] px-1.5 py-0.5 text-[10px] font-extrabold tracking-[0.2em] text-[#123f20]">PAY</span>
                </p>
                <button onClick={close} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full bg-white/10 transition hover:rotate-90 hover:bg-[#ffc926] hover:text-[#123f20] md:hidden"><X size={18} /></button>
              </div>
              <p className="relative mt-5 text-[11px] font-extrabold uppercase tracking-[0.28em] text-[#f3e8cc]/60 md:mt-10">Amount to pay</p>
              <p className="relative mt-1 font-poster text-5xl leading-none text-[#ffc926] sm:text-6xl">{money(order.bill.total)}</p>
              <p className="relative mt-2 text-xs text-[#f3e8cc]/60">Order {order.orderNumber}</p>

              <ul className="relative mt-8 hidden space-y-2.5 text-sm md:block">
                {items.slice(0, 4).map((i) => (
                  <li key={i.dish} className="flex justify-between gap-3">
                    <span className="truncate text-[#f3e8cc]/85"><span className="font-bold text-[#f3e8cc]">{i.quantity}×</span> {i.name}</span>
                    <span className="shrink-0 font-semibold">{money(i.price * i.quantity)}</span>
                  </li>
                ))}
                {items.length > 4 && <li className="text-[#f3e8cc]/60">+ {items.length - 4} more</li>}
                <li className="flex justify-between border-t border-dashed border-[#f3e8cc]/25 pt-3 font-extrabold"><span>Total, incl. fees & GST</span><span>{money(order.bill.total)}</span></li>
              </ul>

              <div className="relative mt-8 hidden space-y-2 text-xs text-[#f3e8cc]/70 md:block">
                <p className="flex items-center gap-2"><ShieldCheck size={15} className="text-[#ffc926]" />Card numbers and CVVs are never stored</p>
                <p className="flex items-center gap-2"><Lock size={15} className="text-[#ffc926]" />Every payment is confirmed by OTP or in your UPI app</p>
              </div>
            </aside>

            {/* Payment panel */}
            <section className="relative flex min-h-0 flex-col p-5 sm:p-7 md:max-h-[94vh] md:overflow-y-auto">
              <div className="flex items-center justify-between gap-3">
                {step === 'otp' || step === 'failed'
                  ? <button onClick={() => { setStep('form'); setError(''); }} className="flex items-center gap-1.5 text-sm font-bold text-muted transition hover:text-ink"><ArrowLeft size={16} />Change method</button>
                  : <p className="text-[11px] font-extrabold uppercase tracking-[0.28em] text-gold">{step === 'success' ? 'Receipt' : 'Pay with'}</p>}
                <button onClick={close} aria-label="Close" className="hidden h-9 w-9 place-items-center rounded-full bg-raised transition hover:rotate-90 hover:bg-sun hover:text-forest md:grid"><X size={18} /></button>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={step === 'form' ? `form-${tab}` : step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }} className="flex-1">
                  {step === 'form' && (
                    <>
                      <div role="tablist" className="relative mt-4 grid grid-cols-2 rounded-2xl bg-raised p-1">
                        {([['upi', 'UPI', Smartphone], ['card', 'Card', CreditCard]] as const).map(([id, text, Icon]) => (
                          <button key={id} role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setError(''); }}
                            className={`relative z-10 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold transition ${tab === id ? 'text-ink' : 'text-muted hover:text-ink'}`}>
                            {tab === id && <motion.span layoutId="vzpay-tab" className="absolute inset-0 -z-10 rounded-xl bg-surface shadow-sm" transition={{ type: 'spring', damping: 30, stiffness: 400 }} />}
                            <Icon size={17} />{text}
                          </button>
                        ))}
                      </div>

                      {tab === 'upi' ? (
                        <form onSubmit={payUpi} className="mt-6 space-y-5">
                          <div className="flex items-center gap-4 rounded-2xl border-2 border-dashed border-line p-4">
                            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand"><Smartphone size={24} /></span>
                            <p className="text-sm text-muted">Enter your UPI ID. We'll send a payment request to your UPI app, and you approve it there with your UPI PIN.</p>
                          </div>
                          <Field label="UPI ID">
                            <input className={input} value={vpa} onChange={(e) => setVpa(e.target.value)} placeholder="yourname@bank" autoComplete="off" autoCapitalize="none" spellCheck={false} required />
                          </Field>
                          {error && <p role="alert" className="text-sm font-bold text-tomato dark:text-carrot">{error}</p>}
                          <button disabled={busy} className="btn-primary w-full !py-3.5 text-base">{busy ? <><Loader2 size={18} className="animate-spin" />Sending request</> : payLabel}</button>
                        </form>
                      ) : (
                        <form onSubmit={payCard} className="mt-6 space-y-4">
                          <CardPreview number={number} name={card.name} expiry={card.expiry} cvv={card.cvv} flipped={cvvFocus} />
                          <Field label="Card number" hint={brandOf(number) && <span className="normal-case tracking-normal text-brand">{brandOf(number)}</span>}>
                            <input className={`${input} font-mono tracking-wider`} inputMode="numeric" autoComplete="off" value={card.number} required
                              onChange={(e) => setCard({ ...card, number: groupCard(digits(e.target.value).slice(0, 19)) })} placeholder="1234 5678 9012 3456" />
                          </Field>
                          <div className="grid grid-cols-2 gap-3">
                            <Field label="Expiry">
                              <input className={`${input} font-mono`} inputMode="numeric" autoComplete="off" value={card.expiry} placeholder="MM/YY" required
                                onChange={(e) => { const d = digits(e.target.value).slice(0, 4); setCard({ ...card, expiry: d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d }); }} />
                            </Field>
                            <Field label="CVV">
                              <input className={`${input} font-mono`} type="password" inputMode="numeric" autoComplete="off" value={card.cvv} placeholder={amex ? '••••' : '•••'} required
                                onFocus={() => setCvvFocus(true)} onBlur={() => setCvvFocus(false)}
                                onChange={(e) => setCard({ ...card, cvv: digits(e.target.value).slice(0, amex ? 4 : 3) })} />
                            </Field>
                          </div>
                          <Field label="Name on card">
                            <input className={input} autoComplete="off" value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} required />
                          </Field>
                          {error && <p role="alert" className="text-sm font-bold text-tomato dark:text-carrot">{error}</p>}
                          <button disabled={busy} className="btn-primary w-full !py-3.5 text-base">{busy ? <><Loader2 size={18} className="animate-spin" />Contacting your bank</> : payLabel}</button>
                        </form>
                      )}

                      {test && (
                        <div className="mt-6 overflow-hidden rounded-2xl border border-carrot/40 bg-carrot/5">
                          <button type="button" onClick={() => setShowTest(!showTest)} aria-expanded={showTest} className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-extrabold text-carrot">
                            <span className="flex items-center gap-2"><FlaskConical size={14} />Test mode · no real money moves</span>
                            <ChevronDown size={16} className={`transition ${showTest ? 'rotate-180' : ''}`} />
                          </button>
                          {showTest && (
                            <div className="border-t border-carrot/20 px-4 pb-4 pt-3">
                              <p className="text-xs text-muted">{tab === 'upi' ? 'Tap a test UPI ID to use it.' : <>Tap a test card to fill it in. The OTP is <b className="font-mono text-ink">{test.otp}</b>.</>}</p>
                              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                                {(tab === 'upi'
                                  ? test.upi.map((u) => ({ key: u.id, title: u.id, outcome: u.outcome, use: () => { setVpa(u.id); setError(''); } }))
                                  : test.cards.map((c) => ({ key: c.number, title: `${c.brand} •••• ${c.number.slice(-4)}`, outcome: c.outcome, use: () => fillCard(c.number) }))
                                ).map((t) => (
                                  <li key={t.key}>
                                    <button type="button" onClick={t.use} className="flex w-full items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-left transition hover:-translate-y-0.5 hover:border-ink">
                                      <span className="truncate font-mono text-xs font-bold">{t.title}</span>
                                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${t.outcome === 'success' ? 'bg-forest/15 text-forest dark:bg-kiwi/20 dark:text-kiwi' : 'bg-tomato/10 text-tomato dark:text-carrot'}`}>{OUTCOME[t.outcome]}</span>
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {step === 'upi_wait' && (
                    <div className="py-6 text-center">
                      <CountdownRing left={left} />
                      <p className="mt-5 font-display text-2xl font-extrabold tracking-tight">Approve in your UPI app</p>
                      <p className="mx-auto mt-2 max-w-xs text-sm text-muted">We sent a request for <b className="text-ink">{money(order.bill.total)}</b> to <b className="text-ink">{label}</b>. Open your UPI app and enter your PIN.</p>
                      <ol className="mx-auto mt-7 flex max-w-sm items-center text-[11px] font-bold">
                        {['Request sent', 'Approve in app', 'Confirmed'].map((s, i) => (
                          <li key={s} className="flex flex-1 flex-col items-center gap-1.5">
                            <span className={`grid h-7 w-7 place-items-center rounded-full ${i === 0 ? 'bg-brand text-white' : i === 1 ? 'bg-brand/15 text-brand' : 'bg-raised text-muted'}`}>
                              {i === 1 ? <Loader2 size={14} className="animate-spin" /> : i + 1}
                            </span>
                            <span className={i === 2 ? 'text-muted' : ''}>{s}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {step === 'otp' && (
                    <form onSubmit={(e) => { e.preventDefault(); submitOtp(otp); }} className="py-6">
                      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand/10 text-brand"><ShieldCheck size={28} /></span>
                      <p className="mt-4 text-center font-display text-2xl font-extrabold tracking-tight">Enter the OTP</p>
                      <p className="mx-auto mt-2 max-w-xs text-center text-sm text-muted">Your bank sent a one-time password to confirm {money(order.bill.total)} on <b className="text-ink">{label}</b>.</p>
                      <div className="relative mx-auto mt-6 flex w-fit gap-2" onClick={() => otpRef.current?.focus()}>
                        {Array.from({ length: otpLength }, (_, i) => (
                          <span key={i} className={`grid h-14 w-11 place-items-center rounded-xl border-2 bg-bg/60 font-mono text-2xl font-bold transition ${i === otp.length ? 'border-brand' : otp[i] ? 'border-ink/40' : 'border-line'}`}>{otp[i] || ''}</span>
                        ))}
                        <input ref={otpRef} aria-label="OTP" inputMode="numeric" autoComplete="one-time-code" autoFocus value={otp}
                          className="absolute inset-0 h-full w-full cursor-text opacity-0"
                          onChange={(e) => { const v = digits(e.target.value).slice(0, otpLength); setOtp(v); if (v.length === otpLength) submitOtp(v); }} />
                      </div>
                      {error && <p role="alert" className="mt-4 text-center text-sm font-bold text-tomato dark:text-carrot">{error}</p>}
                      <button disabled={busy || otp.length < otpLength} className="btn-primary mt-6 w-full !py-3.5 text-base">{busy ? <><Loader2 size={18} className="animate-spin" />Verifying</> : 'Confirm payment'}</button>
                      {test && <p className="mt-3 text-center text-xs font-semibold text-carrot">Test OTP: <span className="font-mono">{test.otp}</span></p>}
                    </form>
                  )}

                  {step === 'success' && paidOrder && (
                    <div className="py-4 text-center">
                      <svg viewBox="0 0 80 80" className="mx-auto h-20 w-20" aria-hidden>
                        <motion.circle cx="40" cy="40" r="36" fill="none" strokeWidth="5" className="stroke-forest dark:stroke-kiwi" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }} />
                        <motion.path d="M25 41 l10 10 l20 -22" fill="none" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" className="stroke-forest dark:stroke-kiwi" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, delay: 0.45 }} />
                      </svg>
                      <p className="mt-4 font-display text-2xl font-extrabold tracking-tight">Payment successful</p>
                      <p className="mt-1 text-sm text-muted">{paidOrder.status === 'cancelled' ? 'This order was cancelled, so a refund is pending.' : 'Your order is confirmed.'}</p>
                      <dl className="paper mt-6 space-y-2.5 rounded-2xl border-2 border-dashed border-line p-4 text-left text-sm">
                        {[
                          ['Amount paid', money(paidOrder.bill.total)],
                          ['Paid with', paidOrder.payment.instrument || label],
                          ['Transaction ID', paidOrder.payment.gatewayPaymentId || ''],
                          ['Date', new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })],
                        ].map(([k, v]) => (
                          <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="truncate text-right font-mono text-[13px] font-bold">{v}</dd></div>
                        ))}
                      </dl>
                      <button onClick={() => onPaidRef.current(paidOrder)} className="btn-primary mt-6 w-full !py-3.5 text-base">Continue</button>
                    </div>
                  )}

                  {step === 'failed' && (
                    <div className="py-6 text-center">
                      <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 12 }}>
                        <XCircle size={72} strokeWidth={1.75} className="mx-auto text-tomato dark:text-carrot" />
                      </motion.div>
                      <p className="mt-4 font-display text-2xl font-extrabold tracking-tight">Payment failed</p>
                      <p className="mx-auto mt-2 max-w-xs text-sm text-muted">{error.replace(/\.$/, '')}. No money was taken.</p>
                      <button onClick={() => { setStep('form'); setError(''); }} className="btn-primary mt-7 w-full !py-3.5 text-base">Try again</button>
                      <button onClick={close} className="btn-ghost mt-3 w-full">Close</button>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-muted"><Lock size={12} />Secured by <span className="font-poster text-xs tracking-wide text-ink">VELOZ PAY</span></p>

              {/* Asks before abandoning a payment that is already in progress. */}
              <AnimatePresence>
                {confirmClose && (
                  <motion.div className="absolute inset-0 z-20 grid place-items-center bg-surface/90 p-6 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <div className="w-full max-w-xs text-center">
                      <p className="font-display text-xl font-extrabold tracking-tight">Cancel this payment?</p>
                      <p className="mt-2 text-sm text-muted">{step === 'upi_wait' ? 'If you already approved it in your UPI app, wait a few seconds for it to confirm.' : 'You have not been charged yet.'}</p>
                      <button onClick={() => setConfirmClose(false)} className="btn-primary mt-5 w-full">Keep paying</button>
                      <button onClick={onClose} className="btn-ghost mt-3 w-full">Cancel payment</button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
