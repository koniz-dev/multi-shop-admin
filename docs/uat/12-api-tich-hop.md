# UAT-12: Tích hợp API

[Mục lục UAT](README.md)

Phần mềm bên ngoài, ví dụ quản lý kho, đọc được hàng hóa bằng key có giới hạn quyền và thời hạn.

**Vai trò:** Quản trị viên nền tảng, Chủ shop, Hệ thống tích hợp  
**Kết quả:** 7/7 bước đạt, chạy ngày 31/12/26

## Luồng

```mermaid
sequenceDiagram
  autonumber
  actor P as Quản trị viên
  actor C as Chủ shop
  participant A as Admin
  participant K as Phần mềm kho
  P->>A: Cấp quyền đọc hàng hóa trong 90 ngày
  C->>A: Phát hành key, key bí mật chỉ hiện một lần
  K->>A: Gọi API kèm key, nhận danh sách sản phẩm
  K->>A: Gọi API của shop khác, bị từ chối 403
  C->>A: Thu hồi quyền
  K->>A: Gọi lại bằng key cũ, bị từ chối 403
  P->>A: Xem nhật ký thao tác
```

Số trên sơ đồ là số bước trong bảng và số trên ảnh bằng chứng.

## Kết quả từng bước

| Bước | Thao tác | Mong đợi | Thực tế | Kết quả |
|:-:|---|---|---|:-:|
| 1 | Quản trị viên cấp quyền catalog:read cho “Phần mềm kho KiotSync” | Quyền được tạo, chưa có key | Quyền catalog:read, trạng thái Chưa phát hành key | [Đạt](#bước-1) |
| 2 | Chủ shop bấm Phát hành key | Key hiện đúng một lần, database chỉ lưu bản băm | Key hiện một lần. Database chỉ có bản băm, không có key | [Đạt](#bước-2) |
| 3 | Gọi API hàng hóa bằng key | Trả mã 200 và danh sách sản phẩm đang bán | Mã 200, 17 sản phẩm, bằng số sản phẩm đang bán trong database | [Đạt](#bước-3) |
| 4 | Dùng key đó cho một shop khác | Trả mã 403 | Mã 403, không có dữ liệu | [Đạt](#bước-4) |
| 5 | Chủ shop thu hồi quyền | Trạng thái Đã thu hồi | Tích hợp ở trạng thái Đã thu hồi | [Đạt](#bước-5) |
| 6 | Gọi lại API bằng key cũ | Trả mã 403 ngay | Mã 403 ngay sau khi thu hồi | [Đạt](#bước-6) |
| 7 | Quản trị viên xem nhật ký API key | Có đủ cấp quyền, phát hành và thu hồi | Nhật ký có Cấp quyền, Phát hành key và Thu hồi, kèm thời gian và người làm | [Đạt](#bước-7) |

## Quy tắc

- Database chỉ lưu bản băm SHA-256 của key. Mất key thì phải đổi key mới.
- Khi đổi key, key cũ còn dùng được tối đa 15 phút để hệ thống bên ngoài kịp cập nhật.
- Key trong ảnh được che khi chụp. “KiotSync” là tên giả định.

## Bằng chứng

### Bước 1

Quản trị viên cấp quyền catalog:read cho “Phần mềm kho KiotSync”.

![UAT-12 bước 1](images/12-api-tich-hop/01.webp)

### Bước 2

Chủ shop bấm Phát hành key.

![UAT-12 bước 2](images/12-api-tich-hop/02.webp)

### Bước 3

Gọi API hàng hóa bằng key.

![UAT-12 bước 3](images/12-api-tich-hop/03.webp)

### Bước 4

Dùng key đó cho một shop khác.

![UAT-12 bước 4](images/12-api-tich-hop/04.webp)

### Bước 5

Chủ shop thu hồi quyền.

![UAT-12 bước 5](images/12-api-tich-hop/05.webp)

### Bước 6

Gọi lại API bằng key cũ.

![UAT-12 bước 6](images/12-api-tich-hop/06.webp)

### Bước 7

Quản trị viên xem nhật ký API key.

![UAT-12 bước 7](images/12-api-tich-hop/07.webp)

---

[← UAT-11: Cài đặt phí vận chuyển và mã giảm giá](11-phi-va-ma-giam.md) · [→ UAT-13: Ngôn ngữ, giao diện tối và điện thoại](13-ngon-ngu-giao-dien.md)
