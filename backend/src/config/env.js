import 'dotenv/config';
import crypto from 'node:crypto';

const isProd = process.env.NODE_ENV === 'production';

if (isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET (32+ characters) is required in production');
}
if (isProd && !process.env.MONGODB_URI) throw new Error('MONGODB_URI is required in production');

export const env = {
  isProd,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/veloz',
  jwtSecret: process.env.JWT_SECRET || crypto.randomBytes(48).toString('hex'),
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  // Veloz Pay test credentials (see services/payments.js). Blank = cash on delivery only.
  velozPay: {
    upi: process.env.VELOZ_PAY_TEST_UPI || '',
    cards: process.env.VELOZ_PAY_TEST_CARDS || '',
    otp: process.env.VELOZ_PAY_TEST_OTP || '',
    upiApprovalMs: num('VELOZ_PAY_UPI_APPROVAL_MS', 4000),
  },
  autoProgressOrders: process.env.AUTO_PROGRESS_ORDERS !== 'false',
  adminEmail: (process.env.ADMIN_EMAIL || '').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  // Public address of the site, used in password-reset links.
  appUrl: (process.env.APP_URL || (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',')[0]).trim().replace(/\/$/, ''),
  // Outgoing email (password resets). Blank SMTP_HOST = links are printed to the server log in development.
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'Veloz <no-reply@veloz.app>',
  },
  // Unit-economics assumptions for the admin dashboard's business model (not secrets).
  business: {
    foodCostPct: num('FOOD_COST_PCT', 32),
    packagingPerOrder: num('PACKAGING_PER_ORDER', 12),
    riderPayoutPerOrder: num('RIDER_PAYOUT_PER_ORDER', 40),
    gatewayFeePct: num('GATEWAY_FEE_PCT', 2),
    fixedCostsMonthly: num('FIXED_COSTS_MONTHLY', 150000),
  },
};

function num(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}
