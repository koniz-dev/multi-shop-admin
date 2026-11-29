# Pilot shop trên staging

Phạm vi gồm một shop cũ có storefront đang chạy và một shop mới đi theo luồng duyệt. Rollout và rollback chuyển tuyến từng shop. Hai tuyến dùng cùng `storeId`, catalog, đơn hàng và webhook.

## Chuẩn bị

1. Chọn một MongoDB replica set staging riêng. Chụp snapshot hoặc sao lưu DB, ghi mã bản sao lưu và kiểm tra có thể phục hồi vào một DB staging riêng. Lưu lại URL webhook, mã deployment Admin/API và storefront cũ.
2. Kiểm tra tài khoản Clerk staging tương ứng với từng `Store.userId`. Nếu chọn workspace đã có, tài khoản này phải đang là `OWNER`. Không gán quyền dựa trên email hoặc tên hiển thị.
3. Xác minh từng URL legacy đang mở đúng shop. Giữ deployment legacy trỏ về `/api/<storeId>` của shop đó. Giữ cả URL thanh toán cũ và webhook đang phục vụ các phiên chưa đóng.
4. Xác nhận staging dùng Stripe test mode, webhook theo [mốc 4](../ROADMAP.md#4-checkout-và-thông-tin-tích-hợp), Clerk staging và cấu hình email thử nghiệm. Áp dụng schema/index MongoDB mới trên bản staging và tạo lại Prisma Client. Nếu Prisma báo có nguy cơ mất dữ liệu, dừng và kiểm tra báo cáo trước khi tiếp tục.
5. Triển khai Admin/API rồi storefront có hỗ trợ `pilotRoute`. Đặt `STOREFRONT_APP_URL` trên Admin và `STOREFRONT_API_URL` trên storefront. Kiểm tra cả hai ứng dụng trước khi ghi cấu hình pilot.

## Cấu hình hai ứng dụng

Tạo môi trường staging riêng cho từng repo. Trên Vercel có thể dùng Preview giới hạn theo nhánh staging và gắn các origin ổn định. Đặt biến trong đúng môi trường rồi deploy lại để deployment nhận giá trị mới. Giữ secret trong phần cấu hình môi trường hoặc secret manager. [Vercel Environment Variables](https://vercel.com/docs/environment-variables)

Dùng Node 22 cho cả hai app trong đợt nghiệm thu. Chạy `npm ci` từ lockfile đã commit, rồi chạy `npm run build` với cấu hình staging tương ứng. Khi đổi phiên bản Next.js, dùng thư mục build sạch để tránh lấy kiểu cũ từ cache `.next/dev`. Dừng nếu bước cài hoặc build lỗi. Chạy thành công trên máy phát triển chỉ xác nhận cài đặt và biên dịch. Nghiệm thu staging cần xác nhận riêng với cấu hình và dịch vụ staging.

### Admin/API

| Biến | Giá trị staging |
| --- | --- |
| `DATABASE_URL` | MongoDB replica set staging, có tên DB trong URI |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Cùng một instance Clerk staging. Tạo tài khoản chủ shop và Super Admin trên instance này |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/sign-in` và `/sign-up` nếu dùng các trang tích hợp của repo |
| `PLATFORM_ADMIN_USER_IDS` | Clerk user ID staging của người duyệt, phân tách bằng dấu phẩy |
| `ADMIN_APP_URL` | Origin HTTPS của Admin staging, dùng trong link email |
| `STOREFRONT_APP_URL` | Origin HTTPS của storefront staging dùng chung, không kèm `/s/<slug>` |
| `FRONTEND_STORE_URL` | URL cũ mặc định cho các shop chưa có cấu hình pilot. Shop pilot dùng `legacyUrl` trong manifest |
| `STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET` | API key test và signing secret của webhook staging |
| `RESEND_API_KEY`, `ACCESS_EMAIL_FROM`, `ACCESS_REQUEST_RECIPIENT` | Key gửi, địa chỉ gửi thuộc domain đã xác minh và hộp thư nhận yêu cầu thử |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | Nếu thử upload ảnh, dùng cloud staging và tên preset upload của cloud đó |

Đối chiếu các biến Clerk với [tài liệu Clerk](https://clerk.com/docs/guides/development/clerk-environment-variables). Trên Stripe test mode, đăng ký `https://<admin-staging>/api/webhook` cho bốn sự kiện `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` và `checkout.session.expired`. Kiểm tra việc gửi từ Stripe tới endpoint vượt qua lớp bảo vệ deployment và có phản hồi 2xx cho sự kiện hợp lệ. [Stripe Webhooks](https://docs.stripe.com/webhooks)

Sau khi có snapshot, chạy `npx prisma db push` trong repo Admin với `DATABASE_URL` trỏ tới đúng DB staging, rồi chạy `npx prisma generate`. Trước khi deploy storefront, thử đăng nhập bằng Clerk và kiểm tra Super Admin vào được `/platform` còn tài khoản thường bị từ chối.

### Storefront dùng chung và deployment legacy

| Deployment | Biến | Giá trị staging |
| --- | --- | --- |
| Dùng chung | `STOREFRONT_API_URL` | `https://<admin-staging>/api`, không kèm store ID |
| Phục vụ tuyến cũ | `STOREFRONT_LEGACY_API_URL` | `https://<admin-staging>/api/<storeId-pilot>` nếu chạy bản storefront mới. Deployment cũ có thể giữ `NEXT_PUBLIC_API_URL` với cùng URL |
| Phục vụ tuyến cũ | `DEFAULT_BILLBOARD_ID` | Banner legacy của đúng shop, nếu có |
| Phục vụ tuyến cũ | `LEGACY_CART_STORE_ID` | Chỉ cấu hình khi biết chính xác shop nguồn của giỏ cũ trên cùng origin |

Nếu staging dùng hai origin cho storefront dùng chung và storefront legacy, kiểm tra cả hai có thể gọi API staging. Origin legacy phải mở đúng catalog của shop pilot tại `/`. Storefront dùng chung có thể chỉ phục vụ `/s/<slug>` nếu không đặt cấu hình legacy. Khi kiểm tra banner, dùng ảnh thử hợp lệ mà storefront staging tải được.

## Manifest và dry run

Sao chép [manifest mẫu](pilot-staging.example.json) ra ngoài repo dưới tên `pilot-staging.json`. Thay giá trị mẫu bằng dữ liệu staging trước khi chạy. `legacyUrl` là origin của storefront cũ (HTTPS, hoặc HTTP localhost khi chạy cục bộ). Mỗi origin legacy chỉ được trỏ tới một shop trong manifest.

- Lấy `storeId` từ URL `/<storeId>/settings` của shop cũ trên Admin staging.
- Trong DB staging, tìm bản ghi `Store` theo `_id = storeId`, lấy `userId` làm `ownerId` và đối chiếu với user trên Clerk staging. Tìm `StorefrontConfig` theo `storeId` để lấy slug/banner đã lưu. Nếu cần dùng banner legacy, đối chiếu `DEFAULT_BILLBOARD_ID` với bản ghi `Billboard` thuộc shop. Khi dùng DB sao chép, nếu ID chỉ tồn tại trong Clerk production thì dừng và chuẩn bị dữ liệu thử có chủ tương ứng trên staging.

- `ownerId` phải khớp `Store.userId`. `workspaceName` tạo hoặc dùng lại workspace dành cho chủ legacy đó. Nếu cần gắn vào một workspace đã tồn tại, dùng `workspaceId` thay cho `workspaceName`. Shop đã có workspace giữ nguyên liên kết nếu chủ trong manifest vẫn có quyền trên workspace đó.
- `billboardId` là banner của chính shop. Dùng `null` khi không cấu hình banner. Nếu shop đã có slug hoặc banner, manifest phải ghi đúng các giá trị hiện có. Tuyến slug đã xuất bản được giữ nguyên khi nhận vào pilot.
- Đặt `PILOT_DATABASE_URL` từ secret staging trong môi trường lệnh. CLI chỉ đọc biến này. `--target` là chính xác phần `host[:port]/db` hoặc danh sách seed kèm `/db`, không chứa thông tin đăng nhập. Các lệnh phía dưới dùng PowerShell 7.

```powershell
$env:PILOT_DATABASE_URL = Read-Host 'MongoDB staging URI' -MaskInput
$pilotArgs = @('--manifest', 'C:/secure/pilot-staging.json', '--target', 'cluster.example.net/ecommerce_staging')
$pilotShop = '64b000000000000000000001'
npm run pilot:shops -- backfill @pilotArgs --shop $pilotShop
```

Lưu báo cáo preflight. Kiểm tra `storeId`, workspace đích, tuyến và số lượng sản phẩm, đơn hàng, danh mục, banner. So sánh trong khoảng không có thao tác ghi thử trên shop nếu cần đối chiếu số lượng chính xác. Trước khi áp dụng, ghi lại ID một vài sản phẩm, biến thể, đơn cũ và trạng thái đơn để đối chiếu sau pilot.

```powershell
npm run pilot:shops -- backfill @pilotArgs --shop $pilotShop --apply --backup-ref 'replace-with-staging-snapshot-id'
npm run pilot:shops -- verify @pilotArgs --shop $pilotShop
```

Backfill chỉ tạo workspace, membership và cấu hình storefront khi cần, rồi gắn `workspaceId` vào bản ghi shop. CLI giữ nguyên `storeId` và các bản ghi catalog, biến thể, đơn hàng, thanh toán. Các shop được xử lý lần lượt trong giao dịch riêng. Nếu một shop lỗi, xem log `applied` để biết shop đã ghi trước đó, sửa manifest hoặc dữ liệu staging và chạy lại dry run. Chạy lại với cùng manifest không tạo trùng workspace, slug hay shop.

## Bật pilot

```powershell
npm run pilot:shops -- rollout @pilotArgs --shop $pilotShop
npm run pilot:shops -- rollout @pilotArgs --shop $pilotShop --apply
npm run pilot:shops -- verify @pilotArgs --shop $pilotShop
```

1. Với shop cũ, đăng nhập bằng chủ shop trước và sau backfill. So khớp shop, dữ liệu mẫu và số lượng đã lưu. Một tài khoản khác không được quản trị shop đó. Kiểm tra catalog, banner, giỏ và checkout thử ở cả URL legacy và `/s/<slug>`.
2. Với shop mới, gửi yêu cầu, nhận email, duyệt và xuất bản. Thử cấp và thu hồi key đúng shop. Xác nhận checkout thử đi về đúng giỏ. Gửi lại webhook test để kiểm tra số lượng tồn kho chỉ đổi một lần.
3. Ghi lại `storeId`, slug, mã đơn, mã phiên Stripe test và thời điểm từng ca. Theo dõi lỗi gửi mail, lỗi duyệt/cấp key, lỗi lookup slug, checkout 4xx/5xx và lỗi webhook. Tạm dừng nếu thấy lệch quyền, lệch dữ liệu, thanh toán về sai shop hoặc lỗi webhook chưa xử lý.

## Rollback một shop

1. Tạo một phiên Stripe test trên URL slug và để phiên mở. Giữ Admin/API, webhook Stripe và deployment storefront hỗ trợ callback của bản pilot.
2. Đổi tuyến của đúng shop.

```powershell
npm run pilot:shops -- rollback @pilotArgs --shop $pilotShop
npm run pilot:shops -- rollback @pilotArgs --shop $pilotShop --apply
```

3. Kiểm tra trang chủ, danh mục, sản phẩm và giỏ theo slug chuyển về đúng legacy origin; POST checkout mới theo slug bị chặn. Checkout từ legacy vẫn dùng cùng shop và quay về giỏ legacy.
4. Hoàn tất phiên Stripe đang mở trước rollback. `/s/<slug>/cart` vẫn tiếp nhận URL trả về của Stripe và đọc trạng thái của đúng shop. Webhook vẫn xử lý và cập nhật đơn/tồn kho đúng một lần. Kiểm tra một shop khác để chắc rằng tuyến của nó không đổi. Ghi lại trạng thái sau rollback và kết quả của các đơn mẫu.
5. Khi ổn định, chạy lại `rollout` để bật slug. Giữ đường legacy và callback cho đến khi kết thúc pilot và đối chiếu xong phiên đang mở. Nếu hai URL khác origin, giỏ local storage của chúng vẫn riêng theo origin. Khách tiếp tục ở URL legacy sẽ thấy giỏ đã lưu trên origin legacy.

Rollback tuyến giữ workspace, slug, banner và dữ liệu. Khôi phục snapshot là quy trình riêng nếu có sự cố dữ liệu. Phục hồi thử vào DB tách biệt trước và đối chiếu đơn, tồn kho cùng sự kiện Stripe phát sinh sau snapshot.

## Bằng chứng nghiệm thu

| Bước | Kết quả cần xác nhận |
| --- | --- |
| Dry run | Đúng DB staging và đúng shop, log có `apply: false`, không có dòng `applied` |
| Backfill và chạy lại | `storeId` và dữ liệu mẫu giữ nguyên, cùng workspace và membership, tuyến `LEGACY` nếu slug chưa từng được xuất bản |
| Rollout | Tuyến `SLUG`, checkout mới quay về slug, checkout legacy vẫn phục vụ đúng shop |
| Rollback | Tuyến `LEGACY`, trình duyệt về đúng origin, checkout slug mới trả 409, phiên Stripe đã mở xác nhận được qua slug |
| Bật lại slug | Tuyến `SLUG` hoạt động lại, shop đối chứng và các đơn đã tạo không đổi |

Chỉ đánh dấu nghiệm thu trong ROADMAP sau khi có kết quả thực trên staging. Giữ báo cáo, mã phiên test và mã đơn trong chỗ lưu nội bộ, không đính kèm secret. Sau khi làm xong, xóa biến `PILOT_DATABASE_URL` khỏi phiên PowerShell bằng `Remove-Item Env:PILOT_DATABASE_URL`.
