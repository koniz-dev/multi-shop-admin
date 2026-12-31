# UAT-04: Xuất bản, tạm khóa và khôi phục cửa hàng

[Mục lục UAT](README.md)

Chủ shop chọn địa chỉ rồi mở cửa hàng cho khách. Quản trị viên có thể tạm khóa và khôi phục.

**Vai trò:** Chủ shop, Khách mua, Quản trị viên nền tảng  
**Kết quả:** 6/6 bước đạt, chạy ngày 31/12/26

## Luồng

```mermaid
stateDiagram-v2
  direction LR
  [*] --> DRAFT: Yêu cầu được duyệt
  DRAFT --> PUBLISHED: ① Chọn địa chỉ<br/>② Xuất bản
  PUBLISHED --> SUSPENDED: ④ Tạm khóa
  SUSPENDED --> PUBLISHED: ⑥ Khôi phục
  note right of PUBLISHED: ③ Khách xem và mua được
  note right of SUSPENDED: ⑤ Khách thấy trang không tìm thấy shop
```

Số trên sơ đồ là số bước trong bảng và số trên ảnh bằng chứng.

## Kết quả từng bước

| Bước | Thao tác | Mong đợi | Thực tế | Kết quả |
|:-:|---|---|---|:-:|
| 1 | Nhập địa chỉ `gom-thanh-ha` và chọn banner trang chủ | Biểu mẫu nhận địa chỉ, danh sách kiểm tra đã đủ mục | Địa chỉ hợp lệ, banner đã chọn | [Đạt](#bước-1) |
| 2 | Bấm Xuất bản cửa hàng | Trạng thái chuyển sang Đang mở, địa chỉ được cố định | Nhãn “Đang mở”. Trạng thái trong database là PUBLISHED | [Đạt](#bước-2) |
| 3 | Khách mở địa chỉ cửa hàng | Thấy banner và sản phẩm vừa tạo | Máy chủ trả mã 200, trang chủ có banner và sản phẩm “Bộ đôi cốc sứ trắng” | [Đạt](#bước-3) |
| 4 | Quản trị viên tạm khóa shop | Có bước xác nhận, sau đó trạng thái là Tạm khóa | Trạng thái là “Tạm khóa”, nút đổi thành Khôi phục shop | [Đạt](#bước-4) |
| 5 | Khách mở lại địa chỉ đó | Thấy trang không tìm thấy shop, máy chủ trả mã 404 | Trang “Không tìm thấy shop”, mã 404 | [Đạt](#bước-5) |
| 6 | Quản trị viên khôi phục shop | Shop trở lại Đang mở, khách vào được ngay | Trạng thái là “Đang mở”, khách mở lại được với mã 200 | [Đạt](#bước-6) |

## Quy tắc

- Địa chỉ cửa hàng là duy nhất trên toàn nền tảng và không đổi được sau khi lưu.
- Khi shop bị tạm khóa, API công khai và thanh toán mới cũng dừng.
- Khôi phục đưa shop về đúng trạng thái trước khi khóa.

## Bằng chứng

### Bước 1

Nhập địa chỉ `gom-thanh-ha` và chọn banner trang chủ.

![UAT-04 bước 1](images/04-cua-hang-online/01.webp)

### Bước 2

Bấm Xuất bản cửa hàng.

![UAT-04 bước 2](images/04-cua-hang-online/02.webp)

### Bước 3

Khách mở địa chỉ cửa hàng.

![UAT-04 bước 3](images/04-cua-hang-online/03.webp)

### Bước 4

Quản trị viên tạm khóa shop.

![UAT-04 bước 4](images/04-cua-hang-online/04.webp)

### Bước 5

Khách mở lại địa chỉ đó.

![UAT-04 bước 5](images/04-cua-hang-online/05.webp)

### Bước 6

Quản trị viên khôi phục shop.

![UAT-04 bước 6](images/04-cua-hang-online/06.webp)

---

[← UAT-03: Tạo hàng hóa cho shop mới](03-hang-hoa.md) · [→ UAT-05: Xem hàng, lọc và tìm kiếm](05-xem-hang.md)
