import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { app } from './app.js';
import { addMissingDishes, ensureAdmin } from './data/seed.js';

try {
  await connectDB();
  await addMissingDishes();
  await ensureAdmin();
  app.listen(env.port, () => console.log(`Veloz API on http://localhost:${env.port}`));
} catch (err) {
  console.error('Startup failed:', err.message);
  process.exit(1);
}
