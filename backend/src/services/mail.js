import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const transport = env.smtp.host
  ? nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  })
  : null;

export const canSendMail = Boolean(transport);

/** Sends a password-reset link. Without SMTP settings, prints it to the server log (development only). */
export async function sendResetEmail(to, name, link) {
  if (!transport) {
    if (!env.isProd) console.log(`\n[password reset] ${to}\n${link}\n`);
    else console.warn('Password reset requested but SMTP_HOST is not set; no email was sent.');
    return;
  }
  await transport.sendMail({
    from: env.smtp.from,
    to,
    subject: 'Reset your Veloz password',
    text: `Hi ${name},\n\nUse this link to choose a new password. It works once and expires in 30 minutes:\n${link}\n\nIf you did not ask for this, ignore this email; your password stays the same.\n\nVeloz`,
    html: `<p>Hi ${escapeHtml(name)},</p><p>Use this link to choose a new password. It works once and expires in 30 minutes:</p><p><a href="${link}">Reset my password</a></p><p>If you did not ask for this, ignore this email; your password stays the same.</p><p>Veloz</p>`,
  });
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
