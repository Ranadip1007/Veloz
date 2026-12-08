Veloz
A quick-commerce food delivery app: one kitchen, one fast menu. Built with MongoDB, Express, React and Node.

Payments run on Veloz Pay, Veloz's own payment gateway for UPI and cards, built into the app with no third-party gateway. Cash on delivery is also available. See Payments.

Features
Ordering

Menu-first home with categories, time-of-day picks, Order Again, Top 10 and new launches
Veg Mode (re-themes the app), non-veg and healthy filters, search and sorting
Mood and budget picker ("Surprise me")
Calories and protein on every dish, with a cart meter against your daily goal
Favourites, reviews (only for delivered dishes), reorder, scheduled orders
Light and dark mode, responsive layout with a mobile bottom bar
Payments and growth

UPI and card through Veloz Pay, Veloz's own payment gateway (test mode), plus cash on delivery (payable online any time before delivery)
Coupons, Veloz Coins loyalty, rider tips, bill splitting, no-cutlery option
Operations

Live order tracking by status (placed, preparing, picked up, on the way, delivered) and a load-based delivery estimate. Map tracking is not added yet (see Maps)
Business dashboard (/admin): net revenue, contribution profit, margin, repeat rate and period-over-period change; revenue/profit trend, orders per day, busiest-hours heatmap, unit-economics waterfall, P&L with break-even, category and payment mix; order management with filters; menu management: add, edit and remove dishes, pick an existing category or create a new one
Show/hide password on every password field; forgot-password emails with one-time links that expire in 30 minutes
Run it locally
You need Node 20+ and MongoDB (local or Atlas). Dependencies and credentials are not in the repository, so install them and create your own settings:

git clone <repository-url>
cd <repository-folder>
npm install
npm run install:all
cp backend/.env.example backend/.env     # then fill it in (see Environment variables)
cp frontend/.env.example frontend/.env   # optional for local use
npm run dev
Open http://localhost:5173. New dishes in backend/src/data/seed.js are added on every start. npm run seed resets all dishes and coupons to that file, undoing admin price and stock changes, bringing back removed dishes and deleting dishes added in the dashboard. Removed dishes are hidden, not deleted, so past orders keep their links.

The admin dashboard is at /admin; sign in with ADMIN_EMAIL and ADMIN_PASSWORD. Changing ADMIN_PASSWORD in .env takes effect on the next server start.

To preview the dashboard with 90 days of sample customers and orders: npm run seed:demo. Remove them with npm run seed:demo -- --clear (real data is never touched; refuses to run in production).

Business model
The dashboard treats GST as owed to the government and tips as owed to riders, so neither counts as revenue.

Net revenue = food sales − discounts − coins redeemed + delivery and platform fees
Contribution profit = net revenue − food cost − packaging − rider payouts − payment-gateway fees
Operating profit = contribution − fixed costs (prorated)
The cost assumptions (FOOD_COST_PCT, PACKAGING_PER_ORDER, RIDER_PAYOUT_PER_ORDER, GATEWAY_FEE_PCT, FIXED_COSTS_MONTHLY) live in backend/.env.

Password reset email
Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM in backend/.env, and APP_URL to your site address. Without SMTP in development, the reset link is printed in the backend terminal and shown in the sign-in dialog.

Environment variables
Secrets live only in backend/.env, which git ignores. backend/.env.example lists every setting with no real credentials. Anything in frontend/.env that starts with VITE_ is public, so never put secrets there.

Variable	What to put there
MONGODB_URI	Your MongoDB connection string (the example points to a local database)
JWT_SECRET	A long random string: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
ADMIN_EMAIL, ADMIN_PASSWORD	Your own admin login; use a strong password (8+ characters)
CLIENT_ORIGIN, APP_URL	The address of the website
VELOZ_PAY_TEST_*	Test UPI IDs, test cards and the test OTP for Veloz Pay
SMTP_*, MAIL_FROM	Optional, for password-reset emails
If a secret is ever committed, change it at its source (database user, email password, JWT_SECRET). Deleting the file in a later commit does not remove it from git history.

Project structure
backend/    Express API, MongoDB models, seed scripts, tests
frontend/   React + TypeScript + Tailwind app (Vite)
Payments
UPI and card payments go through Veloz Pay, Veloz's own payment gateway. It is built into this app (backend/src/services/payments.js and frontend/src/components/VelozPay.tsx) and uses no third-party gateway. Its flow follows how established gateways work:

UPI: the customer enters a UPI ID, Veloz Pay sends a collect request, and the app waits for it to be approved.
Card: the number is checked (Luhn), the card type is detected, expiry and CVV are checked, then an OTP confirms the payment.
Cash on delivery: pay the rider, or pay online from the order page any time before delivery.
Veloz Pay runs in test mode: banks and UPI apps are not connected, so no real money moves. Only the test UPI IDs, test cards and test OTP set in backend/.env are accepted. Your own values stay in your local .env, which is never committed. The automated tests use their own sample values, which are written in backend/test/api.test.js:

VELOZ_PAY_TEST_UPI: test UPI IDs
VELOZ_PAY_TEST_CARDS: test card numbers
VELOZ_PAY_TEST_OTP: the OTP that confirms card payments
Each entry is value:outcome, separated by commas. The outcome sets what happens when it's used: success, failed, declined, insufficient_funds or expired. backend/.env.example describes the format. When signed in, the payment window lists the test details so testers can tap one to use it. Any future expiry date and any CVV work. Leave these blank to offer cash on delivery only. Full card numbers, CVVs and expiry dates are never stored; orders keep only the card type and last four digits. Refunds for cancelled paid orders are marked "pending" in the app.

Taking real money requires a licensed payment aggregator (in India, RBI-authorised) and PCI DSS compliance for card data.

Maps (coming next)
A map API is not connected yet. For now:

Delivery addresses are typed in by hand, with no map pin or address search.
Order tracking shows the order's stage only, not the rider's position on a map.
Connecting a map API is the next planned step. It will add map-based address picking and a live map of the rider's route. Its API key will go in the .env files, like the other secrets.

Deploy
On a host such as Render or Railway:

Build: npm run install:all && npm run build
Start: npm start
Set NODE_ENV=production, MONGODB_URI, JWT_SECRET (32+ characters), CLIENT_ORIGIN, APP_URL, ADMIN_EMAIL, ADMIN_PASSWORD, the SMTP settings and the VELOZ_PAY_TEST_* settings in the host's environment settings
Set AUTO_PROGRESS_ORDERS=false so order status is controlled from the admin dashboard
Tests
npm test   # needs MongoDB on localhost; uses a throwaway "veloz_test" database
Not included
A map API (coming next, see Maps), real rider GPS, email or OTP verification and automated refunds. Menu, prices and nutrition values are sample data.

