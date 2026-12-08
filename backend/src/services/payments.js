/**
 * Veloz Pay: the app's own payment gateway for UPI and cards.
 *
 * It follows the usual payment-gateway flow: a UPI collect request the customer approves in
 * their UPI app, and a card payment confirmed with an OTP. It runs in test mode only. Banks and UPI
 * apps are not connected, so no real money moves, and only the test UPI IDs and test cards listed in
 * backend/.env are accepted. Full card numbers, CVVs and expiry dates are never stored or logged.
 */
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { HttpError } from '../middleware/errors.js';

const FAILURES = {
  failed: 'The payment was declined in your UPI app',
  declined: 'Your bank declined this card',
  insufficient_funds: 'Insufficient balance in your account',
  expired: 'The UPI request expired before it was approved',
};
const OUTCOMES = ['success', ...Object.keys(FAILURES)];
const SESSION_MS = 5 * 60_000;
export const MAX_OTP_TRIES = 3;

/** Parses "id:outcome,id:outcome" from .env. Entries with an unknown outcome are skipped. */
function parseList(raw, normalize, name) {
  const list = new Map();
  for (const entry of raw.split(',').map((s) => s.trim()).filter(Boolean)) {
    const i = entry.lastIndexOf(':');
    const key = normalize(i > 0 ? entry.slice(0, i) : entry);
    const outcome = i > 0 ? entry.slice(i + 1).trim() : 'success';
    if (!key || !OUTCOMES.includes(outcome)) {
      console.warn(`${name}: skipped "${entry}". Use value:outcome, outcome one of ${OUTCOMES.join(', ')}`);
      continue;
    }
    list.set(key, outcome);
  }
  return list;
}

const digits = (s) => String(s ?? '').replace(/\D/g, '');
const testUpi = parseList(env.velozPay.upi, (s) => s.trim().toLowerCase(), 'VELOZ_PAY_TEST_UPI');
const testCards = parseList(env.velozPay.cards, digits, 'VELOZ_PAY_TEST_CARDS');
const testOtp = digits(env.velozPay.otp);

export const paymentMode = () => (testOtp.length >= 4 && (testUpi.size || testCards.size) ? 'veloz' : 'disabled');

/** What the payment window shows as test details. Nothing here is a secret: it is test data. */
export function testDetails() {
  if (paymentMode() !== 'veloz') return null;
  return {
    upi: [...testUpi].map(([id, outcome]) => ({ id, outcome })),
    cards: [...testCards].map(([number, outcome]) => ({ number, brand: cardBrand(number), outcome })),
    otp: testOtp,
  };
}

export function cardBrand(number) {
  if (/^4/.test(number)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(number)) return 'Mastercard';
  if (/^3[47]/.test(number)) return 'Amex';
  if (/^(60|65|81|82|508)/.test(number)) return 'RuPay';
  return 'Card';
}

/** Luhn checksum: catches mistyped card numbers. */
function luhn(number) {
  let sum = 0;
  for (let i = 0; i < number.length; i++) {
    let d = Number(number[number.length - 1 - i]);
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

function unavailable() {
  if (paymentMode() !== 'veloz') throw new HttpError(400, 'Online payments are not configured. Please pay by cash.');
}

/** Starts a UPI collect request. The customer "approves" it in their UPI app after a short wait. */
export function startUpi(vpa) {
  unavailable();
  const id = String(vpa ?? '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{2,64}@[a-z0-9]{2,32}$/.test(id)) throw new HttpError(400, 'Enter a valid UPI ID, like name@bank');
  const outcome = testUpi.get(id);
  if (!outcome) throw new HttpError(400, 'This UPI ID is not registered. Veloz Pay is in test mode: use a test UPI ID.');
  const now = Date.now();
  const [name, bank] = id.split('@');
  return {
    kind: 'upi',
    label: `UPI ${name.slice(0, 2)}${'•'.repeat(Math.max(name.length - 2, 2))}@${bank}`,
    outcome,
    readyAt: new Date(now + env.velozPay.upiApprovalMs),
    expiresAt: new Date(now + SESSION_MS),
    otpTries: 0,
  };
}

/** Checks the card and starts a payment that waits for the OTP. */
export function startCard(body = {}) {
  unavailable();
  const number = digits(body.number);
  const brand = cardBrand(number);
  if (number.length < 12 || number.length > 19 || !luhn(number)) throw new HttpError(400, 'Check the card number');

  const [, mm, yy] = String(body.expiry ?? '').match(/^\s*(\d{1,2})\s*\/\s*(\d{2})\s*$/) || [];
  const month = Number(mm);
  if (!(month >= 1 && month <= 12)) throw new HttpError(400, 'Enter the expiry as MM/YY');
  if (new Date(2000 + Number(yy), month, 1) <= new Date()) throw new HttpError(400, 'This card has expired');

  if (!new RegExp(`^\\d{${brand === 'Amex' ? 4 : 3}}$`).test(String(body.cvv ?? ''))) throw new HttpError(400, 'Check the CVV');
  if (String(body.name ?? '').trim().length < 2) throw new HttpError(400, 'Enter the name on the card');

  const outcome = testCards.get(number);
  if (!outcome) throw new HttpError(400, 'This card is not accepted. Veloz Pay is in test mode: use a test card.');
  return {
    kind: 'card',
    label: `${brand} •••• ${number.slice(-4)}`,
    outcome,
    expiresAt: new Date(Date.now() + SESSION_MS),
    otpTries: 0,
  };
}

export function otpMatches(otp) {
  const given = Buffer.from(digits(otp));
  const expected = Buffer.from(testOtp);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

export const failureMessage = (outcome) => FAILURES[outcome] || 'The payment failed';
export const transactionId = () => `vzpay_${crypto.randomBytes(9).toString('base64url')}`;
