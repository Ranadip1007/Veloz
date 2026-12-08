export interface Dish {
  _id: string; name: string; description: string; price: number; image: string; category: string;
  isVeg: boolean; isHealthy: boolean; calories: number; protein: number; spice: number;
  moods: string[]; meals: string[]; bestseller: boolean; isNewLaunch: boolean; isSignature: boolean; available: boolean;
  rating: number; ratingCount: number;
}
export interface Kitchen { etaMins: number; busy: boolean }
export interface Address { tag: string; line: string; landmark: string }
export interface User {
  id: string; name: string; email: string; role: 'user' | 'admin'; coins: number;
  favorites: string[]; addresses: Address[]; calorieGoal: number;
}
export interface Coupon { code: string; title: string; description: string }
export interface Bill {
  subtotal: number; deliveryFee: number; platformFee: number; taxes: number;
  tip: number; discount: number; coinsUsed: number; total: number;
}
export type OrderStatus = 'awaiting_payment' | 'placed' | 'preparing' | 'picked_up' | 'on_the_way' | 'delivered' | 'cancelled';
export interface Order {
  _id: string; orderNumber: string; status: OrderStatus;
  items: { dish: string; name: string; price: number; quantity: number; isVeg: boolean; image: string; calories: number }[];
  bill: Bill; address: Address; createdAt: string; scheduledFor?: string;
  payment: { method: 'cod' | 'upi' | 'card'; status: 'pending' | 'paid' | 'refund_due'; demo?: boolean; instrument?: string; gatewayPaymentId?: string };
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: 'Awaiting payment', placed: 'Order placed', preparing: 'Preparing', picked_up: 'Picked up',
  on_the_way: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled',
};
