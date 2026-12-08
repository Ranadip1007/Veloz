/** Sends a copy of the dish photo flying into the cart button. */
export function flyToCart(from: HTMLElement, image: string) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const target = document.getElementById('cart-button');
  if (!target) return;
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const dot = document.createElement('img');
  dot.src = image;
  dot.alt = '';
  Object.assign(dot.style, {
    position: 'fixed', left: `${a.left + a.width / 2 - 28}px`, top: `${a.top - 28}px`, width: '56px', height: '56px',
    borderRadius: '50%', objectFit: 'cover', zIndex: '70', pointerEvents: 'none', boxShadow: '0 10px 30px rgb(0 0 0 / .4)',
  });
  document.body.appendChild(dot);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - a.top;
  dot.animate(
    [
      { transform: 'translate(0, 0) scale(1) rotate(0)' },
      { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 90}px) scale(1.1) rotate(180deg)`, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(.2) rotate(360deg)`, opacity: 0.4 },
    ],
    { duration: 750, easing: 'cubic-bezier(.4,0,.2,1)' },
  ).onfinish = () => dot.remove();
}
