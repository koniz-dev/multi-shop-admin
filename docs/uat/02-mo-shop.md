# UAT-02: Đăng ký và duyệt mở shop

[Mục lục UAT](README.md)

Người bán gửi yêu cầu mở shop, quản trị viên duyệt hoặc từ chối, hai bên đều nhận email.

**Vai trò:** Người đăng ký, Quản trị viên nền tảng  
**Kết quả:** 8/8 bước đạt, chạy ngày 31/12/26

## Luồng

```mermaid
sequenceDiagram
  autonumber
  actor A as Người đăng ký
  participant W as Admin
  participant M as Email
  actor P as Quản trị viên
  A->>W: Điền tên shop và workspace, gửi yêu cầu
  W-->>A: Yêu cầu đang chờ duyệt
  W->>M: Báo có yêu cầu mới
  P->>W: Mở danh sách yêu cầu chờ duyệt
  P->>W: Duyệt, hệ thống tạo shop và workspace
  W->>M: Báo kết quả cho người đăng ký
  A->>W: Thấy yêu cầu đã duyệt, vào quản lý shop
  P->>W: Từ chối một yêu cầu khác kèm lý do
```

Số trên sơ đồ là số bước trong bảng và số trên ảnh bằng chứng.

## Kết quả từng bước

| Bước | Thao tác | Mong đợi | Thực tế | Kết quả |
|:-:|---|---|---|:-:|
| 1 | Trần Thư điền tên shop “Gốm Thanh Hà” và workspace | Biểu mẫu nhận thông tin, sẵn sàng gửi | Biểu mẫu đã điền tên shop và workspace | [Đạt](#bước-1) |
| 2 | Bấm Gửi yêu cầu | Yêu cầu ở trạng thái Chờ duyệt, không gửi thêm được yêu cầu khác | Trang báo “Gốm Thanh Hà” đang chờ duyệt, biểu mẫu gửi mới được ẩn | [Đạt](#bước-2) |
| 3 | Mở hộp thư của quản trị viên | Có email báo yêu cầu mới, ghi đúng tên shop | Email “Yêu cầu mới: Gốm Thanh Hà” | [Đạt](#bước-3) |
| 4 | Quản trị viên mở danh sách yêu cầu | Thấy yêu cầu Gốm Thanh Hà | Danh sách có 3 yêu cầu chờ duyệt, gồm Gốm Thanh Hà | [Đạt](#bước-4) |
| 5 | Mở chi tiết và bấm Duyệt yêu cầu | Lưu quyết định và tạo shop ở trạng thái chưa xuất bản | Hệ thống báo “Đã lưu quyết định”. Database có shop Gốm Thanh Hà, trạng thái DRAFT, chủ là Trần Thư | [Đạt](#bước-5) |
| 6 | Mở hộp thư của người đăng ký | Có email báo shop đã được duyệt | Email “Kết quả yêu cầu: Gốm Thanh Hà” ghi “đã được duyệt” | [Đạt](#bước-6) |
| 7 | Trần Thư mở lại trang đăng ký | Yêu cầu chuyển sang Đã duyệt, có đường dẫn Quản lý shop | Yêu cầu hiện “Đã duyệt” cùng đường dẫn Quản lý shop | [Đạt](#bước-7) |
| 8 | Quản trị viên từ chối yêu cầu “Nha May Shop” kèm lý do | Lưu quyết định và lý do | Yêu cầu chuyển sang Từ chối, lý do được lưu | [Đạt](#bước-8) |

## Quy tắc

- Mỗi người chỉ có một yêu cầu chờ duyệt và phải đợi ít nhất một phút giữa hai lần gửi.
- Duyệt yêu cầu, tạo workspace và tạo shop nằm trong một giao dịch database, nên không có shop tạo dở.
- Email gửi lỗi không làm mất quyết định. Quản trị viên có nút Gửi lại.

## Bằng chứng

### Bước 1

Trần Thư điền tên shop “Gốm Thanh Hà” và workspace.

![UAT-02 bước 1](images/02-mo-shop/01.webp)

### Bước 2

Bấm Gửi yêu cầu.

![UAT-02 bước 2](images/02-mo-shop/02.webp)

### Bước 3

Mở hộp thư của quản trị viên.

![UAT-02 bước 3](images/02-mo-shop/03.webp)

### Bước 4

Quản trị viên mở danh sách yêu cầu.

![UAT-02 bước 4](images/02-mo-shop/04.webp)

### Bước 5

Mở chi tiết và bấm Duyệt yêu cầu.

![UAT-02 bước 5](images/02-mo-shop/05.webp)

### Bước 6

Mở hộp thư của người đăng ký.

![UAT-02 bước 6](images/02-mo-shop/06.webp)

### Bước 7

Trần Thư mở lại trang đăng ký.

![UAT-02 bước 7](images/02-mo-shop/07.webp)

### Bước 8

Quản trị viên từ chối yêu cầu “Nha May Shop” kèm lý do.

![UAT-02 bước 8](images/02-mo-shop/08.webp)

---

[← UAT-01: Đăng nhập và phân quyền](01-dang-nhap.md) · [→ UAT-03: Tạo hàng hóa cho shop mới](03-hang-hoa.md)
