# Browser tests for Admin and Storefront

The tests open Chrome and use both apps the way people do: buying with the Stripe Sandbox, delivering, refunding, searching, using discount codes and visiting every page in both languages. The data lives in a temporary local MongoDB that is deleted afterwards. The database in `.env` is never touched and no email is sent.

Most tests read the Vietnamese interface, so the labels in the test files are Vietnamese.

## What you need

- The `multi-shop-admin` and `multi-shop-storefront` repos next to each other, Google Chrome and Node.js 22. Set `STORE_DIR` if the storefront is somewhere else.
- Clerk and Stripe test keys in Admin's `.env`. The tests stop at once if they find a live key.
- The Stripe CLI, signed in to the Sandbox with `stripe login`.

The first run downloads MongoDB (about 600 MB) and creates test accounts, such as `e2e-…+clerk_test@example.com`, in Clerk Development.

## Run

```powershell
npm run build                              # in each repo, after every code change
npm --prefix e2e install                   # first time only
npm run test:e2e                           # everything
npm run test:e2e -- tests/purchase.spec.mjs  # one file
npm --prefix e2e run report                # results, pictures and each step of a failed test
```

- `WORKERS=2` runs two browsers at once. Only use it with more than 3 GB of free memory.
- `UPLOAD=1` also tests photo uploads. Each run leaves one picture in Cloudinary.

## Files

| File | Contents |
|---|---|
| `lib/seed.mjs`, `lib/catalog.mjs` | A sample shop with a year of orders and discount codes, and a shop with 60 products |
| `uat/*.uat.mjs`, `uat.config.mjs` | Take the evidence and write `docs/uat`. Run `npm run uat`. Each run leaves two pictures in Cloudinary |
| `uat/pictures.mjs`, `pictures.config.mjs` | Take the README pictures of the English sample shop. Run `npm run pictures` |
| `tests/purchase.spec.mjs` | Buying, delivering and refunding |
| `tests/checkout-rules.spec.mjs` | Held stock, discount codes and expired payment sessions |
| `tests/demo.spec.mjs` | The read-only demo account: what it sees and that it can't change anything |
| `tests/admin-*.spec.mjs` | Tasks in Admin |
| `tests/storefront.spec.mjs` | Search, filters, pages and the cart |
| `tests/speed.spec.mjs` | Loading speed on a mid-range phone with slow 4G |
| `tests/pages.spec.mjs` | Every page: layout, text, browser errors and accessibility. Pictures are saved in `results/pages` |
