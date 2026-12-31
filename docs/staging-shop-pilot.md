# Shop pilot on staging

The pilot covers one old shop whose storefront is already running and one new shop that goes through approval. Rollout and rollback switch the route of one shop at a time. Both routes use the same `storeId`, catalog, orders and webhook.

## Prepare

1. Choose a separate staging MongoDB replica set. Take a snapshot or back up the database, write down the backup ID and check that it can be restored into another staging database. Save the webhook URL and the current Admin/API and storefront deployment IDs.
2. Check the staging Clerk account behind each `Store.userId`. If you choose an existing workspace, this account must already be its `OWNER`. Never grant access based on an email or display name.
3. Verify that each legacy address opens the right shop. Keep the legacy deployment pointing to that shop's `/api/<storeId>`. Keep the old payment addresses and the webhook that serve sessions that are still open.
4. Confirm that staging uses Stripe test mode, the webhook from [milestone 4](../ROADMAP.md#4-checkout-and-integration-credentials), staging Clerk and a test email setup. Apply the new MongoDB schema and indexes to staging and regenerate Prisma Client. If Prisma warns about data loss, stop and check its report before going on.
5. Deploy the Admin/API, then the storefront that supports `pilotRoute`. Set `STOREFRONT_APP_URL` on Admin and `STOREFRONT_API_URL` on the storefront. Check both apps before writing the pilot settings.

## Configure both apps

Create a separate staging environment for each repo. On Vercel you can use Preview limited to a staging branch, with stable origins. Set the variables in the right environment and deploy again so that the deployment picks them up. Keep secrets in the environment settings or a secret manager. [Vercel Environment Variables](https://vercel.com/docs/environment-variables)

Use Node 22 for both apps during acceptance. Run `npm ci` from the committed lockfile, then `npm run build` with the staging settings. When you change the Next.js version, build in a clean folder so that old types in `.next/dev` are not reused. Stop if installing or building fails. A successful run on a development machine only proves that the app installs and compiles. Staging acceptance has to be confirmed separately with staging settings and services.

### Admin/API

| Variable | Staging value |
| --- | --- |
| `DATABASE_URL` | Staging MongoDB replica set, with the database name in the URI |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | From the same staging Clerk instance. Create the owner and Super Admin accounts there |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/sign-in` and `/sign-up` when using the repo's own pages |
| `PLATFORM_ADMIN_USER_IDS` | Staging Clerk user IDs of the approvers, separated by commas |
| `ADMIN_APP_URL` | HTTPS origin of the staging Admin, used in email links |
| `STOREFRONT_APP_URL` | HTTPS origin of the shared staging storefront, without `/s/<slug>` |
| `FRONTEND_STORE_URL` | Default old address for shops without pilot settings. Pilot shops use `legacyUrl` from the manifest |
| `STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET` | Test API key and the signing secret of the staging webhook |
| `GMAIL_ADDRESS`, `GMAIL_APP_PASSWORD` | Gmail address that sends and receives test requests, and that account's app password |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | To test photo uploads, a staging cloud and the name of its upload preset |

Compare the Clerk variables with the [Clerk documentation](https://clerk.com/docs/guides/development/clerk-environment-variables). In Stripe test mode, register `https://<admin-staging>/api/webhook` for the four events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `checkout.session.expired`. Check that Stripe's requests get past deployment protection and that valid events receive a 2xx answer. [Stripe Webhooks](https://docs.stripe.com/webhooks)

After taking a snapshot, run `npx prisma db push` in the Admin repo with `DATABASE_URL` pointing to the right staging database, then `npx prisma generate`. Before deploying the storefront, sign in with Clerk and check that Super Admin can open `/platform` while an ordinary account is refused.

### Shared storefront and legacy deployment

| Deployment | Variable | Staging value |
| --- | --- | --- |
| Shared | `STOREFRONT_API_URL` | `https://<admin-staging>/api`, without a store ID |
| Serves the old route | `STOREFRONT_LEGACY_API_URL` | `https://<admin-staging>/api/<pilot-storeId>` when running the new storefront. An old deployment can keep `NEXT_PUBLIC_API_URL` with the same address |
| Serves the old route | `DEFAULT_BILLBOARD_ID` | The shop's legacy banner, if it has one |
| Serves the old route | `LEGACY_CART_STORE_ID` | Only when you know exactly which shop the old carts on that origin came from |

If staging uses two origins for the shared and legacy storefronts, check that both can call the staging API. The legacy origin must open the pilot shop's catalog at `/`. The shared storefront can serve only `/s/<slug>` when no legacy settings are present. To check the banner, use a valid test picture that the staging storefront can load.

## Manifest and dry run

Copy the [sample manifest](pilot-staging.example.json) out of the repo as `pilot-staging.json`. Replace the sample values with staging data before running anything. `legacyUrl` is the origin of the old storefront (HTTPS, or HTTP on localhost). Each legacy origin may point to only one shop in the manifest.

- Take `storeId` from the old shop's `/<storeId>/settings` address on the staging Admin.
- In the staging database, find the `Store` record with `_id = storeId`, use its `userId` as `ownerId` and compare it with the user in staging Clerk. Find `StorefrontConfig` by `storeId` to get the saved slug and banner. To use the legacy banner, compare `DEFAULT_BILLBOARD_ID` with the shop's `Billboard` record. When working on a copied database, stop if the ID exists only in production Clerk, and prepare test data with a matching staging owner.
- `ownerId` must match `Store.userId`. `workspaceName` creates or reuses a workspace for that legacy owner. To join an existing workspace, use `workspaceId` instead. A shop that already has a workspace keeps it as long as the manifest's owner has access to it.
- `billboardId` is one of the shop's own banners. Use `null` for no banner. If the shop already has a slug or banner, the manifest must state the current values. A published slug route stays as it is when the shop joins the pilot.
- Set `PILOT_DATABASE_URL` from the staging secret in the command's environment. The CLI reads only this variable. `--target` is the exact `host[:port]/db` part, or the seed list followed by `/db`, without credentials. The commands below use PowerShell 7.

```powershell
$env:PILOT_DATABASE_URL = Read-Host 'MongoDB staging URI' -MaskInput
$pilotArgs = @('--manifest', 'C:/secure/pilot-staging.json', '--target', 'cluster.example.net/ecommerce_staging')
$pilotShop = '64b000000000000000000001'
npm run pilot:shops -- backfill @pilotArgs --shop $pilotShop
```

Save the preflight report. Check the `storeId`, target workspace, route and the number of products, orders, categories and banners. For an exact comparison, count while nobody is writing test data to the shop. Before applying, write down the IDs of a few products, variants and old orders, with the order states, to compare after the pilot.

```powershell
npm run pilot:shops -- backfill @pilotArgs --shop $pilotShop --apply --backup-ref 'replace-with-staging-snapshot-id'
npm run pilot:shops -- verify @pilotArgs --shop $pilotShop
```

The backfill creates a workspace, membership and storefront settings only when needed, then writes `workspaceId` to the shop record. The CLI leaves `storeId` and the catalog, variant, order and payment records unchanged. Shops are handled one after another in separate transactions. If one fails, look for `applied` in the log to see which shops were already written, fix the manifest or the staging data and repeat the dry run. Running the same manifest again does not duplicate workspaces, slugs or shops.

## Start the pilot

```powershell
npm run pilot:shops -- rollout @pilotArgs --shop $pilotShop
npm run pilot:shops -- rollout @pilotArgs --shop $pilotShop --apply
npm run pilot:shops -- verify @pilotArgs --shop $pilotShop
```

1. For the old shop, sign in as its owner before and after the backfill. Compare the shop, the sample data and the saved counts. A different account must not be able to manage it. Check the catalog, banner, cart and a test checkout at both the legacy address and `/s/<slug>`.
2. For the new shop, send a request, receive the email, approve and publish. Issue and revoke a key for that shop. Confirm that a test checkout returns to the right cart. Resend a test webhook to check that stock changes only once.
3. Write down the `storeId`, slug, order ID, Stripe test session ID and time of each case. Watch for errors in mail, approval and keys, slug lookups, checkout 4xx/5xx and webhooks. Pause if access or data does not match, a payment goes to the wrong shop, or a webhook error is unresolved.

## Roll back one shop

1. Create a Stripe test session on the slug address and leave it open. Keep the Admin/API, the Stripe webhook and the storefront deployment that supports the pilot's callback.
2. Switch the route of that shop.

```powershell
npm run pilot:shops -- rollback @pilotArgs --shop $pilotShop
npm run pilot:shops -- rollback @pilotArgs --shop $pilotShop --apply
```

3. Check that the home, category, product and cart pages under the slug redirect to the legacy origin, and that a new checkout POST by slug is blocked. Checkout from the legacy address still uses the same shop and returns to the legacy cart.
4. Complete the Stripe session that was open before the rollback. `/s/<slug>/cart` still accepts Stripe's return address and reads the status of the right shop. The webhook still updates the order and stock exactly once. Check another shop to make sure its route did not change. Write down the state after the rollback and the result of the sample orders.
5. When things are stable, run `rollout` again to turn the slug back on. Keep the legacy address and the callback until the pilot has ended and open sessions are settled. If the two addresses have different origins, their local storage carts stay separate. Customers who continue at the legacy address see the cart saved on that origin.

Rolling back a route keeps the workspace, slug, banner and data. Restoring a snapshot is a separate procedure for a data incident. Rehearse the restore in an isolated database first, and compare the orders, stock and Stripe events that came after the snapshot.

## Acceptance evidence

| Step | What to confirm |
| --- | --- |
| Dry run | Right staging database and shop, `apply: false` in the log, no `applied` line |
| Backfill and repeat | `storeId` and sample data unchanged, same workspace and membership, route `LEGACY` if the slug was never published |
| Rollout | Route `SLUG`, new checkouts return to the slug, legacy checkout still serves the right shop |
| Rollback | Route `LEGACY`, the browser goes to the right origin, new slug checkouts answer 409, the open Stripe session is confirmed through the slug |
| Slug turned back on | Route `SLUG` works again, the control shop and existing orders are unchanged |

Tick acceptance items in the ROADMAP only after real results on staging. Keep reports, test session IDs and order IDs in internal storage, without secrets. When finished, remove `PILOT_DATABASE_URL` from the PowerShell session with `Remove-Item Env:PILOT_DATABASE_URL`.
