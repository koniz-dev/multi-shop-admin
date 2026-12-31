# Chạy và triển khai ecommerce đa shop

Bạn triển khai một `ecommerce-admin` và một `ecommerce-store`. Mỗi shop được duyệt và xuất bản sẽ có URL `/s/<slug>` trên storefront dùng chung. Chủ shop quản lý qua Admin. API key theo shop chỉ dùng khi tích hợp một backend riêng.

Hướng dẫn dùng PowerShell, Node.js 22 và hai repo nằm cạnh nhau. Chạy lần lượt từng dòng. Nếu repo đã có trên máy, mở PowerShell ở thư mục ecommerce-admin rồi bắt đầu từ bước 2. Các lệnh chuyển thư mục dùng vị trí hiện tại của hai repo trên máy này. Đổi đường dẫn nếu bạn lưu ở nơi khác.

## 1. Lấy mã nguồn

```powershell
node --version
git clone https://github.com/koniz-dev/ecommerce-admin.git
git clone https://github.com/koniz-dev/ecommerce-store.git
Set-Location .\ecommerce-admin
```

Cài Node.js 22 nếu dòng đầu chưa hiện `v22`. Nếu clone repo private, đăng nhập GitHub bằng tài khoản có quyền. [Node.js](https://nodejs.org/en/download)

## 2. Lấy lần lượt từng key

1. **MongoDB Atlas → `DATABASE_URL`.** Tạo cluster Atlas. Trong **Database Access**, tạo database user có quyền đọc và ghi trên DB của app. Trong **Network Access**, cho phép IP máy chạy lệnh. Trong cluster chọn **Connect → Drivers**, sao chép URI, điền mật khẩu đã URL-encode nếu có ký tự đặc biệt và thêm tên DB sau hostname, trước phần `?`. Ví dụ dạng `mongodb+srv://user:password@cluster.example.net/ecommerce?retryWrites=true&w=majority`. Nếu giữ shop cũ, dùng chính URI và tên DB cũ cùng [bước 7](#7-nếu-đang-có-shop-cũ). [MongoDB Atlas](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/) · [Prisma MongoDB](https://www.prisma.io/docs/orm/v6/overview/databases/mongodb)
2. **Clerk → `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` và `PLATFORM_ADMIN_USER_IDS`.** Trong Clerk Dashboard tạo hoặc chọn app, bật đăng ký bằng email có xác minh, rồi mở **API Keys**. Dùng cặp key cùng một instance. Chạy local dùng instance Development. Trong **Users**, tìm hoặc tạo tài khoản của bạn, lấy User ID dạng `user_…`. Khi đưa lên production, dùng production instance trên tên miền đã cấu hình, rồi lấy lại cả ba giá trị từ instance đó. Với shop cũ, giữ instance Clerk đang chứa các ID chủ shop. [Biến Clerk](https://clerk.com/docs/guides/development/clerk-environment-variables) · [Clerk production](https://clerk.com/docs/guides/development/deployment/production)
3. **Gmail SMTP → `GMAIL_ADDRESS` và `GMAIL_APP_PASSWORD`.** Trong tài khoản Google, bật **Xác minh 2 bước**, mở **Mật khẩu ứng dụng**, tạo một mật khẩu cho Ecommerce và sao chép mã 16 ký tự. Điền địa chỉ Gmail của bạn vào `GMAIL_ADDRESS` và mã vừa tạo vào `GMAIL_APP_PASSWORD`. App gửi từ địa chỉ Gmail đó và gửi thông báo yêu cầu mới về chính hộp thư này. Sau khi duyệt hoặc từ chối, app gửi kết quả đến email Clerk đã xác minh của người đăng ký. Gmail SMTP dùng TLS trên cổng 465. [Tạo App Password](https://support.google.com/accounts/answer/185833) · [Cấu hình Gmail SMTP](https://developers.google.com/workspace/gmail/imap/imap-smtp)
4. **Cloudinary → `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` và `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET`.** Lấy cloud name từ dashboard. Vào **Settings → Upload → Upload Presets**, tạo một preset **Unsigned** cho widget, giới hạn định dạng ảnh và bật **Disallow public ID**. Điền tên preset. Nếu đang dùng Cloudinary cũ, điền cloud name và preset hiện có. [Cloudinary Upload Presets](https://cloudinary.com/documentation/upload_presets)
5. **Stripe → `STRIPE_API_KEY` và `STRIPE_WEBHOOK_SECRET`.** Chọn Sandbox, vào **Developers → API keys**, sao chép secret key `sk_test_…`. Khi chạy local, lấy `whsec_…` bằng Stripe CLI ở bước 3. Khi deploy, lấy signing secret từ chính endpoint webhook trong Stripe Workbench như bước 5. Dùng Sandbox đến khi kiểm tra xong luồng thanh toán. Hai giá trị phải thuộc cùng môi trường Stripe. [Stripe API keys](https://docs.stripe.com/keys) · [Stripe Webhooks](https://docs.stripe.com/webhooks)

## 3. Điền biến và chạy Admin cục bộ

Nếu muốn thử Stripe cục bộ, cài Stripe CLI rồi chạy các lệnh sau trong một cửa sổ PowerShell riêng. Giữ cửa sổ listener mở và chép `whsec_…` mà nó in ra. [Cài Stripe CLI](https://docs.stripe.com/cli/install)

```powershell
stripe login
stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired,refund.created,refund.updated,refund.failed --forward-to http://localhost:3000/api/webhook
```

Trong cửa sổ ở repo Admin, mở file cấu hình.

```powershell
notepad .env
```

Dùng các dòng dưới đây làm mẫu. Nếu file đã có cấu hình, cập nhật từng biến tương ứng. Prisma đọc `.env` khi chạy lệnh từ gốc repo Admin. Bỏ trống signing secret nếu bạn chưa thử Stripe cục bộ.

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

Git và Vercel CLI đều bỏ qua các file `.env*` trong hai repo. Lưu key cục bộ ở đây và điền riêng biến Production trên Vercel. Nếu PowerShell đang có `DATABASE_URL` từ lần chạy trước, mở cửa sổ mới và kiểm tra đúng tên DB trước khi chạy Prisma. Nếu Admin từng dùng `.env.local`, kiểm tra các biến trùng vì Next.js ưu tiên file đó hơn `.env`.

```powershell
npm ci
npx prisma validate
npx prisma db push
npm run dev
```

Với DB có dữ liệu, tạo bản sao lưu trước `db push`. Nếu Prisma báo có thể mất dữ liệu, dừng để kiểm tra thay đổi. Mở [Admin](http://localhost:3000/sign-in) rồi kiểm tra [Super Admin](http://localhost:3000/platform).

## 4. Chạy storefront và mở shop đầu tiên

Trong cửa sổ PowerShell thứ hai, vào repo ecommerce-store rồi mở file cấu hình.

```powershell
Set-Location 'C:\Users\koniz\Documents\workspace\koniz-dev\ecommerce-store'
notepad .env.local
```

```dotenv
STOREFRONT_API_URL=http://localhost:3000/api
```

```powershell
npm ci
npm run dev -- --port 3001
```

1. Dùng một tài khoản Clerk khác để vào [đăng ký workspace/shop](http://localhost:3000/requests). Chọn **Mở shop**, nhập tên shop và tên workspace đầu tiên, rồi gửi yêu cầu.
2. Kiểm tra thư trong hộp thư nhận yêu cầu. Với tài khoản của bạn, mở [Super Admin](http://localhost:3000/platform), duyệt yêu cầu và kiểm tra email kết quả bên người đăng ký.
3. Với tài khoản chủ shop, thêm **Billboard**, **Category**, **Size**, **Color** và một **Product** đang active, có một variant active còn hàng. Nhập SKU riêng cho mỗi variant. Chọn **Featured** để sản phẩm xuất hiện trên trang chủ.
4. Trong **Settings → Storefront**, nhập slug, chọn banner, bấm **Save settings** và mở **Preview storefront**. Sau đó bấm **Publish storefront** và mở `http://localhost:3001/s/<slug>`. Với một shop khác, kiểm tra giỏ của hai shop độc lập.
5. Nếu có Stripe listener, checkout bằng thẻ test `4242 4242 4242 4242`, dùng ngày hết hạn tương lai và CVC test. Kiểm tra webhook trả 2xx và đơn hàng chuyển thành đã thanh toán. [Thẻ thử Stripe](https://docs.stripe.com/testing)

### Cấp key cho tích hợp riêng

Vào **Super Admin → Shop và API key**, chọn đúng shop, đặt hạn và cấp `catalog:read` hoặc `checkout:create` theo nhu cầu. Chủ shop vào **Settings → Integration API keys** để phát hành và lưu secret ngay khi hiển thị. Backend đối tác gửi `Authorization: Bearer <secret>` đến `GET /api/integrations/<storeId>/catalog` hoặc `POST /api/integrations/<storeId>/checkout` trên Admin. Khi xoay vòng, cập nhật backend bằng secret mới. Key cũ có tối đa 15 phút chuyển tiếp. Khi thu hồi, key thuộc quyền tích hợp đó mất hiệu lực ngay. Storefront dùng chung tiếp tục dùng `STOREFRONT_API_URL`.

## 5. Đưa hai app lên Vercel Production

Chọn một project production cho mỗi repo. Nếu đã có project và đang phục vụ shop cũ, link đúng project đó và ghi lại cấu hình hiện tại. Với app mới, `vercel link` cho phép tạo project từ thư mục local mà chưa cần deploy. Chuẩn bị hai domain ổn định trong **Settings → Domains** trước khi điền biến. Admin có thể dùng domain riêng đã cấu hình cho Clerk Production. [Vercel CLI](https://vercel.com/docs/projects/deploy-from-cli) · [Domain trên Vercel](https://vercel.com/docs/domains/working-with-domains/add-a-domain)

Chạy lệnh từ máy có bản mã nguồn bạn muốn deploy.

```powershell
Set-Location 'C:\Users\koniz\Documents\workspace\koniz-dev\ecommerce-admin'
npx vercel@latest login
npx vercel@latest link
Set-Location ..\ecommerce-store
npx vercel@latest link
```

Để **Root Directory** là gốc repo. Hai repo đã khai báo Next.js, Node.js 22, Install Command `npm ci` và Build Command `npm run build`. Trong **Settings → Environment Variables**, chọn **Production** rồi điền các nhóm dưới đây. [Cấu hình Vercel trong repo](https://vercel.com/docs/project-configuration) · [Phiên bản Node.js](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

- **Admin.** Dùng danh sách biến bước 3, với kết nối DB production, cặp key và user ID của Clerk production, `ADMIN_APP_URL=https://<domain-admin>` và `STOREFRONT_APP_URL=https://<domain-storefront>`. Cấu hình mạng MongoDB phải cho phép cả máy chạy Prisma và runtime Vercel truy cập DB. [IP allowlist Atlas](https://www.mongodb.com/docs/atlas/security/ip-access-list/)
- **Gmail trên Admin.** Điền `GMAIL_ADDRESS` và `GMAIL_APP_PASSWORD` ở môi trường **Production**. Đặt App Password ở kiểu **Sensitive**. Nếu thiếu cấu hình hoặc Gmail từ chối gửi, yêu cầu và quyết định vẫn được lưu. Sau khi sửa cấu hình và deploy lại Admin, có thể gửi lại từ chi tiết yêu cầu trong Super Admin. [Biến Production của Admin](https://vercel.com/koniz/ecommerce-admin/settings/environment-variables)
- **Stripe trên Admin.** Với app mới, tạo webhook trong Sandbox ở Stripe Workbench đến `https://<domain-admin>/api/webhook`, chọn bảy sự kiện trong lệnh `stripe listen` ở bước 3 và đặt signing secret của endpoint đó vào `STRIPE_WEBHOOK_SECRET`. Với app đang nhận tiền thật, dùng key và webhook Live hiện tại, kiểm tra endpoint đã chọn đủ bảy sự kiện. Endpoint cần truy cập HTTPS công khai để Stripe gửi webhook. [Stripe Webhooks](https://docs.stripe.com/webhooks)
- **Storefront.** Đặt `STOREFRONT_API_URL=https://<domain-admin>/api`. Xem bước 7 nếu đang giữ tuyến cũ.

Nếu database production khác database đã áp dụng schema ở bước 3, chạy các lệnh dưới đây từ repo Admin trong PowerShell 7. Dán đúng URI production khi được hỏi.

```powershell
Set-Location 'C:\Users\koniz\Documents\workspace\koniz-dev\ecommerce-admin'
$env:DATABASE_URL = Read-Host 'MongoDB production URI' -MaskInput
npx prisma db push
node scripts/backfill-search.mjs
node scripts/backfill-search.mjs --apply
Remove-Item Env:DATABASE_URL
```

Hai lệnh `backfill-search` điền phần chữ dùng để tìm kiếm cho sản phẩm và đơn hàng cũ. Lệnh đầu chỉ đếm, lệnh sau mới ghi. Chạy lại nhiều lần vẫn an toàn.

Deploy Admin trước. Đợi deployment **Ready** rồi mở `https://<domain-admin>/platform` và kiểm tra tài khoản Clerk production. Sau đó mới deploy storefront.

```powershell
Set-Location 'C:\Users\koniz\Documents\workspace\koniz-dev\ecommerce-admin'
npx vercel@latest deploy --prod
```

```powershell
Set-Location ..\ecommerce-store
npx vercel@latest deploy --prod
```

Khi thay biến trên Vercel, chạy lại lệnh deploy cho app đã thay cấu hình. [Vercel Environment Variables](https://vercel.com/docs/environment-variables)

## 6. Kiểm tra production bằng Stripe Sandbox

Dùng Sandbox cho lần chạy production đầu tiên của app mới. Nếu project đã phục vụ thanh toán thật, giữ cấu hình Stripe Live hiện tại và chạy ca checkout Sandbox cục bộ với DB riêng.

1. Gửi một yêu cầu bằng tài khoản thường, mở email bằng tài khoản Super Admin, duyệt và kiểm tra email kết quả.
2. Với tài khoản chủ shop, lưu cấu hình, xem trước và xuất bản. Mở URL `https://<domain-storefront>/s/<slug>`.
3. Checkout bằng thẻ test. Trong Stripe kiểm tra webhook 2xx. Trong Admin kiểm tra đơn đã thanh toán. Gửi lại sự kiện test trong Stripe và kiểm tra tồn kho chỉ đổi một lần.
4. Trong Super Admin, tạm khóa shop test. Kiểm tra URL công khai và checkout mới bị chặn. Khôi phục rồi kiểm tra shop trở lại trạng thái trước khi khóa. Webhook vẫn xử lý các phiên Stripe đã mở.
5. Khi sẵn sàng nhận tiền thật cho shop của chính bạn, tạo endpoint webhook trong Stripe Live với cùng danh sách sự kiện, thay đồng thời `STRIPE_API_KEY` và `STRIPE_WEBHOOK_SECRET` rồi deploy lại Admin. Nếu từng chủ shop cần tự nhận tiền, dùng Stripe Connect sau khi triển khai onboarding và tách tài khoản nhận tiền. [Stripe Connect](https://docs.stripe.com/connect)

## 7. Nếu đang có shop cũ

Giữ MongoDB và Clerk hiện tại để bảo toàn `storeId`, quyền chủ shop, sản phẩm và đơn hàng. Trước khi deploy, giữ `FRONTEND_STORE_URL` trên Admin nếu tuyến cũ cần nó. Giữ `NEXT_PUBLIC_API_URL` trên storefront cũ, hoặc dùng `STOREFRONT_LEGACY_API_URL=https://<domain-admin>/api/<storeId>` cùng `DEFAULT_BILLBOARD_ID` nếu cần banner cũ. Chỉ đặt `LEGACY_CART_STORE_ID` khi đã xác định đúng shop nguồn của giỏ cũ trên cùng origin.

Nếu cần gán shop cũ vào workspace và chuyển sang slug, sao lưu DB và giữ URL legacy hoạt động. Trong repo Admin, mở PowerShell 7, tạo manifest ngoài repo rồi điền dữ liệu shop.

```powershell
$manifest = Join-Path $env:USERPROFILE 'ecommerce-pilot.json'
if (-not (Test-Path -LiteralPath $manifest)) { Copy-Item -LiteralPath 'docs/pilot-staging.example.json' -Destination $manifest }
notepad $manifest
```

Dùng ID từ URL Settings của shop cho `storeId`, lấy đúng `Store.userId` cho `ownerId`, điền `workspaceName` hoặc thay trường đó bằng `workspaceId`. Điền slug và banner đã lưu nếu có, dùng `null` khi chưa có banner. `legacyUrl` là origin của storefront cũ đang phục vụ shop đó.

```powershell
$env:PILOT_DATABASE_URL = Read-Host 'MongoDB URI của shop cũ' -MaskInput
$target = Read-Host 'Host MongoDB và tên DB, ví dụ cluster.example.net/ecommerce'
$shop = Read-Host 'storeId của shop cần chuyển'
npm run pilot:shops -- backfill --manifest $manifest --target $target --shop $shop
```

Đối chiếu dry run báo `apply: false`, đúng shop, đúng workspace, đúng slug/banner và đúng số lượng bản ghi. Khi đã kiểm tra bản sao lưu và kết quả dry run, chạy backfill rồi kiểm tra tuyến.

```powershell
$backup = Read-Host 'Mã bản sao lưu đã kiểm tra'
npm run pilot:shops -- backfill --manifest $manifest --target $target --shop $shop --apply --backup-ref $backup
npm run pilot:shops -- verify --manifest $manifest --target $target --shop $shop
npm run pilot:shops -- rollout --manifest $manifest --target $target --shop $shop
```

Sau khi xác nhận kế hoạch rollout, chuyển đúng shop và kiểm tra trang, giỏ, checkout và dữ liệu.

```powershell
npm run pilot:shops -- rollout --manifest $manifest --target $target --shop $shop --apply
npm run pilot:shops -- verify --manifest $manifest --target $target --shop $shop
```

Nếu cần quay về tuyến cũ, chạy dry run rollback rồi mới áp dụng. Rollback tuyến giữ workspace, shop, đơn hàng và dữ liệu.

```powershell
npm run pilot:shops -- rollback --manifest $manifest --target $target --shop $shop
npm run pilot:shops -- rollback --manifest $manifest --target $target --shop $shop --apply
npm run pilot:shops -- verify --manifest $manifest --target $target --shop $shop
```

Khi đã xong, xóa URI khỏi phiên PowerShell hiện tại.

```powershell
Remove-Item Env:PILOT_DATABASE_URL
```
