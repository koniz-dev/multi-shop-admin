# UAT-09: Hoàn tiền

[Mục lục UAT](README.md)

Chủ shop hoàn toàn bộ tiền cho khách ngay trong đơn hàng và chọn có trả hàng về kho hay không.

**Vai trò:** Chủ shop, Khách mua, Stripe  
**Kết quả:** 5/5 bước đạt, chạy ngày 31/12/26

## Luồng

```mermaid
flowchart TD
  S1["① Đơn đã thanh toán"] --> S2["② Xác nhận số tiền<br/>và việc trả hàng về kho"]
  S2 --> P[Ghi trạng thái đang hoàn,<br/>gửi yêu cầu tới Stripe]
  P --> R{Stripe trả lời}
  R -- Thành công --> S3["③ Đơn Đã hoàn tiền"]
  R -- Đang xử lý --> W[Chờ webhook<br/>hoặc bấm Kiểm tra lại]
  W --> R
  R -- Từ chối --> F[Báo lỗi, cho thử lại]
  S3 --> S4["④ Hàng trở lại kho một lần"]
  S3 --> S5["⑤ Khách thấy đơn đã hoàn tiền"]
```

Số trên sơ đồ là số bước trong bảng và số trên ảnh bằng chứng.

## Kết quả từng bước

| Bước | Thao tác | Mong đợi | Thực tế | Kết quả |
|:-:|---|---|---|:-:|
| 1 | Khách mua một ghế gỗ, sau đó xin trả. Chủ shop mở đơn | Đơn đã thanh toán có nút Hoàn tiền | Đơn 168,00 $ đã thanh toán, miễn phí vận chuyển. Tồn kho ghế 6 → 5 | [Đạt](#bước-1) |
| 2 | Bấm Hoàn tiền | Hỏi lại với đúng số tiền, đã chọn sẵn Trả hàng về kho | Hộp thoại “Hoàn 168,00 $ cho khách?”, ô Trả hàng về kho đã chọn | [Đạt](#bước-2) |
| 3 | Xác nhận | Đơn Đã hoàn tiền, Stripe có đúng một lần hoàn đủ tiền | Đơn Đã hoàn tiền. Stripe có một lần hoàn 168,00 $, trạng thái succeeded | [Đạt](#bước-3) |
| 4 | Mở sản phẩm trong Admin | Tồn kho bằng lúc trước khi bán | Tồn kho ghế 5 → 6, không đổi sau khi webhook tới | [Đạt](#bước-4) |
| 5 | Khách mở trang theo dõi đơn | Thấy đơn đã hoàn tiền và số tiền | Trang theo dõi ghi “Đã hoàn tiền” và số tiền 168,00 $ | [Đạt](#bước-5) |

## Quy tắc

- Chỉ hoàn toàn bộ đơn. Hoàn một phần trên Stripe không làm đổi trạng thái đơn.
- Mỗi lần thử có khóa chống trùng, nên mất mạng giữa chừng không làm khách được hoàn hai lần.
- Stripe vừa trả lời trực tiếp vừa gửi webhook. Hàng chỉ được cộng lại một lần.
- Đơn đã hoàn tiền không còn tính vào doanh thu và không cập nhật giao hàng được.

## Bằng chứng

### Bước 1

Khách mua một ghế gỗ, sau đó xin trả. Chủ shop mở đơn.

![UAT-09 bước 1](images/09-hoan-tien/01.webp)

### Bước 2

Bấm Hoàn tiền.

![UAT-09 bước 2](images/09-hoan-tien/02.webp)

### Bước 3

Xác nhận.

![UAT-09 bước 3](images/09-hoan-tien/03.webp)

### Bước 4

Mở sản phẩm trong Admin.

![UAT-09 bước 4](images/09-hoan-tien/04.webp)

### Bước 5

Khách mở trang theo dõi đơn.

![UAT-09 bước 5](images/09-hoan-tien/05.webp)

---

[← UAT-08: Giao hàng và theo dõi đơn](08-giao-hang.md) · [→ UAT-10: Tổng quan và quản lý đơn hàng](10-tong-quan.md)
