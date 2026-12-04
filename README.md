# Set Kids

Set Kids is an online store for children's clothing, from baby sizes through teens. The storefront includes a fitting-room-inspired homepage, category browsing, light and dark themes, and a dedicated size guide.

## Features

- Product catalog with size and color variants, search, filters, favorites, and inventory checks
- Shopping bag, discount codes, wallet credit, and checkout with ZarinPal or cash on delivery
- Product measurements when available and reviews from verified buyers after moderation
- Customer accounts with order history, support tickets, and profile settings
- Admin tools for managing products, inventory, orders, users, articles, and site settings

Built with Next.js 15 App Router, React 19, TypeScript, Tailwind CSS 4, MongoDB, Redis, TanStack Query, and Zod.

## Run locally

Use Node.js 22, npm, MongoDB, and Redis. MongoDB must run as a replica set for transaction-backed checkout. Create a local `.env` file with your settings. The values below are placeholders or local defaults.

| Variable | Local example or purpose |
| --- | --- |
| `MONGO_URI` | `mongodb://localhost:27017/setkids?replicaSet=rs0`. The app also accepts `MONGO_URL`. |
| `REDIS_HOST`, `REDIS_PORT` | `127.0.0.1`, `6379` |
| `ACCESS_TOKEN`, `REFRESH_TOKEN` | Two distinct secrets for signing session tokens |
| `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL` | `http://localhost:3000`, `/api` |
| `SMS_USER`, `SMS_PASS`, `SMS_FROM`, `SMS_PATTERN` | SMS provider settings for one-time codes |
| `SMTP_USER`, `SMTP_PASS` | SMTP credentials for email features |
| `ZARINPAL_MERCHANT_ID` | Merchant ID for live payments |
| `ZARINPAL_PAYMENT_CALLBACK_URL` | The application's full `/checkout/verify` URL |

Keep `.env` out of Git. Replace the sample MongoDB URI with your actual replica set address if it differs.

```bash
npm ci
npm run dev
```

Open [the local storefront](http://localhost:3000).

### Docker

With a root `.env` file in place, start the app, MongoDB replica set, and Redis together.

```bash
docker compose up -d --build
```

Compose sets the internal MongoDB and Redis addresses. Leave `MONGO_URI` unset to use its MongoDB service, because `MONGO_URI` takes precedence over `MONGO_URL`. Uploaded files are stored in the Compose `uploads` volume.

### Test payments

Use the development server and set these values in `.env`.

```dotenv
ZARINPAL_MOCK=true
ZARINPAL_PAYMENT_CALLBACK_URL=http://localhost:3000/checkout/verify
```

Restart the server. Select online payment at checkout to exercise the local success callback without contacting ZarinPal. Mock payments require a loopback callback and are disabled in production, including the production image built by Compose.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | Check TypeScript without emitting files |
| `npm exec -- eslint src` | Lint the source tree |
| `npm run format` | Format source files |

## Project layout

- `src/app/(main)` contains the storefront, product pages, size guide, and checkout.
- `src/app/dashboard` contains the customer and admin panels.
- `src/app/api` contains public, authenticated, admin, and scheduled endpoints.
- `src/components` contains shared UI and page sections.
- `src/services/client` contains client data hooks, and `src/services/server` contains business logic.
- `src/model` contains Mongoose models. `src/configs` configures MongoDB and Redis.
- `src/types` and `src/validators` contain shared types and validation schemas.

## Order automation

The server runs order checks every `ORDER_SWEEP_MINUTES` minutes, with a default of 10. For serverless hosting, set `DISABLE_ORDER_SWEEPER=true` and schedule a request to `/api/cron/orders` with the header `Authorization: Bearer <CRON_SECRET>`.
