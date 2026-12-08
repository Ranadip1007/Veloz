export const FREE_DELIVERY_ABOVE = 199;
export const DELIVERY_FEE = 29;
export const PLATFORM_FEE = 5;
export const TAX_RATE = 0.05;
export const COIN_EARN_RATE = 0.05;

export function couponDiscount(coupon, subtotal) {
  if (!coupon || subtotal < coupon.minSubtotal) return 0;
  let off = coupon.flat || Math.round((subtotal * coupon.percent) / 100);
  if (coupon.maxDiscount) off = Math.min(off, coupon.maxDiscount);
  return Math.min(off, subtotal);
}

/** The only place money is calculated. The client's numbers are never trusted. */
export function computeBill({ items, coupon, tip = 0, coins = 0 }) {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const deliveryFee = subtotal >= FREE_DELIVERY_ABOVE || subtotal === 0 ? 0 : DELIVERY_FEE;
  const platformFee = subtotal ? PLATFORM_FEE : 0;
  const taxes = Math.round(subtotal * TAX_RATE);
  const safeTip = Math.min(500, Math.max(0, Math.round(Number(tip) || 0)));
  const discount = couponDiscount(coupon, subtotal);
  const beforeCoins = subtotal + deliveryFee + platformFee + taxes + safeTip - discount;
  // 1 coin = ₹1, capped at 20% of the item total.
  const coinsUsed = Math.max(0, Math.min(Math.floor(Number(coins) || 0), Math.floor(subtotal * 0.2), beforeCoins - 1));
  return { subtotal, deliveryFee, platformFee, taxes, tip: safeTip, discount, coinsUsed, total: beforeCoins - coinsUsed };
}
