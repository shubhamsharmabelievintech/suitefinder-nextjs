# SuiteFinder API

Node.js, Express 5 and MongoDB (through the Mongoose connection). JavaScript modules, no build step.

## Folders
```
src/
  server.js          starts the server
  app.js             builds the Express application
  config/            settings, data source switches
  db/                MongoDB connection
  routes/            addresses and the checks they need
  controllers/       reads the request, calls services, writes the answer
  services/          the rules and the database work
    auth/            login, sessions, Google sign-in, mobile codes, password reset, WordPress login
    home/            layout, home page, nearby locations
    listing/         markets, city pages, market search
    location/        location page, side panel, follow / message / offer / tour / views
    dashboard/       professional dashboard (inbox, my salons, profile, preferences, followed)
    notifications/   the header bell
    brand/  content/  contact/  mail/  wordpress/
    shared.js        helpers for the copied WordPress data
  middleware/        same-origin check, rate limit, session, JSON body, errors
  utils/
scripts/migrate/     copies the local WordPress database into MongoDB
tests/               API tests (node:test)
```

## Endpoints

Used by the browser (through the website):

| Method and address | Purpose |
|---|---|
| `GET /api/health` | server and database state |
| `GET /api/location`, `GET /api/markets?q=`, `GET /api/nearby?slug=` | visitor's market, search, nearby salons |
| `GET /api/locations/:id` | side panel of the listing |
| `GET /api/brands/:slug/locations?market=` | brand locations in a market |
| `POST /api/contact` | contact and support forms |
| `GET /api/auth/me`, `POST /api/auth/login`, `POST /api/auth/logout` | session |
| `GET /api/auth/google/start`, `/google/callback` | Google sign-in; a new address becomes a professional account |
| `POST /api/auth/profile/code`, `/profile/verify` | signup popup: name and mobile number, then the code |
| `POST /api/auth/signup/otp`, `/signup/verify` | mobile codes (number change in the dashboard) |
| `POST /api/auth/forgot`, `GET /api/auth/reset?key=`, `POST /api/auth/reset` | password reset |
| `POST /api/actions/follow`, `/message`, `/offer`, `/tour` | actions of a logged-in professional (`{ locationId, ... }`) |
| `POST /api/actions/view`, `/state` | view count, button states of cards |
| `GET/POST /api/dashboard/profile`, `POST /profile/phone-code`, `POST /deactivate` | professional profile |
| `GET /api/dashboard/saved?offset=`, `POST /saved/remove` | followed locations |
| `GET /api/notifications` | the header bell (last five days) |
| `GET /api/register/options`, `/locations?q=` | location registration: plans, payment settings, unclaimed locations |
| `POST /api/register/email-code`, `/email-verify`, `/change-role` | account details and the code sent by e-mail |
| `POST /api/register/checkout`, `/confirm` | Stripe payment, then the account and the claim |
| `GET /api/dashboard/salons` | My Salons (requested, followed, touring, offers) |
| `GET/POST /api/dashboard/preferences` | notification preferences |
| `GET /api/dashboard/inbox`, `POST /inbox/:locationId/open`, `POST /inbox/:locationId` | conversations, open (marks as read), reply |

Used while the website renders pages (answers are `{ data }`, `null` when not found):

| Method and address | Page |
|---|---|
| `GET /api/pages/layout`, `/api/pages/home` | menus, footer, home page |
| `GET /api/pages/plans` | subscription prices (Get Started page) |
| `GET /api/listing/markets/:slug`, `/markets/:id/locations`, `/city-states/:slug` | listing |
| `GET /api/listing/cities/:slug?page=` | city archive |
| `GET /api/location-pages/:slug` | single location (session cookie gives the button states) |
| `GET /api/brands/:slug` | brand page |
| `GET /api/content/:slug?page=` | pages, articles, article lists |

## Rules
- Changing requests need an `Origin` listed in `SITE_URL` / `ALLOWED_ORIGINS`.
- Records the API writes are marked `appOwned` (IDs from 1,000,000,000); removed WordPress records are noted in
  `appDeletions`. `npm run migrate` keeps both. Credits and counters are kept in `appUserState` / `appLocationState`.
- `MAIL_MODE=outbox`: nothing is sent; messages stay one day in `mailOutbox`. With `OTP_TEST_CODE=1234` every mobile
  code is 1234 (ignored with any other mail mode).

## Location registration and Stripe
Set `STRIPE_PUBLISHABLE_KEY` and `STRIPE_SECRET_KEY`. Card fields are Stripe's own (Stripe.js); the server only gets
the payment method ID, and claims the location after Stripe reports the payment. Live keys are refused while
`MAIL_MODE=outbox`. Not built yet: coupons, "my location is not here", Stripe webhooks (renewals, failed payments).

## Google sign-in
Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. In the Google Cloud console the OAuth client (type "Web
application") needs the redirect address `<SITE_URL>/api/auth/google/callback`. Without the two settings the button
answers that Google login is not available.

## Tests
`npm test` creates the databases `suitefinder_test_*`, fills them with small sample data and removes them afterwards.
The `suitefinder` database is not touched.

## Before going live
- Set `NODE_ENV=production` (secure cookies) and the real `SITE_URL`; serve the website over HTTPS.
- Keep port 4000 reachable only from the website server.
- The visitor address comes from the `X-Forwarded-For` header. The server in front of the website must overwrite it,
  otherwise the rate limits can be avoided with a made-up header.
- Real e-mail and SMS services (`services/mail/mail.js`); MongoDB with a user name and password.
