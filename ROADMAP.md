# Roadmap nền tảng ecommerce đa shop

Dự án cá nhân có thể chạy cục bộ rồi triển khai trực tiếp theo [SETUP.md](SETUP.md). Các mục staging ghi nhận kết quả nghiệm thu trên môi trường staging riêng.

Trạng thái: Đề xuất triển khai. Roadmap này theo dõi công việc của cả Admin/API và [ecommerce-store](https://github.com/koniz-dev/ecommerce-store).

## Mục tiêu

Vận hành một Admin/API dùng chung và một storefront dùng chung. Khách đăng ký workspace hoặc shop, người vận hành nhận email và duyệt trong Super Admin. Sau khi được duyệt, chủ shop tự cấu hình, xuất bản cửa hàng và quản lý thông tin tích hợp trong phạm vi được cấp. Thêm shop mới không cần đổi biến môi trường hoặc build lại hai ứng dụng.

Mốc MVP: chuyển thành công một shop hiện tại và mở một shop mới trên cùng storefront. Nếu shop mới có backend riêng, người vận hành có thể cấp và thu hồi key giới hạn theo shop từ Super Admin.

## Kiến trúc mục tiêu

| Thành phần | Trách nhiệm |
| --- | --- |
| Super Admin ở `/platform` | Duyệt hoặc từ chối yêu cầu, quản lý trạng thái workspace/shop, cấp hoặc thu hồi key, tra lịch sử thao tác |
| Admin của khách | Đăng nhập bằng Clerk, quản lý dữ liệu các shop được cấp quyền, xem trước hoặc xuất bản storefront |
| Storefront dùng chung | Tra shop theo slug lúc chạy, hiển thị catalog đã xuất bản, tách cache và giỏ hàng theo shop, thực hiện checkout |
| API tích hợp | Phục vụ backend của khách bằng key có phạm vi rõ ràng. Scope MVP dự kiến gồm `catalog:read` và `checkout:create` |

- Một workspace đại diện cho một khách hàng và có thể sở hữu nhiều shop. Yêu cầu “Mở workspace” xin quyền quản trị workspace. Yêu cầu “Mở shop” tạo shop trong workspace hiện có hoặc tạo cả hai nếu đây là shop đầu tiên.
- Dùng `workspaceId` cho quyền sở hữu và thành viên, giữ `storeId` để giới hạn truy vấn catalog, biến thể và đơn hàng. Kiểm tra quyền ở phía server cho từng trang, API và thao tác trên dữ liệu liên quan.
- Các vai trò MVP là `PLATFORM_ADMIN` và `WORKSPACE_OWNER`. Nhân viên được phân công theo shop triển khai sau pilot.
- Đăng ký dùng tài khoản Clerk có email xác minh. Phê duyệt gán quyền theo Clerk user ID, và email thông báo dẫn đến màn hình yêu cầu có kiểm tra quyền. Trạng thái yêu cầu `PENDING`, `APPROVED`, `REJECTED` độc lập với trạng thái shop `DRAFT`, `PUBLISHED`, `SUSPENDED`.
- Storefront dùng đường dẫn `/s/<slug>` trong MVP. Slug là định danh công khai. Bí mật tích hợp nằm ở backend. Quản trị catalog và đơn hàng dùng phiên Clerk cùng quyền workspace/shop.

## Hiện trạng cần thay đổi

- Admin đang kiểm tra quyền theo `Store.userId`. Route tạo store cho phép người dùng đã đăng nhập tạo shop, còn Settings cung cấp URL `/api/<storeId>` để đưa vào storefront. Xem [Prisma schema](prisma/schema.prisma), [API tạo store](app/api/stores/route.ts) và [Settings](app/%28dashboard%29/%5BstoreId%5D/%28routes%29/settings/components/settings-form.tsx).
- Storefront đọc catalog và gọi checkout từ `NEXT_PUBLIC_API_URL`. Checkout phía Admin dùng một `FRONTEND_STORE_URL` cho URL quay về. Cần chuyển cả cách chọn shop lẫn checkout mới bỏ được cấu hình riêng cho mỗi shop. Xem [lấy sản phẩm](https://github.com/koniz-dev/ecommerce-store/blob/HEAD/actions/get-products.ts) và [Checkout API](app/api/%5BstoreId%5D/checkout/route.ts).

## Các mốc triển khai

### 1. Workspace và phân quyền

- [x] Thêm `Workspace`, `WorkspaceMember` và `Store.workspaceId` theo lộ trình tương thích với dữ liệu hiện tại. Giữ Clerk và MongoDB/Prisma.
- [x] Thêm kiểm tra quyền dùng chung cho Admin, route xử lý dữ liệu và Super Admin. Khởi tạo Super Admin theo Clerk user ID đã xác minh ở phía server.
- [x] Rà soát các truy vấn chi tiết và quan hệ lồng nhau. Kiểm tra đối tượng chính lẫn danh mục, biến thể, đơn hàng liên quan đều thuộc đúng shop.
- [ ] Nghiệm thu luồng Clerk và dữ liệu thực tế trên staging trước khi triển khai.

Nghiệm thu: Hai workspace thử nghiệm hoạt động độc lập. Tài khoản của A bị từ chối khi truy cập dữ liệu hoặc tạo liên kết với dữ liệu của B, kể cả khi biết ID.

Triển khai staging:

1. Trỏ `DATABASE_URL` vào MongoDB staging, rồi chạy `npx prisma db push` để tạo các index workspace và `npx prisma generate` cho client. Dừng và kiểm tra nếu Prisma báo nguy cơ mất dữ liệu.
2. Đặt `PLATFORM_ADMIN_USER_IDS` trong biến môi trường phía server theo danh sách Clerk user ID của các tài khoản quản trị đã xác minh, phân tách bằng dấu phẩy. Chỉ các tài khoản này truy cập được `/platform`.
3. Kiểm tra bằng hai tài khoản Clerk. Chủ shop cũ vẫn thấy và quản lý shop có `workspaceId` trống. Shop mới tự vào workspace của người tạo. Sau khi một shop được gán workspace, quyền lấy từ membership.
4. Thử đọc và sửa tài nguyên của shop B qua đường dẫn shop A, liên kết sản phẩm A với danh mục B, và checkout A với biến thể B. Các thao tác vượt phạm vi phải bị chặn. Kiểm tra lại catalog và checkout bình thường của shop cũ.

Việc backfill shop cũ sang workspace theo đợt thuộc mốc 5. Quyền chủ sở hữu legacy chỉ áp dụng khi `workspaceId` còn trống.

### 2. Đăng ký, email và Super Admin

- [x] Thêm `AccessRequest`, nhật ký quyết định và dữ liệu theo dõi việc gửi mail. Làm form đăng ký, trang chờ và danh sách yêu cầu tại `/platform`.
- [x] Lưu yêu cầu trước khi gửi mail. Thông báo cho người vận hành, cho phép gửi lại khi lỗi, giới hạn yêu cầu gửi dồn. Sau quyết định duyệt hoặc từ chối, gửi kết quả cho người đăng ký.
- [x] Duyệt và cấp quyền theo một giao dịch MongoDB. Ghi ai duyệt, thời điểm và lý do. Thay luồng tạo shop trực tiếp bằng yêu cầu phê duyệt.
- [x] Cho chủ shop cấu hình banner và xuất bản trong phạm vi quyền.
- [x] Cho người vận hành tạm khóa và khôi phục shop trong Super Admin. Chủ shop xem trước banner và sản phẩm nổi bật đã lưu trong Admin.
- [ ] Nghiệm thu đăng ký, hai quyết định xử lý và gửi email thật trên staging.

Nghiệm thu: Người đăng ký nhận đúng quyền sau khi duyệt. Một yêu cầu chỉ tạo một bộ dữ liệu. Lỗi mail có thể xử lý lại từ danh sách mà không gửi lại đơn.

Triển khai staging: dùng MongoDB replica set, áp dụng index mới bằng `npx prisma db push` và tạo lại Prisma Client. Chạy thử với hai tài khoản Clerk có email chính đã xác minh. Shop mới ở trạng thái `DRAFT`; shop hiện tại chưa có trạng thái giữ quyền truy cập storefront như trước.

| Biến môi trường phía server | Ý nghĩa |
| --- | --- |
| `PLATFORM_ADMIN_USER_IDS` | Clerk user ID của người duyệt, phân tách bằng dấu phẩy |
| `ADMIN_APP_URL` | URL gốc của Admin, dùng cho link trong mail |
| `RESEND_API_KEY` | Khóa gửi mail của [Resend](https://resend.com/docs/api-reference/emails/send-email) |
| `ACCESS_EMAIL_FROM` | Địa chỉ gửi thuộc domain đã xác minh |
| `ACCESS_REQUEST_RECIPIENT` | Địa chỉ người vận hành nhận yêu cầu mới |

Kiểm tra một yêu cầu workspace và một yêu cầu shop, gồm trường hợp shop đầu tiên, workspace có sẵn và từ chối. Thử bấm duyệt hai lần đồng thời. Tạm dùng cấu hình mail lỗi trên staging để xác nhận yêu cầu vẫn được lưu và nút gửi lại hoạt động sau khi sửa cấu hình.

### 3. Storefront chọn shop lúc chạy

- [x] Tra slug ở server với một địa chỉ Admin/API dùng chung. Lấy trạng thái, banner và catalog của đúng shop. Chỉ phục vụ shop đã xuất bản qua đường dẫn slug.
- [x] Chuyển client dữ liệu sang phía server. Giới hạn cache, điều hướng, trang sản phẩm và giỏ hàng theo shop. Sao chép giỏ cũ nếu xác định được shop nguồn.
- [x] Đưa checkout trình duyệt qua endpoint cùng domain storefront. Định danh lại shop ở server trước khi chuyển tiếp.
- [ ] Nghiệm thu hai shop hiện tại, một shop mới và thanh toán thử trên staging.

Nghiệm thu: Hai shop hiển thị catalog, banner và giỏ hàng riêng trên cùng deployment. Xuất bản shop thứ ba qua Admin mà không đổi cấu hình build.

Triển khai staging:

1. Áp dụng index `StorefrontConfig` trên MongoDB staging, tạo lại Prisma Client và triển khai Admin/API trước. Đặt `STOREFRONT_APP_URL` bằng origin HTTPS của storefront dùng chung. Giữ `FRONTEND_STORE_URL` cho checkout từ URL cũ.
2. Triển khai storefront với `STOREFRONT_API_URL` trỏ đến `https://<admin>/api`. Có thể giữ nguyên `NEXT_PUBLIC_API_URL` và `DEFAULT_BILLBOARD_ID` cho các tuyến cũ hoặc đặt `STOREFRONT_LEGACY_API_URL` phía server. Xem [cấu hình storefront](https://github.com/koniz-dev/ecommerce-store#runtime-storefront-configuration).
3. Trong **Store settings → Storefront**, đặt slug, chọn banner của shop và xuất bản. Slug cố định sau khi lưu để bảo toàn đường dẫn. Shop chưa có slug vẫn dùng URL/API hiện tại. URL `/s/<slug>` chỉ hoạt động sau khi xuất bản.
4. Trên cùng trình duyệt, kiểm tra thêm hàng vào A rồi chuyển sang B, tải lại trang và quay về A. Giỏ dùng ID shop và chỉ chia sẻ giữa URL cũ và URL slug khi hai URL cùng origin và cùng shop. Thử tải một giỏ cũ có shop nguồn đã biết. Kiểm tra checkout theo slug quay lại `/s/<slug>/cart` và checkout cũ quay lại `/cart`.

### 4. Checkout và thông tin tích hợp

- [x] Tạo phiên Stripe bằng giá và tồn kho của đúng shop, giữ hàng có thời hạn và dùng URL quay về từ cấu hình. Xác minh chữ ký webhook, đối chiếu đơn và xử lý sự kiện lặp mà không thay đổi đơn hoặc tồn kho lần hai.
- [x] Thêm `ApiGrant` cho shop, scope, thời hạn và trạng thái thu hồi, cùng `ApiCredential` cho mã nhận diện và hash của secret. Tách API tích hợp khỏi API quản trị.
- [x] Cho Super Admin cấp quyền tích hợp theo shop. Super Admin và chủ shop có thể phát hành secret trong phiên đăng nhập. Secret chỉ hiện trong kết quả phát hành hoặc xoay vòng.
- [x] Cho phép xoay vòng với thời gian chuyển tiếp tối đa 15 phút và thu hồi toàn bộ key của một quyền ngay lập tức. Ghi audit cho cấp, phát hành, xoay vòng và thu hồi.
- [ ] Nghiệm thu Stripe test mode, retry, webhook lặp/hết hạn và vòng đời API key trên staging.

Nghiệm thu: Checkout shop A quay về đúng storefront A. Webhook gửi lại không ghi nhận thanh toán hai lần. Key của shop A chỉ gọi được endpoint đã cấp cho A và ngừng hoạt động ngay khi bị thu hồi.

Triển khai Admin/API trước storefront và áp dụng các index Prisma mới trên MongoDB replica set staging. Giữ `STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET`, `STOREFRONT_APP_URL` và `FRONTEND_STORE_URL` đúng cho môi trường. Đăng ký bốn sự kiện trên `/api/webhook`: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` và `checkout.session.expired`. Flow trả về có session ID kiểm tra trạng thái đơn qua server. Stock được giữ trong phiên 35 phút, trả lại khi phiên hết hạn hoặc thanh toán thất bại. Bấm quay về từ Stripe vẫn cho phép mở lại phiên. Các phiên thanh toán đã mở trước đợt triển khai tiếp tục dùng webhook tương thích. Đơn cũ đã thanh toán nhưng thiếu hàng hiển thị `Inventory review`.

Trong **Super Admin → Shop và API key**, cấp một quyền có scope và ngày hết hạn. Chủ shop mở **Settings → Integration API keys** để nhận hoặc xoay vòng secret. Tra lịch sử theo shop trong Super Admin. Chia sẻ link trang Settings khi cần thông báo, và giữ secret trong cấu hình backend. Luồng này không gửi secret qua email.

| Endpoint tích hợp | Scope |
| --- | --- |
| `GET /api/integrations/<storeId>/catalog?after=<cursor>` | `catalog:read` |
| `POST /api/integrations/<storeId>/checkout` | `checkout:create` |

Dùng `Authorization: Bearer <secret>`. Checkout nhận `items` gồm `variantId` và `quantity`, có thể gửi `storefrontSlug` để quay về storefront dùng chung. Client tích hợp tạo `Idempotency-Key` bằng UUID v4 ngẫu nhiên và dùng lại key cho lần thử lại của cùng một giỏ.

### 5. Chuyển shop hiện tại và chạy pilot

- [x] Chuẩn bị CLI backfill có dry run, manifest cho từng shop và lệnh kiểm tra. Chuẩn bị công tắc tuyến slug theo shop và đường quay về cho phiên Stripe đang mở. Xem [runbook pilot staging](docs/staging-shop-pilot.md).
- [ ] Sao lưu và chạy thử backfill trên staging. Khôi phục chủ workspace từ `Store.userId`, gán workspace, slug và banner theo từng shop. Backfill chạy lại an toàn, giữ nguyên `storeId`, sản phẩm và đơn hàng.
- [ ] Deploy Admin/API tương thích trước. Deploy storefront theo slug sau và chuyển từng shop qua cấu hình rollout. Duy trì tuyến cũ trong thời gian chuyển đổi với phạm vi rõ ràng, không tạo đường vòng qua các kiểm tra quyền mới.
- [ ] Kiểm tra một shop cũ và một shop mới xuyên suốt. Theo dõi lỗi gửi mail, cấp quyền, storefront, checkout và webhook. Đối chiếu đơn hàng đã tạo trước và sau khi chuyển.
- [ ] Thử rollback riêng một shop pilot về tuyến cũ mà vẫn giữ dữ liệu và tiếp nhận webhook cho các phiên checkout đã mở. Khi pilot ổn định, gỡ cấu hình URL tĩnh và tuyến cũ theo đợt.

Nghiệm thu: Người vận hành nhận email, duyệt và cấp key được. Khách xuất bản shop trên storefront đang chạy. Shop cũ vẫn giữ lịch sử và hoàn thành checkout sau khi chuyển.

## Tổ chức repo

**Quyết định cho MVP: giữ hai repo.** `ecommerce-admin` giữ Admin/API, schema và roadmap. `ecommerce-store` giữ storefront. Mỗi ứng dụng có pipeline và deployment riêng. Để phối hợp, thay đổi giao diện API theo trình tự backend hỗ trợ tương thích trước, storefront chuyển sang giao diện mới sau, rồi mới gỡ tuyến cũ. Gắn PR hai repo với cùng mốc roadmap và chạy kiểm tra tích hợp trên staging.

Đánh giá **monorepo** sau mốc 3. Việc gộp đáng làm khi thay đổi hợp đồng API thường xuyên cần sửa cả hai repo, cần chia sẻ schema hoặc kiểu dữ liệu để phát hiện sai khác lúc build, hoặc kiểm tra tích hợp hai app đang tạo ma sát rõ ràng. Kiến trúc đa shop và việc xuất bản shop mới không phụ thuộc vào quyết định gộp.

Nếu chọn gộp, hai app hiện dùng npm và cùng phiên bản Next.js/React khai báo, nên có thể bắt đầu bằng npm workspaces. Giữ nguyên hai deployment, hai bộ biến môi trường và cấu hình build theo app. Package dùng chung chỉ chứa hợp đồng API và kiểu dữ liệu client.

```text
apps/admin
apps/storefront
packages/api-contract
```

Tách việc gộp thành một đợt riêng. Giữ lịch sử Git của hai repo, kiểm tra build và preview cho cả hai ứng dụng, rồi chuyển pipeline sau khi hành vi tương đương. Tránh gộp cùng đợt chuyển dữ liệu tenant.

## Quyết định còn mở

- [ ] **Tài khoản nhận tiền.** Pilot có thể dùng luồng Stripe hiện tại cho shop do nền tảng vận hành. Nếu từng chủ shop tự nhận tiền, chọn cấu hình [Stripe Connect](https://docs.stripe.com/connect/charges) và hoàn tất onboarding tài khoản nhận tiền trước khi bật thanh toán thật cho họ.
- [ ] **Email vận hành.** Chốt địa chỉ nhận yêu cầu, domain gửi, nhà cung cấp và cách theo dõi mail lỗi trước khi nghiệm thu mốc 2.
- [ ] **Mở rộng sau pilot.** Đánh giá domain riêng, quyền nhân viên chi tiết và API ghi dữ liệu cho bên thứ ba theo nhu cầu thực tế.
