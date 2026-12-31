# Multi-shop platform roadmap

This personal project can run locally and be deployed directly by following [SETUP.md](SETUP.md). The staging items record acceptance results from a separate staging environment.

Status: proposed rollout. This roadmap tracks the work in both the Admin/API and [multi-shop-storefront](https://github.com/koniz-dev/multi-shop-storefront).

## Goal

Run one shared Admin/API and one shared storefront. People request a workspace or a shop, and the operator is emailed and approves it in Super Admin. Once approved, owners configure and publish their own shop and manage integration credentials within the access they were given. Adding a shop needs no change to environment variables and no rebuild of either app.

MVP milestone: move one existing shop and open one new shop on the same storefront. If the new shop has its own backend, the operator can issue and revoke a key limited to that shop from Super Admin.

## Target architecture

| Part | Responsibility |
| --- | --- |
| Super Admin at `/platform` | Approve or reject requests, manage workspace and shop status, issue or revoke keys, look up the action history |
| Customer Admin | Sign in with Clerk, manage the shops they have access to, preview or publish the storefront |
| Shared storefront | Look up the shop by slug at runtime, show the published catalog, keep cache and carts separate per shop, check out |
| Integration API | Serve customers' backends with narrowly scoped keys. The planned MVP scopes are `catalog:read` and `checkout:create` |

- A workspace stands for one customer and can own several shops. A request to open a workspace asks for the right to manage one. A request to open a shop creates it in an existing workspace, or creates both if it is the first shop.
- Use `workspaceId` for ownership and membership, and keep `storeId` to limit catalog, variant and order queries. Check access on the server for every page, API and action on related data.
- The MVP roles are `PLATFORM_ADMIN` and `WORKSPACE_OWNER`. Staff assigned to single shops come after the pilot.
- Requests need a Clerk account with a verified email. Approval grants access by Clerk user ID, and the notification email links to a request page that checks access. The request states `PENDING`, `APPROVED` and `REJECTED` are independent of the shop states `DRAFT`, `PUBLISHED` and `SUSPENDED`.
- The MVP storefront uses the path `/s/<slug>`. The slug is a public identifier. Integration secrets live in the backend. Catalog and order management use a Clerk session plus workspace and shop access.

## What had to change

- Admin checked access by `Store.userId`. The store route let any signed-in user create a shop, and Settings gave out the `/api/<storeId>` address to put in the storefront. See the [Prisma schema](prisma/schema.prisma), [store API](app/api/stores/route.ts) and [Settings](app/%28dashboard%29/%5BstoreId%5D/%28routes%29/settings/components/settings-form.tsx).
- The storefront read the catalog and called checkout through `NEXT_PUBLIC_API_URL`. Checkout in Admin used one `FRONTEND_STORE_URL` as the return address. Both the way a shop is chosen and checkout had to change before the per-shop settings could go. See [getting products](https://github.com/koniz-dev/multi-shop-storefront/blob/aafbdaee61ccbb57cf8096f97f49f7671140ba62/actions/get-products.ts) and the [Checkout API](app/api/%5BstoreId%5D/checkout/route.ts).

## Milestones

### 1. Workspaces and access

- [x] Add `Workspace`, `WorkspaceMember` and `Store.workspaceId` in a way that stays compatible with current data. Keep Clerk and MongoDB/Prisma.
- [x] Add shared access checks for Admin, data routes and Super Admin. Set up Super Admin by verified Clerk user ID on the server.
- [x] Review detail queries and nested relations. Check that the main record and its related categories, variants and orders all belong to the right shop.
- [ ] Accept the Clerk flow and real data on staging before rollout.

Acceptance: two test workspaces work independently. Account A is refused when it reads B's data or links to it, even when it knows the ID.

Staging rollout:

1. Point `DATABASE_URL` at the staging MongoDB, then run `npx prisma db push` to create the workspace indexes and `npx prisma generate` for the client. Stop and check if Prisma warns about data loss.
2. Set `PLATFORM_ADMIN_USER_IDS` on the server to the Clerk user IDs of the verified admin accounts, separated by commas. Only these accounts can open `/platform`.
3. Check with two Clerk accounts. The old owner still sees and manages shops with an empty `workspaceId`. A new shop joins its creator's workspace. Once a shop has a workspace, access comes from membership.
4. Try to read and change shop B's resources through shop A's address, link A's product to B's category, and check out in A with B's variant. All of these must be blocked. Check the old shop's normal catalog and checkout again.

Moving old shops into workspaces in batches belongs to milestone 5. Legacy ownership only applies while `workspaceId` is empty.

### 2. Requests, email and Super Admin

- [x] Add `AccessRequest`, a decision log and mail delivery tracking. Build the request form, the waiting page and the request list at `/platform`.
- [x] Save the request before sending mail. Notify the operator, allow resending after an error and limit bursts of requests. After a decision, send the result to the applicant.
- [x] Approve and grant access in one MongoDB transaction. Record who approved, when and why. Replace direct shop creation with an approval request.
- [x] Let owners set a banner and publish within their access.
- [x] Let the operator suspend and restore shops in Super Admin. Owners can preview the saved banner and featured products in Admin.
- [ ] Accept requests, both decisions and real email on staging.

Acceptance: applicants get the right access after approval. One request creates one set of data. Mail errors can be retried from the list without sending the request again.

Staging rollout: use a MongoDB replica set, apply the new indexes with `npx prisma db push` and regenerate Prisma Client. Test with two Clerk accounts whose primary email is verified. New shops start as `DRAFT`; existing shops without a status keep their storefront access.

| Server environment variable | Meaning |
| --- | --- |
| `PLATFORM_ADMIN_USER_IDS` | Clerk user IDs of the approvers, separated by commas |
| `ADMIN_APP_URL` | Base address of Admin, used for links in mail |
| `GMAIL_ADDRESS` | Sender address, and the inbox where the operator receives new requests |
| `GMAIL_APP_PASSWORD` | App password used to send through [Gmail SMTP](https://developers.google.com/workspace/gmail/imap/imap-smtp) |

Check one workspace request and one shop request, including a first shop, an existing workspace and a rejection. Try approving twice at the same time. Use a broken mail setting on staging for a while to confirm that the request is still saved and that resending works once the setting is fixed.

### 3. Storefront chooses the shop at runtime

- [x] Look up the slug on the server through one shared Admin/API address. Load the status, banner and catalog of that shop. Slug paths only serve published shops.
- [x] Move data fetching to the server. Keep cache, navigation, product pages and carts within a shop. Copy an old cart when its shop is known.
- [x] Send browser checkouts through an endpoint on the storefront's own domain. Identify the shop again on the server before forwarding.
- [ ] Accept two existing shops, one new shop and test payments on staging.

Acceptance: two shops show their own catalog, banner and cart on the same deployment. A third shop is published from Admin with no change to the build settings.

Staging rollout:

1. Apply the `StorefrontConfig` indexes to the staging MongoDB, regenerate Prisma Client and deploy the Admin/API first. Set `STOREFRONT_APP_URL` to the HTTPS origin of the shared storefront. Keep `FRONTEND_STORE_URL` for checkout from the old address.
2. Deploy the storefront with `STOREFRONT_API_URL` pointing to `https://<admin>/api`. You can keep `NEXT_PUBLIC_API_URL` and `DEFAULT_BILLBOARD_ID` for the old routes, or set `STOREFRONT_LEGACY_API_URL` on the server. See the [storefront settings](https://github.com/koniz-dev/multi-shop-storefront#runtime-storefront-configuration).
3. In **Online store**, set the slug, choose the shop's banner and publish. The slug is fixed once saved so that links keep working. Shops without a slug keep their current address and API. `/s/<slug>` only works after publishing.
4. In one browser, add items to A, switch to B, reload and return to A. Carts use the shop ID and are only shared between the old address and the slug address when both have the same origin and shop. Load an old cart whose shop is known. Check that slug checkout returns to `/s/<slug>/cart` and old checkout returns to `/cart`.

### 4. Checkout and integration credentials

- [x] Create Stripe sessions from the shop's own prices and stock, hold stock for a limited time and take the return address from settings. Verify webhook signatures, match orders and handle repeated events without changing the order or stock twice.
- [x] Add `ApiGrant` for shop, scope, expiry and revocation, and `ApiCredential` for the identifier and hash of the secret. Keep the integration API apart from the admin API.
- [x] Let Super Admin grant integration access per shop. Super Admin and the owner can issue secrets while signed in. A secret is shown only in the result of issuing or rotating it.
- [x] Allow rotation with a changeover of up to 15 minutes, and revoke all keys of a grant at once. Audit granting, issuing, rotating and revoking.
- [ ] Accept Stripe test mode, retries, repeated and expired webhooks and the API key lifecycle on staging.

Acceptance: checkout in shop A returns to storefront A. A resent webhook does not record a payment twice. Shop A's key only works on the endpoints granted to A and stops as soon as it is revoked.

Deploy the Admin/API before the storefront and apply the new Prisma indexes to the staging MongoDB replica set. Keep `STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET`, `STOREFRONT_APP_URL` and `FRONTEND_STORE_URL` right for the environment. Register four events on `/api/webhook`: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `checkout.session.expired`. Returns that carry a session ID check the order status through the server. Stock is held for the 35-minute session and given back when the session expires or the payment fails. After going back from Stripe, the buyer can open the session again. Payment sessions opened before the rollout keep using the compatible webhook. Old orders that were paid without enough stock show as needing a stock check.

In **Super Admin → Shops**, create a grant with a scope and an expiry date. The owner opens **API integrations** to receive or rotate the secret. Look up the history per shop in Super Admin. Share the link to the page when you need to tell someone, and keep the secret in the backend's settings. This flow never emails secrets.

| Integration endpoint | Scope |
| --- | --- |
| `GET /api/integrations/<storeId>/catalog?after=<cursor>` | `catalog:read` |
| `POST /api/integrations/<storeId>/checkout` | `checkout:create` |

Send `Authorization: Bearer <secret>`. Checkout takes `items` with `variantId` and `quantity`, and an optional `storefrontSlug` to return to the shared storefront. The client creates an `Idempotency-Key` from a random UUID v4 and reuses it when retrying the same cart.

### 5. Move existing shops and run the pilot

- [x] Prepare the backfill CLI with a dry run, a manifest per shop and a verify command. Prepare a per-shop switch for the slug route and a way back for open Stripe sessions. See the [staging pilot runbook](docs/staging-shop-pilot.md).
- [ ] Back up and rehearse the backfill on staging. Restore the workspace owner from `Store.userId` and assign the workspace, slug and banner shop by shop. The backfill can be repeated safely and keeps `storeId`, products and orders.
- [ ] Deploy the compatible Admin/API first. Then deploy the slug storefront and switch each shop through its rollout setting. Keep the old route during the changeover with a clear scope and no way around the new access checks.
- [ ] Check one old shop and one new shop end to end. Watch for errors in mail, access, storefront, checkout and webhooks. Compare the orders made before and after the switch.
- [ ] Rehearse rolling back one pilot shop to its old route while keeping its data and accepting webhooks for open checkouts. Once the pilot is stable, remove the static address settings and old routes in batches.

Acceptance: the operator receives mail, approves and issues keys. A customer publishes a shop on the running storefront. The old shop keeps its history and completes checkouts after the switch.

## Repo layout

**Decision: keep two repos, joined by a parent repo.** `multi-shop-admin` holds the Admin/API, schema and roadmap. `multi-shop-storefront` holds the storefront. [multi-shop-platform](https://github.com/koniz-dev/multi-shop-platform) includes both as submodules and records which versions belong together. Each app has its own pipeline and deployment. API changes go in this order: the backend supports the new shape alongside the old one, the storefront switches, and the old route is removed. Link the pull requests of both repos to the same milestone and run the integration tests on staging.

Consider a **monorepo** later. Merging is worth it when API contract changes often touch both repos, when a shared schema or types are needed to catch differences at build time, or when testing the two apps together becomes clearly awkward. The multi-shop architecture and publishing new shops do not depend on that decision.

Both apps use npm and declare the same Next.js and React versions, so a merge could start with npm workspaces. Keep the two deployments, two sets of environment variables and per-app build settings. The shared package would hold only the API contract and client data types.

```text
apps/admin
apps/storefront
packages/api-contract
```

Do the merge as a separate piece of work. Keep the Git history of both repos, check the build and preview of both apps, and switch pipelines once they behave the same. Do not combine it with moving tenant data.

## Open decisions

- [ ] **Who receives the money.** The pilot can use the current Stripe flow for shops run by the platform. If each owner is to be paid directly, choose a [Stripe Connect](https://docs.stripe.com/connect/charges) setup and finish onboarding their payout accounts before turning on real payments for them.
- [ ] **Operational email.** Fill in the Gmail account and check both kinds of email and how delivery errors are followed up before accepting milestone 2.
- [ ] **After the pilot.** Consider custom domains, detailed staff permissions and a write API for third parties, based on real demand.
