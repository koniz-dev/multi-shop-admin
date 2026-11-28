# Pilot shop trên staging

Phạm vi gồm một shop cũ có storefront đang chạy và một shop mới đi theo luồng duyệt. Rollout và rollback chuyển tuyến từng shop. Hai tuyến dùng cùng `storeId`, catalog, đơn hàng và webhook.

## Chuẩn bị

1. Chọn một MongoDB replica set staging riêng. Chụp snapshot hoặc sao lưu DB, ghi mã bản sao lưu và kiểm tra có thể phục hồi vào một DB staging riêng. Lưu lại URL webhook, mã deployment Admin/API và storefront cũ.
2. Kiểm tra tài khoản Clerk staging tương ứng với từng `Store.userId`. Nếu chọn workspace đã có, tài khoản này phải đang là `OWNER`. Không gán quyền dựa trên email hoặc tên hiển thị.
3. Xác minh từng URL legacy đang mở đúng shop. Giữ deployment legacy trỏ về `/api/<storeId>` của shop đó. Giữ cả URL thanh toán cũ và webhook đang phục vụ các phiên chưa đóng.
4. Xác nhận staging dùng Stripe test mode, webhook theo [mốc 4](../ROADMAP.md#4-checkout-và-thông-tin-tích-hợp), Clerk staging và cấu hình email thử nghiệm. Áp dụng schema/index MongoDB mới trên bản staging và tạo lại Prisma Client. Nếu Prisma báo có nguy cơ mất dữ liệu, dừng và kiểm tra báo cáo trước khi tiếp tục.
5. Triển khai Admin/API rồi storefront có hỗ trợ `pilotRoute`. Đặt `STOREFRONT_APP_URL` trên Admin và `STOREFRONT_API_URL` trên storefront. Kiểm tra cả hai ứng dụng trước khi ghi cấu hình pilot.

## Manifest và dry run

Tạo file JSON UTF-8 ngoài repo từ ví dụ sau. Thay toàn bộ giá trị mẫu bằng dữ liệu staging. `legacyUrl` là origin của storefront cũ (HTTPS, hoặc HTTP localhost khi chạy cục bộ). Mỗi origin legacy chỉ được trỏ tới một shop trong manifest.

```json
[
  {
    "storeId": "64b000000000000000000001",
    "ownerId": "user_ReplaceWithStagingClerkId",
    "workspaceName": "Pilot legacy workspace",
    "slug": "pilot-legacy",
    "billboardId": null,
    "legacyUrl": "https://legacy-shop.staging.example.com"
  }
]
```

- `ownerId` phải khớp `Store.userId`. `workspaceName` tạo hoặc dùng lại workspace dành cho chủ legacy đó. Nếu cần gắn vào một workspace đã tồn tại, dùng `workspaceId` thay cho `workspaceName`. Shop đã có workspace giữ nguyên liên kết nếu chủ trong manifest vẫn có quyền trên workspace đó.
- `billboardId` là banner của chính shop. Dùng `null` khi không cấu hình banner. Nếu shop đã có slug hoặc banner, manifest phải ghi đúng các giá trị hiện có. Tuyến slug đã xuất bản được giữ nguyên khi nhận vào pilot.
- Đặt `PILOT_DATABASE_URL` từ secret staging trong môi trường lệnh. CLI chỉ đọc biến này. `--target` là chính xác phần `host[:port]/db` hoặc danh sách seed kèm `/db`, không chứa thông tin đăng nhập. Các lệnh phía dưới dùng cú pháp PowerShell.

```powershell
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
