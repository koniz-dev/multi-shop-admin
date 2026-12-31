# Multi-shop Admin

A multi-shop commerce platform: owners request a shop, fill it with products and sell on their own storefront, while platform staff approve and supervise. This repo holds the dashboard, the API and the database schema. Customers use [multi-shop-storefront](https://github.com/koniz-dev/multi-shop-storefront). Both are part of [multi-shop-platform](https://github.com/koniz-dev/multi-shop-platform).

**Live:** [Admin](https://ecommerce-admin-pi-teal.vercel.app) · [Sample storefront](https://ecommerce-store-rho-seven.vercel.app/s/rattan-house) (Stripe test mode, no real payments)

To look inside the admin without an account, choose **View the demo shop** on the sign-in page. The demo is read-only.

![Dashboard with revenue by month](docs/images/dashboard.webp)

| Products | Storefront |
|---|---|
| ![Product list in the dashboard](docs/images/products.webp) | ![Storefront home page](docs/images/storefront.webp) |

## What it does

- **Shops:** request and approval, publishing, suspension, several shops per workspace.
- **Catalog:** products with color and size variants, photos, stock, search that ignores Vietnamese accents.
- **Checkout:** Stripe Checkout with stock held in a database transaction, signed webhooks, and stock returned when a session expires.
- **After the sale:** delivery steps, a private tracking page, confirmation email, full refunds with optional restock.
- **Pricing:** shipping fee with a free-delivery threshold, discount codes with minimum, usage and date limits.
- **Integrations:** API keys with scopes, expiry, rotation and an audit log. Only hashes are stored.
- **Interface:** Vietnamese and English, light and dark, phone layouts.

## Feature documents and acceptance tests

[docs/uat](docs/uat/README.md) (in Vietnamese) covers 13 features with flow diagrams, architecture and data model. Each step of a flow has a numbered screenshot, taken by a script only after the step's checks pass.

## Built with

Next.js 16, React 19, TypeScript, Prisma with MongoDB, Clerk, Stripe, Cloudinary, Tailwind CSS 4, next-intl, Playwright.

## Run it

Follow [SETUP.md](SETUP.md) for the accounts and keys, then:

```bash
npm install
npm run dev
```

| Command | Purpose |
|---|---|
| `npm run build` | Production build |
| `npm run test:e2e` | Browser tests for both apps, see [e2e](e2e/README.md) |
| `npm run pictures` | Retake the README pictures |
| `npm run uat` | Retake the screenshots and rewrite `docs/uat` |
| `node --env-file=.env scripts/demo/seed.mjs --storefront=<url>` | Preview adding the sample shop. Add `--apply` to create it |

See also the [multi-shop roadmap](ROADMAP.md).
