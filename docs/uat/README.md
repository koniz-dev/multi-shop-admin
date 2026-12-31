# Tài liệu tính năng và nghiệm thu (UAT)

Bộ tài liệu mô tả 13 tính năng của hệ thống bán hàng nhiều shop, từ trang quản trị tới cửa hàng của khách. Mỗi tính năng có sơ đồ luồng, bảng nghiệm thu và ảnh bằng chứng đánh số theo sơ đồ.

**Kết quả lần chạy ngày 31/12/26: 87/87 bước đạt.**

| Mã | Tính năng | Vai trò | Kết quả |
|---|---|---|:-:|
| UAT-01 | [Đăng nhập và phân quyền](01-dang-nhap.md) | Chủ shop, Quản trị viên nền tảng | 7/7 |
| UAT-02 | [Đăng ký và duyệt mở shop](02-mo-shop.md) | Người đăng ký, Quản trị viên nền tảng | 8/8 |
| UAT-03 | [Tạo hàng hóa cho shop mới](03-hang-hoa.md) | Chủ shop | 8/8 |
| UAT-04 | [Xuất bản, tạm khóa và khôi phục cửa hàng](04-cua-hang-online.md) | Chủ shop, Khách mua, Quản trị viên nền tảng | 6/6 |
| UAT-05 | [Xem hàng, lọc và tìm kiếm](05-xem-hang.md) | Khách mua | 7/7 |
| UAT-06 | [Giỏ hàng, phí vận chuyển và mã giảm giá](06-gio-hang.md) | Khách mua | 6/6 |
| UAT-07 | [Thanh toán qua Stripe](07-thanh-toan.md) | Khách mua, Chủ shop, Stripe | 8/8 |
| UAT-08 | [Giao hàng và theo dõi đơn](08-giao-hang.md) | Chủ shop, Khách mua | 6/6 |
| UAT-09 | [Hoàn tiền](09-hoan-tien.md) | Chủ shop, Khách mua, Stripe | 5/5 |
| UAT-10 | [Tổng quan và quản lý đơn hàng](10-tong-quan.md) | Chủ shop | 6/6 |
| UAT-11 | [Cài đặt phí vận chuyển và mã giảm giá](11-phi-va-ma-giam.md) | Chủ shop, Khách mua | 7/7 |
| UAT-12 | [Tích hợp API](12-api-tich-hop.md) | Quản trị viên nền tảng, Chủ shop, Hệ thống tích hợp | 7/7 |
| UAT-13 | [Ngôn ngữ, giao diện tối và điện thoại](13-ngon-ngu-giao-dien.md) | Chủ shop, Khách mua | 6/6 |
| | **Tổng** | | **87/87** |

## Kiến trúc

```mermaid
flowchart LR
  K([Khách mua]) --> S[Storefront<br/>Next.js]
  C([Chủ shop]) --> A[Admin và API<br/>Next.js]
  P([Quản trị viên<br/>nền tảng]) --> A
  X([Hệ thống tích hợp]) -- API key --> A
  S -- hàng hóa, báo giá,<br/>tạo thanh toán --> A
  A --> D[(MongoDB)]
  A -- tạo phiên, hoàn tiền --> T[Stripe]
  T -- webhook có chữ ký --> A
  K -- nhập thẻ --> T
  A -- đăng nhập --> L[Clerk]
  A -- tải ảnh --> I[Cloudinary]
  A -- email --> G[Gmail SMTP]
```

Storefront không kết nối trực tiếp với database. Giá, tồn kho, mã giảm giá và phí vận chuyển đều do API của Admin tính.

## Vòng đời đơn hàng

