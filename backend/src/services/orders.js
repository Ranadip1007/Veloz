import { env } from '../config/env.js';
import { Order, User } from '../models/index.js';
import { COIN_EARN_RATE } from './pricing.js';

// Seconds after confirmation at which a demo order reaches each stage.
const TIMELINE = [['delivered', 150], ['on_the_way', 90], ['picked_up', 60], ['preparing', 20], ['placed', 0]];

export async function awardCoins(order) {
  const claimed = await Order.updateOne({ _id: order._id, coinsAwarded: false }, { coinsAwarded: true });
  if (!claimed.modifiedCount) return;
  await User.updateOne({ _id: order.user }, { $inc: { coins: Math.floor(order.bill.subtotal * COIN_EARN_RATE) } });
  order.coinsAwarded = true;
}

/**
 * Records a successful Veloz Pay payment on an order. Returns false if one
 * is already recorded. Also used for cash orders the customer chose to pay online before delivery.
 */
export function applyPayment(order, paymentId) {
  if (order.payment.gatewayPaymentId) return false;
  order.payment.gatewayPaymentId = paymentId;
  if (order.payment.switchTo) {
    order.payment.method = order.payment.switchTo;
    order.payment.switchTo = undefined;
  }
  if (order.status === 'cancelled') {
    order.payment.status = 'refund_due';
  } else {
    order.payment.status = 'paid';
    if (order.status === 'awaiting_payment') {
      order.status = 'placed';
      order.confirmedAt = new Date();
    }
  }
  return true;
}

/** Moves an order along the demo delivery timeline. Admin changes switch this off. */
export async function refreshStatus(order) {
  if (!env.autoProgressOrders || order.manualStatus) return order;
  if (['awaiting_payment', 'cancelled', 'delivered'].includes(order.status)) return order;
  const start = Math.max(order.confirmedAt?.getTime() || 0, order.scheduledFor?.getTime() || 0);
  const elapsed = (Date.now() - start) / 1000;
  const [next] = TIMELINE.find(([, at]) => elapsed >= at) || ['placed'];
  if (next !== order.status) {
    order.status = next;
    if (next === 'delivered') {
      if (order.payment.method === 'cod') order.payment.status = 'paid';
      await awardCoins(order);
    }
    await order.save();
  }
  return order;
}
