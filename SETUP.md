# Run and deploy the multi-shop platform

You deploy one `multi-shop-admin` and one `multi-shop-storefront`. Every shop that is approved and published gets the address `/s/<slug>` on the shared storefront. Owners manage their shops in Admin. Per-shop API keys are only needed to connect a separate backend.

This guide uses PowerShell and Node.js 22, with the two repos next to each other. Run the commands one line at a time. If you already have the code, open PowerShell in `multi-shop-admin` and start at step 2.

## 1. Get the code

```powershell
node --version
git clone --recurse-submodules https://github.com/koniz-dev/multi-shop-platform.git
Set-Location .\multi-shop-platform\multi-shop-admin
```

Install Node.js 22 if the first line does not show `v22`. [Node.js](https://nodejs.org/en/download)

## 2. Collect the keys

1. **MongoDB Atlas → `DATABASE_URL`.** Create an Atlas cluster. Under **Database Access**, create a database user that can read and write the app's database. Under **Network Access**, allow the IP of the machine that runs the commands. In the cluster choose **Connect → Drivers** and copy the URI. Fill in the password, URL-encoded if it has special characters, and add the database name after the hostname, before the `?`. It looks like `mongodb+srv://user:password@cluster.example.net/ecommerce?retryWrites=true&w=majority`. To keep an existing shop, use its current URI and database name and see [step 7](#7-if-you-already-have-a-shop). [MongoDB Atlas](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/) · [Prisma MongoDB](https://www.prisma.io/docs/orm/v6/overview/databases/mongodb)
2. **Clerk → `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` and `PLATFORM_ADMIN_USER_IDS`.** In the Clerk Dashboard create or choose an app, turn on sign-up with a verified email, then open **API Keys**. Both keys must come from the same instance. Use the Development instance locally. Under **Users**, find or create your account and copy its User ID, which starts with `user_`. For production, use a production instance on a domain you have configured, and take all three values from it. To keep an existing shop, keep the Clerk instance that holds its owners' IDs. [Clerk variables](https://clerk.com/docs/guides/development/clerk-environment-variables) · [Clerk production](https://clerk.com/docs/guides/development/deployment/production)
3. **Gmail SMTP → `GMAIL_ADDRESS` and `GMAIL_APP_PASSWORD`.** In your Google account turn on **2-Step Verification**, open **App passwords**, create one for this app and copy the 16-character code. Put your Gmail address in `GMAIL_ADDRESS` and the code in `GMAIL_APP_PASSWORD`. The app sends from that address and delivers notices about new requests to the same inbox. After a request is approved or rejected, the app emails the result to the applicant's verified Clerk address. Gmail SMTP uses TLS on port 465. [Create an App Password](https://support.google.com/accounts/answer/185833) · [Gmail SMTP settings](https://developers.google.com/workspace/gmail/imap/imap-smtp)
4. **Cloudinary → `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` and `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET`.** Copy the cloud name from the dashboard. Under **Settings → Upload → Upload Presets**, create an **Unsigned** preset for the widget, limit it to image formats and turn on **Disallow public ID**. Fill in the preset name. If you already use Cloudinary, fill in your current cloud name and preset. [Cloudinary Upload Presets](https://cloudinary.com/documentation/upload_presets)
5. **Stripe → `STRIPE_API_KEY` and `STRIPE_WEBHOOK_SECRET`.** Choose a Sandbox, open **Developers → API keys** and copy the `sk_test_…` secret key. Locally, the Stripe CLI gives you the `whsec_…` value in step 3. When you deploy, take the signing secret from the webhook endpoint in Stripe Workbench, as in step 5. Stay in the Sandbox until the payment flow is fully checked. Both values must belong to the same Stripe environment. [Stripe API keys](https://docs.stripe.com/keys) · [Stripe Webhooks](https://docs.stripe.com/webhooks)

## 3. Fill in the variables and run Admin locally

To try Stripe locally, install the Stripe CLI and run these commands in a separate PowerShell window. Keep the listener open and copy the `whsec_…` value it prints. [Install the Stripe CLI](https://docs.stripe.com/cli/install)

```powershell
stripe login
stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired,refund.created,refund.updated,refund.failed --forward-to http://localhost:3000/api/webhook
```

In the window that is in the Admin repo, open the settings file.

```powershell
notepad .env
```

Use these lines as a template. If the file already has settings, update each variable. Prisma reads `.env` when you run it from the root of the Admin repo. Leave the signing secret empty if you are not trying Stripe locally yet.

```dotenv
DATABASE_URL="mongodb+srv://USER:PASSWORD@CLUSTER/ecommerce?retryWrites=true&w=majority"
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_REPLACE
CLERK_SECRET_KEY=sk_test_REPLACE
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
PLATFORM_ADMIN_USER_IDS=user_REPLACE
ADMIN_APP_URL=http://localhost:3000
STOREFRONT_APP_URL=http://localhost:3001
STRIPE_API_KEY=sk_test_REPLACE
STRIPE_WEBHOOK_SECRET=
GMAIL_ADDRESS=you@gmail.com
GMAIL_APP_PASSWORD=REPLACE_WITH_APP_PASSWORD
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=REPLACE
NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET=REPLACE
```

Git and the Vercel CLI ignore every `.env*` file in both repos. Keep local keys here and enter the Production values separately on Vercel. If PowerShell still has a `DATABASE_URL` from an earlier run, open a new window and check the database name before running Prisma. If Admin has used `.env.local`, look for duplicate variables, because Next.js prefers that file over `.env`.

```powershell
npm ci
npx prisma validate
npx prisma db push
npm run dev
```

If the database already has data, make a backup before `db push`. If Prisma warns about possible data loss, stop and check the change. Open [Admin](http://localhost:3000/sign-in), then check [Platform admin](http://localhost:3000/platform).

## 4. Run the storefront and open the first shop

In a second PowerShell window, go to the storefront repo and open its settings file.

```powershell
Set-Location ..\multi-shop-storefront
notepad .env.local
```

```dotenv
STOREFRONT_API_URL=http://localhost:3000/api
```

```powershell
npm ci
npm run dev -- --port 3001
```

1. With a different Clerk account, open the [request page](http://localhost:3000/requests). Choose to open a shop, enter the shop name and the name of its first workspace, and send the request.
2. Check the inbox that receives requests. With your own account, open [Platform admin](http://localhost:3000/platform), approve the request and check the result email on the applicant's side.
3. As the shop owner, add a banner, a category, a size, a color and an active product with at least one active variant in stock. Give each variant its own SKU. Mark the product as featured to show it on the home page.
4. Open **Online store**, enter the address, choose a banner and save. Check the preview, publish, then open `http://localhost:3001/s/<slug>`. With a second shop, check that the two carts are separate.
5. If the Stripe listener is running, check out with the test card `4242 4242 4242 4242`, any future expiry date and any CVC. Check that the webhook returns 2xx and that the order becomes paid. [Stripe test cards](https://docs.stripe.com/testing)

### Add a sample shop and a public demo

`scripts/demo/seed.mjs` adds the sample shop Rattan House, and `scripts/demo/account.mjs` adds a **View the demo shop** button to the sign-in page. Visitors can then open every page of the sample shop but change nothing. Each script shows what it would do until you add `--apply`.

```powershell
node --env-file=.env scripts/demo/seed.mjs --storefront=http://localhost:3001 --apply
node --env-file=.env scripts/backfill-search.mjs --apply
node --env-file=.env scripts/demo/account.mjs --apply
```

To close the demo, delete the workspace member whose role is `DEMO`.

### Give a separate backend a key

In **Platform admin → Shops**, choose the shop, set an expiry and grant `catalog:read` or `checkout:create` as needed. The owner then opens **API integrations** to issue the key and must save the secret while it is shown. The partner's backend sends `Authorization: Bearer <secret>` to `GET /api/integrations/<storeId>/catalog` or `POST /api/integrations/<storeId>/checkout` on Admin. After a rotation, update the backend with the new secret. The old key works for up to 15 more minutes. Revoking a grant stops its keys at once. The shared storefront keeps using `STOREFRONT_API_URL`.

## 5. Deploy both apps to Vercel Production

Use one production project per repo. If a project already serves an existing shop, link that project and write down its current settings. For a new app, `vercel link` can create the project from your local folder before anything is deployed. Prepare two stable domains under **Settings → Domains** before filling in the variables. Admin can use the domain you configured for Clerk Production. [Vercel CLI](https://vercel.com/docs/projects/deploy-from-cli) · [Domains on Vercel](https://vercel.com/docs/domains/working-with-domains/add-a-domain)

Run the commands on the machine that has the version you want to deploy, starting in the Admin repo.

```powershell
npx vercel@latest login
npx vercel@latest link
Set-Location ..\multi-shop-storefront
npx vercel@latest link
```

Keep **Root Directory** at the root of each repo. Both repos already declare Next.js, Node.js 22, the install command `npm ci` and the build command `npm run build`. Under **Settings → Environment Variables**, choose **Production** and fill in the groups below. [Vercel settings in the repo](https://vercel.com/docs/project-configuration) · [Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

- **Admin.** Use the list from step 3 with the production database, the Clerk production keys and user IDs, `ADMIN_APP_URL=https://<admin-domain>` and `STOREFRONT_APP_URL=https://<storefront-domain>`. The MongoDB network settings must let in both the machine that runs Prisma and the Vercel runtime. [Atlas IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/)
- **Gmail on Admin.** Fill in `GMAIL_ADDRESS` and `GMAIL_APP_PASSWORD` for **Production**, with the App Password marked **Sensitive**. If they are missing or Gmail refuses to send, requests and decisions are still saved. After fixing the settings and redeploying Admin, you can resend from the request's page in Platform admin.
- **Stripe on Admin.** For a new app, create a Sandbox webhook in Stripe Workbench that points to `https://<admin-domain>/api/webhook`, choose the seven events from the `stripe listen` command in step 3 and put the endpoint's signing secret in `STRIPE_WEBHOOK_SECRET`. For an app that already takes real payments, use its Live key and webhook and check that all seven events are selected. Stripe needs to reach the endpoint over public HTTPS. [Stripe Webhooks](https://docs.stripe.com/webhooks)
- **Storefront.** Set `STOREFRONT_API_URL=https://<admin-domain>/api`. See step 7 if you keep the old routes.

If the production database is not the one that received the schema in step 3, run these commands from the Admin repo in PowerShell 7. Paste the production URI when asked.

```powershell
$env:DATABASE_URL = Read-Host 'MongoDB production URI' -MaskInput
npx prisma db push
node scripts/backfill-search.mjs
node scripts/backfill-search.mjs --apply
Remove-Item Env:DATABASE_URL
```

The two `backfill-search` commands fill in the search text of older products and orders. The first only counts, the second writes. They are safe to run again.

Deploy Admin first. Wait until the deployment is **Ready**, open `https://<admin-domain>/platform` and check your Clerk production account. Then deploy the storefront. In each repo, run:

```powershell
npx vercel@latest deploy --prod
```

After changing variables on Vercel, deploy the affected app again. [Vercel Environment Variables](https://vercel.com/docs/environment-variables)

## 6. Check production with the Stripe Sandbox

Use the Sandbox for the first production run of a new app. If the project already takes real payments, keep its Live settings and run the Sandbox checkout locally with a separate database.

1. Send a request with an ordinary account. Open the email as the platform admin, approve the request and check the result email.
2. As the shop owner, save the settings, check the preview and publish. Open `https://<storefront-domain>/s/<slug>`.
3. Check out with a test card. Check for a 2xx webhook in Stripe and a paid order in Admin. Resend the event from Stripe and check that stock changes only once.
4. In Platform admin, suspend the test shop. Check that its public address and new checkouts are blocked. Restore it and check that it returns to its earlier state. Webhooks still handle Stripe sessions that were already open.
5. When you are ready to take real payments for your own shop, create a webhook endpoint in Stripe Live with the same events, replace `STRIPE_API_KEY` and `STRIPE_WEBHOOK_SECRET` together, then redeploy Admin. If each owner must be paid directly, use Stripe Connect after building onboarding and separate payout accounts. [Stripe Connect](https://docs.stripe.com/connect)

## 7. If you already have a shop

Keep the current MongoDB and Clerk so that `storeId`, ownership, products and orders stay intact. Before deploying, keep `FRONTEND_STORE_URL` on Admin if the old route needs it. Keep `NEXT_PUBLIC_API_URL` on the old storefront, or use `STOREFRONT_LEGACY_API_URL=https://<admin-domain>/api/<storeId>` with `DEFAULT_BILLBOARD_ID` if you need the old banner. Set `LEGACY_CART_STORE_ID` only when you know which shop the old carts on that origin came from.

To move an old shop into a workspace and give it a slug, back up the database and keep the legacy address working. In the Admin repo, open PowerShell 7, create a manifest outside the repo and fill in the shop's data.

```powershell
$manifest = Join-Path $env:USERPROFILE 'ecommerce-pilot.json'
if (-not (Test-Path -LiteralPath $manifest)) { Copy-Item -LiteralPath 'docs/pilot-staging.example.json' -Destination $manifest }
notepad $manifest
```

Take `storeId` from the address of the shop's Settings page and `ownerId` from `Store.userId`. Fill in `workspaceName`, or replace it with `workspaceId`. Fill in the saved slug and banner if there are any, and use `null` when there is no banner. `legacyUrl` is the origin of the old storefront that serves the shop.

```powershell
$env:PILOT_DATABASE_URL = Read-Host 'MongoDB URI of the existing shop' -MaskInput
$target = Read-Host 'MongoDB host and database, such as cluster.example.net/ecommerce'
$shop = Read-Host 'storeId of the shop to move'
npm run pilot:shops -- backfill --manifest $manifest --target $target --shop $shop
```

Check that the dry run says `apply: false` and shows the right shop, workspace, slug, banner and record counts. Once you have checked the backup and the dry run, apply the backfill and check the route.

```powershell
$backup = Read-Host 'ID of the backup you checked'
npm run pilot:shops -- backfill --manifest $manifest --target $target --shop $shop --apply --backup-ref $backup
npm run pilot:shops -- verify --manifest $manifest --target $target --shop $shop
npm run pilot:shops -- rollout --manifest $manifest --target $target --shop $shop
```

After reviewing the rollout plan, switch the shop and check its pages, cart, checkout and data.

```powershell
npm run pilot:shops -- rollout --manifest $manifest --target $target --shop $shop --apply
npm run pilot:shops -- verify --manifest $manifest --target $target --shop $shop
```

To go back to the old route, run the rollback as a dry run before applying it. A rollback keeps the workspace, shop, orders and data.

```powershell
npm run pilot:shops -- rollback --manifest $manifest --target $target --shop $shop
npm run pilot:shops -- rollback --manifest $manifest --target $target --shop $shop --apply
npm run pilot:shops -- verify --manifest $manifest --target $target --shop $shop
```

When you are done, remove the URI from the PowerShell session.

```powershell
Remove-Item Env:PILOT_DATABASE_URL
```
