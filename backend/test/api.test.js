import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.VELOZ_PAY_TEST_UPI = 'payok@unittest:success,payfail@unittest:failed';
process.env.VELOZ_PAY_TEST_CARDS = '4242424242424242:success,4000000000000069:declined';
process.env.VELOZ_PAY_TEST_OTP = '975310';
process.env.VELOZ_PAY_UPI_APPROVAL_MS = '0';
process.env.SMTP_HOST = ''; // never send real email from tests

const { connectDB } = await import('../src/config/db.js');
const { app } = await import('../src/app.js');
const { seedCatalog } = await import('../src/data/seed.js');
const { computeBill } = await import('../src/services/pricing.js');

let server;
let base;
let token;

const call = async (path, { method = 'GET', body } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
};

before(async () => {
  await connectDB('mongodb://127.0.0.1:27017/veloz_test');
  await mongoose.connection.dropDatabase();
  await mongoose.syncIndexes();
  await seedCatalog();
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('bill: coupon cap, delivery fee and coin limit', () => {
  const bill = computeBill({ items: [{ price: 200, quantity: 1 }], coupon: { percent: 50, maxDiscount: 60, minSubtotal: 100 }, coins: 999, tip: -5 });
  assert.deepEqual(bill, { subtotal: 200, deliveryFee: 0, platformFee: 5, taxes: 10, tip: 0, discount: 60, coinsUsed: 40, total: 115 });
});

test('menu, kitchen status and mood picks', async () => {
  const menu = await call('/menu');
  assert.ok(menu.data.length > 30);
  assert.equal((await call('/kitchen')).data.etaMins, 10);
  const picks = await call('/recommend?mood=sweet&budget=150&diet=veg');
  assert.ok(picks.data.length && picks.data.every((d) => d.price <= 150 && d.isVeg));
});

test('auth, ordering, payment, cancel and access control', async () => {
  assert.equal((await call('/orders')).status, 401);
  const reg = await call('/auth/register', { method: 'POST', body: { name: 'Test', email: 't@example.com', password: 'password123' } });
  assert.equal(reg.status, 201);
  token = reg.data.token;
  assert.equal((await call('/admin/stats')).status, 403);
  assert.equal((await call('/auth/login', { method: 'POST', body: { email: { $ne: null }, password: 'x' } })).status, 401);

  const [first] = (await call('/menu')).data;
  const address = { line: '12 Test Street, Kolkata' };
  const items = [{ dishId: first._id, quantity: 2, price: 1 }];
  const early = await call(`/dishes/${first._id}/reviews`, { method: 'POST', body: { rating: 5 } });
  assert.equal(early.status, 403);

  const online = await call('/orders', { method: 'POST', body: { items, address, paymentMethod: 'upi', useCoins: true } });
  assert.equal(online.status, 201);
  assert.equal(online.data.order.bill.subtotal, first.price * 2);
  assert.equal(online.data.order.status, 'awaiting_payment');
  const number = online.data.order.orderNumber;
  const pay = (step, body) => call(`/orders/${number}/pay/${step}`, { method: 'POST', body });

  // Veloz Pay: unknown and failing UPI IDs, then a successful UPI collect request.
  assert.equal((await pay('upi', { vpa: 'someone@okbank' })).status, 400);
  assert.equal((await pay('upi', { vpa: 'payfail@unittest' })).data.status, 'pending');
  assert.equal((await call(`/orders/${number}/pay/status`)).status, 402);
  assert.equal((await pay('upi', { vpa: 'PayOK@UnitTest' })).data.status, 'pending');
  const upiPaid = await call(`/orders/${number}/pay/status`);
  assert.equal(upiPaid.data.status, 'paid');
  assert.equal(upiPaid.data.order.payment.status, 'paid');
  assert.equal(upiPaid.data.order.status, 'placed');
  assert.match(upiPaid.data.order.payment.instrument, /^UPI pa•+@unittest$/);
  assert.equal(upiPaid.data.order.payment.attempt, undefined);

  assert.equal((await call('/auth/me')).data.coins, 100 - online.data.order.bill.coinsUsed);
  const cancelled = await call(`/orders/${number}/cancel`, { method: 'POST' });
  assert.equal(cancelled.data.payment.status, 'refund_due');
  assert.equal((await call(`/orders/${number}/cancel`, { method: 'POST' })).status, 409);
  assert.equal((await call('/auth/me')).data.coins, 100);

  const cod = await call('/orders', { method: 'POST', body: { items, address, paymentMethod: 'cod' } });
  assert.equal(cod.data.order.status, 'placed');
  assert.equal(cod.data.order.payment.status, 'pending');
  assert.equal((await call('/orders')).data.length, 2);

  // A cash order can be paid by card before delivery, and then counts as a card payment.
  const codNumber = cod.data.order.orderNumber;
  const card = (body) => call(`/orders/${codNumber}/pay/card`, { method: 'POST', body });
  const valid = { number: '4242 4242 4242 4242', expiry: '12/40', cvv: '123', name: 'Test User' };
  assert.equal((await card({ ...valid, number: '4242424242424241' })).data.message, 'Check the card number');
  assert.equal((await card({ ...valid, expiry: '01/20' })).data.message, 'This card has expired');
  assert.equal((await card({ ...valid, number: '5105105105105100' })).status, 400); // valid, but not a test card
  assert.equal((await card({ ...valid, number: '4000000000000069' })).data.status, 'otp_required');
  const otp = (value) => call(`/orders/${codNumber}/pay/otp`, { method: 'POST', body: { otp: value } });
  assert.equal((await otp('975310')).data.message, 'Your bank declined this card');
  assert.equal((await card(valid)).data.label, 'Visa •••• 4242');
  assert.equal((await otp('000000')).status, 400);
  const cardPaid = await otp('975310');
  assert.equal(cardPaid.data.order.payment.status, 'paid');
  assert.equal(cardPaid.data.order.payment.method, 'card');
  assert.match(cardPaid.data.order.payment.gatewayPaymentId, /^vzpay_/);
  assert.equal((await card(valid)).status, 409);
});

test('forgot and reset password', async () => {
  token = null;
  const unknown = await call('/auth/forgot-password', { method: 'POST', body: { email: 'nobody@example.com' } });
  assert.equal(unknown.status, 200);
  assert.equal(unknown.data.devResetUrl, undefined);
  const sent = await call('/auth/forgot-password', { method: 'POST', body: { email: 't@example.com' } });
  const resetToken = new URL(sent.data.devResetUrl).searchParams.get('token');
  assert.equal((await call('/auth/reset-password', { method: 'POST', body: { token: resetToken, password: 'short' } })).status, 400);
  const reset = await call('/auth/reset-password', { method: 'POST', body: { token: resetToken, password: 'newpassword1' } });
  assert.equal(reset.status, 200);
  assert.equal((await call('/auth/reset-password', { method: 'POST', body: { token: resetToken, password: 'newpassword2' } })).status, 400);
  assert.equal((await call('/auth/login', { method: 'POST', body: { email: 't@example.com', password: 'password123' } })).status, 401);
  assert.equal((await call('/auth/login', { method: 'POST', body: { email: 't@example.com', password: 'newpassword1' } })).status, 200);
});

test('admin business stats', async () => {
  const { User } = await import('../src/models/index.js');
  await User.updateOne({ email: 't@example.com' }, { role: 'admin' });
  token = (await call('/auth/login', { method: 'POST', body: { email: 't@example.com', password: 'newpassword1' } })).data.token;
  const { status, data } = await call('/admin/stats?days=7');
  assert.equal(status, 200);
  assert.equal(data.series.length, 7);
  assert.equal(data.kpis.orders.value, 1); // the COD order; the cancelled one is excluded
  const u = data.unit;
  assert.equal(u.contribution, data.pnl.contribution);
  assert.ok(Math.abs(u.food + u.discounts + u.fees + u.foodCost + u.packaging + u.rider + u.gateway - u.contribution) <= 3);
  assert.equal(data.ops.cancelled, 1);
  assert.equal((await call('/admin/orders?status=cancelled')).data.length, 1);
});

test('admin adds, edits and removes dishes', async () => {
  const body = { name: 'Test Momos', category: 'Momos', price: 149, isVeg: true, meals: ['S'], moods: ['comfort'] };
  assert.equal((await call('/admin/dishes', { method: 'POST', body: { ...body, price: 0 } })).status, 400);
  assert.equal((await call('/admin/dishes', { method: 'POST', body: { ...body, image: 'javascript:alert(1)' } })).status, 400);
  const added = await call('/admin/dishes', { method: 'POST', body });
  assert.equal(added.status, 201);
  assert.equal((await call('/admin/dishes', { method: 'POST', body })).status, 409);
  let menu = (await call('/menu')).data;
  assert.equal(menu.at(-1).name, 'Test Momos'); // a new category goes last
  const edited = await call(`/admin/dishes/${added.data._id}`, { method: 'PUT', body: { ...body, category: 'Snacks', price: 159 } });
  assert.equal(edited.data.price, 159);
  menu = (await call('/menu')).data;
  const snacks = menu.map((d, i) => [d, i]).filter(([d]) => d.category === 'Snacks').map(([, i]) => i);
  assert.equal(menu[snacks.at(-1)].name, 'Test Momos'); // moved to the end of Snacks
  assert.equal((await call(`/admin/dishes/${added.data._id}`, { method: 'DELETE' })).status, 200);
  assert.ok(!(await call('/menu')).data.some((d) => d.name === 'Test Momos'));
  const order = await call('/orders', { method: 'POST', body: { items: [{ dishId: added.data._id, quantity: 1 }], address: { line: '12 Test Street, Kolkata' }, paymentMethod: 'cod' } });
  assert.equal(order.status, 409);
  assert.equal((await call('/admin/dishes', { method: 'POST', body })).status, 201); // re-adding brings it back
});
