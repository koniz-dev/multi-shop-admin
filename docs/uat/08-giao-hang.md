# UAT-08: Giao hàng và theo dõi đơn

[Mục lục UAT](README.md)

Chủ shop cập nhật việc giao hàng. Khách xem tiến độ bằng đường dẫn riêng, không cần tài khoản.

**Vai trò:** Chủ shop, Khách mua  
**Kết quả:** 6/6 bước đạt, chạy ngày 31/12/26

## Luồng

```mermaid
sequenceDiagram
  actor K as Khách
  participant T as Trang theo dõi đơn
  participant A as Admin
  actor C as Chủ shop
  K->>T: ① Mở đường dẫn trong email: Đang chuẩn bị hàng
  C->>A: ② Nhập đơn vị vận chuyển và mã vận đơn, đánh dấu đã gửi
  K->>T: ③ Tải lại: Đang giao, có mã vận đơn
  C->>A: ④ Đánh dấu đã giao
  K->>T: ⑤ Tải lại: Đã giao
  K->>T: ⑥ Đường dẫn sai khóa: không xem được đơn
```

Số trên sơ đồ là số bước trong bảng và số trên ảnh bằng chứng.

## Kết quả từng bước

| Bước | Thao tác | Mong đợi | Thực tế | Kết quả |
|:-:|---|---|---|:-:|
| 1 | Khách mở đường dẫn theo dõi vừa nhận | Thấy đơn đang được chuẩn bị, đủ món, địa chỉ và số tiền | Bước “Đang chuẩn bị hàng”, tổng 68,00 $ | [Đạt](#bước-1) |
| 2 | Chủ shop nhập GHN, mã vận đơn rồi bấm Đánh dấu đã gửi hàng | Đơn chuyển sang Đang giao | Đơn ở bước Đang giao, lưu GHN và mã GHN584201937 | [Đạt](#bước-2) |
| 3 | Khách tải lại trang theo dõi | Thấy Đang giao và mã vận đơn | Trang của khách hiện Đang giao, GHN, mã GHN584201937 | [Đạt](#bước-3) |
| 4 | Chủ shop bấm Đánh dấu đã giao | Đơn chuyển sang Đã giao, có thể quay lại nếu bấm nhầm | Nhãn đơn là Đã giao, có nút Quay lại đang giao | [Đạt](#bước-4) |
| 5 | Khách tải lại trang theo dõi | Tiến độ hoàn tất | Cả ba bước đã hoàn tất | [Đạt](#bước-5) |
| 6 | Mở đường dẫn với khóa bị sửa | Báo không tìm thấy đơn, không lộ địa chỉ khách | “Không tìm thấy đơn hàng”, trang không có tên hay địa chỉ của khách | [Đạt](#bước-6) |

## Quy tắc

- Đường dẫn theo dõi chứa khóa ngẫu nhiên 24 byte. Không có khóa đúng thì không xem được đơn.
- Chỉ đơn đã thanh toán và chưa hoàn tiền mới cập nhật giao hàng được.
- Tên khách, mã vận đơn và mã đơn đều tìm được trong danh sách đơn hàng.

## Bằng chứng

### Bước 1

Khách mở đường dẫn theo dõi vừa nhận.

![UAT-08 bước 1](images/08-giao-hang/01.webp)

### Bước 2

Chủ shop nhập GHN, mã vận đơn rồi bấm Đánh dấu đã gửi hàng.

![UAT-08 bước 2](images/08-giao-hang/02.webp)

### Bước 3

Khách tải lại trang theo dõi.

![UAT-08 bước 3](images/08-giao-hang/03.webp)

### Bước 4

Chủ shop bấm Đánh dấu đã giao.

![UAT-08 bước 4](images/08-giao-hang/04.webp)

### Bước 5

Khách tải lại trang theo dõi.

![UAT-08 bước 5](images/08-giao-hang/05.webp)

### Bước 6

Mở đường dẫn với khóa bị sửa.

![UAT-08 bước 6](images/08-giao-hang/06.webp)

---

[← UAT-07: Thanh toán qua Stripe](07-thanh-toan.md) · [→ UAT-09: Hoàn tiền](09-hoan-tien.md)
