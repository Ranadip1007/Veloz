import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import auth from './routes/auth.js';
import catalog from './routes/catalog.js';
import orders from './routes/orders.js';
import admin from './routes/admin.js';
import { errorHandler } from './middleware/errors.js';
import { paymentMode } from './services/payments.js';

export const app = express();
// Hosts such as Render sit behind one proxy; rate limits need the real client IP.
if (env.isProd) app.set('trust proxy', 1);

// The CSP is off so remote food photos can load.
app.use(helmet({ contentSecurityPolicy: false, crossOriginOpenerPolicy: false }));
app.use(cors({ origin: env.clientOrigins }));
app.use(express.json({ limit: '50kb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 300 }));

app.get('/api/health', (_req, res) => res.json({ status: 'ok', paymentMode: paymentMode() }));
app.use('/api/auth', auth);
app.use('/api/orders', orders);
app.use('/api/admin', admin);
app.use('/api', catalog);
app.use('/api', (_req, res) => res.status(404).json({ message: 'Not found' }));

// In production one server serves both the API and the built React app.
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');
if (env.isProd && fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use(errorHandler);