```mermaid
stateDiagram-v2
  state "Chờ thanh toán" as pending
  state "Đã đóng" as closed
  state "Cần kiểm kho" as review
  state "Chờ gửi hàng" as preparing
  state "Đang giao" as shipped
  state "Đã giao" as delivered
  state "Đã hoàn tiền" as refunded
  [*] --> pending: Bấm Thanh toán, giữ hàng
  pending --> closed: Phiên hết hạn, trả hàng về kho
  pending --> preparing: Webhook báo đã trả tiền
  pending --> review: Đã trả tiền nhưng thiếu hàng
  preparing --> shipped: Đánh dấu đã gửi
  review --> shipped: Kiểm kho xong, đánh dấu đã gửi
  shipped --> delivered: Đánh dấu đã giao
  preparing --> refunded: Hoàn tiền
  review --> refunded: Hoàn tiền
  shipped --> refunded: Hoàn tiền
  delivered --> refunded: Hoàn tiền
```

## Dữ liệu chính

```mermaid
erDiagram
  Workspace ||--o{ WorkspaceMember : "có thành viên"
  Workspace |o--o{ Store : "gom"
  Store ||--o| StorefrontConfig : "địa chỉ"
  Store ||--o{ Category : ""
  Billboard ||--o{ Category : "banner của"
  Category ||--o{ Product : "chứa"
  Product ||--o{ ProductVariant : "có phiên bản"
  Color ||--o{ ProductVariant : ""
  Size ||--o{ ProductVariant : ""
  ProductVariant ||--o{ Image : ""
  Store ||--o{ Discount : ""
  Store ||--o{ Order : ""
  Order ||--o{ OrderItem : ""
  ProductVariant ||--o{ OrderItem : "được mua"
  Order ||--o| CheckoutReservation : "giữ hàng"
  Order ||--o| OrderEmail : "xác nhận"
  Store ||--o{ ApiGrant : ""
  ApiGrant ||--o{ ApiCredential : "key đã băm"
  ApiGrant ||--o{ ApiKeyAudit : "nhật ký"
```

## Ai làm được gì

| Việc | Khách mua | Chủ shop | Quản trị viên nền tảng |
|---|:-:|:-:|:-:|
| Xem cửa hàng đang mở, mua hàng | ✓ | ✓ | ✓ |
| Theo dõi đơn bằng đường dẫn riêng | ✓ | ✓ | ✓ |
| Gửi yêu cầu mở shop | Cần đăng nhập | ✓ | ✓ |
| Quản lý hàng hóa, đơn, hoàn tiền | | Shop của mình | Shop của mình |
| Phí vận chuyển, mã giảm giá, xuất bản | | Shop của mình | Shop của mình |
| Phát hành, đổi, thu hồi API key | | Shop của mình | Mọi shop |
| Duyệt yêu cầu, tạm khóa shop, cấp quyền API | | | ✓ |

## Cách tạo bằng chứng

- Một script điều khiển Chrome, đi từng bước như người dùng. Mỗi bước kiểm tra kết quả trên trang, và ở những chỗ cần thiết là cả database hoặc Stripe, **rồi mới chụp ảnh**. Bước không qua kiểm tra sẽ không có ảnh và bị ghi là Chưa đạt.
- Vòng cam và số được vẽ thêm lúc chụp. Chúng không thuộc giao diện.
- Môi trường: bản build production chạy trên máy cá nhân, MongoDB tạm, Stripe Sandbox và Clerk Development. Stripe trong ảnh dùng thẻ thử, không có tiền thật.
- Email được bắt lại trên máy thay vì gửi qua Gmail. Ảnh email là nội dung thật của ứng dụng, phần tiêu đề ở trên do script vẽ.
- Phiên thanh toán hết hạn ở UAT-07 được yêu cầu qua API của Stripe để không phải chờ 35 phút.
- Shop, khách hàng và đơn hàng đều là dữ liệu mẫu. Ảnh sản phẩm dùng giấy phép CC0, xem [nguồn ảnh](PHOTOS.md).

Chạy lại toàn bộ (khoảng 5 phút), sau khi chuẩn bị theo [e2e/README.md](../../e2e/README.md):

```powershell
npm --prefix e2e run uat
```
