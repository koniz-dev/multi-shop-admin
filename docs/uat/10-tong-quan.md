# UAT-10: Tổng quan và quản lý đơn hàng

[Mục lục UAT](README.md)

Chủ shop mở trang là biết việc cần làm hôm nay, doanh thu ra sao và tìm được đơn bất kỳ.

**Vai trò:** Chủ shop  
**Kết quả:** 6/6 bước đạt, chạy ngày 31/12/26

## Luồng

```mermaid
flowchart TD
  S1["① Tổng quan:<br/>việc cần làm và số liệu"] --> S2["② Doanh thu 12 tháng"]
  S1 --> S3["③ Đơn chờ gửi hàng"]
  S1 --> S5["⑤ Đơn cần kiểm kho"]
  S3 --> S4["④ Tìm đơn theo tên khách<br/>không dấu"]
  S5 --> Q{Còn hàng thật?}
  Q -- Có --> S6["⑥ Gửi hàng,<br/>cảnh báo được gỡ"]
  Q -- Không --> R([Hoàn tiền: UAT-09])
```

Số trên sơ đồ là số bước trong bảng và số trên ảnh bằng chứng.

## Kết quả từng bước

| Bước | Thao tác | Mong đợi | Thực tế | Kết quả |
|:-:|---|---|---|:-:|
| 1 | Mở trang tổng quan | Doanh thu và số đơn khớp với database | Đơn đã thanh toán: 206, bằng số đếm trực tiếp trong database | [Đạt](#bước-1) |
| 2 | Xem biểu đồ doanh thu theo tháng | Có đủ 12 tháng gần nhất | Biểu đồ và bảng kèm theo có đủ 12 tháng | [Đạt](#bước-2) |
| 3 | Bấm mục đơn đang chờ gửi hàng | Danh sách chỉ có đơn Chờ gửi hàng | 3 đơn, tất cả đều Chờ gửi hàng | [Đạt](#bước-3) |
| 4 | Tìm khách bằng chữ không dấu | Ra đúng đơn của khách đó | Gõ “do duc anh” ra 15 đơn, đều của Đỗ Đức Anh | [Đạt](#bước-4) |
| 5 | Mở đơn Cần kiểm kho | Có cảnh báo khách đã trả tiền nhưng hàng không đủ | Đơn hiện cảnh báo và hướng dẫn kiểm tra hàng thực tế | [Đạt](#bước-5) |
| 6 | Kiểm kho xong, bấm Đánh dấu đã gửi hàng | Đơn chuyển sang Đang giao, không còn cảnh báo | Đơn Đang giao, cảnh báo đã biến mất | [Đạt](#bước-6) |

## Quy tắc

- Doanh thu chỉ tính đơn đã thanh toán và trừ đơn đã hoàn tiền.
- Tháng được tính theo giờ Việt Nam.
- Danh sách tìm, lọc, sắp xếp và chia trang ở máy chủ.

## Bằng chứng

### Bước 1

Mở trang tổng quan.

![UAT-10 bước 1](images/10-tong-quan/01.webp)

### Bước 2

Xem biểu đồ doanh thu theo tháng.

![UAT-10 bước 2](images/10-tong-quan/02.webp)

### Bước 3

Bấm mục đơn đang chờ gửi hàng.

![UAT-10 bước 3](images/10-tong-quan/03.webp)

### Bước 4

Tìm khách bằng chữ không dấu.

![UAT-10 bước 4](images/10-tong-quan/04.webp)

### Bước 5

Mở đơn Cần kiểm kho.

![UAT-10 bước 5](images/10-tong-quan/05.webp)

### Bước 6

Kiểm kho xong, bấm Đánh dấu đã gửi hàng.

![UAT-10 bước 6](images/10-tong-quan/06.webp)

---

[← UAT-09: Hoàn tiền](09-hoan-tien.md) · [→ UAT-11: Cài đặt phí vận chuyển và mã giảm giá](11-phi-va-ma-giam.md)
