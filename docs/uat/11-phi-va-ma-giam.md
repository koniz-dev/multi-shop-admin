# UAT-11: Cài đặt phí vận chuyển và mã giảm giá

[Mục lục UAT](README.md)

Chủ shop tự đổi phí vận chuyển và tạo mã giảm giá. Giỏ hàng của khách áp dụng ngay.

**Vai trò:** Chủ shop, Khách mua  
**Kết quả:** 7/7 bước đạt, chạy ngày 31/12/26

## Luồng

```mermaid
flowchart LR
  S1["① Đặt phí và mức<br/>miễn phí vận chuyển"] --> S5
  S2["② Nhập mã giảm giá"] --> V{Hợp lệ?}
  V -- Không --> S3["③ Báo lỗi tại ô sai"]
  S3 --> S2
  V -- Có --> S4["④ Mã đang nhận"]
  S4 --> S5["⑤ Giỏ hàng của khách<br/>tính theo mức mới"]
  S4 --> S6["⑥ Tắt mã"]
  S6 --> S7["⑦ Khách không dùng<br/>được mã nữa"]
```

Số trên sơ đồ là số bước trong bảng và số trên ảnh bằng chứng.

## Kết quả từng bước

| Bước | Thao tác | Mong đợi | Thực tế | Kết quả |
|:-:|---|---|---|:-:|
| 1 | Đổi phí vận chuyển thành 4.50 $, miễn phí từ 120 $ | Lưu thành công | Đã lưu phí 4,50 $ và mức miễn phí 120 $ | [Đạt](#bước-1) |
| 2 | Điền mã `TANGIA20` giảm 20%, đơn từ 50 $, 100 lượt, có hạn dùng | Biểu mẫu nhận đủ thông tin | Biểu mẫu đủ mức giảm và ba giới hạn | [Đạt](#bước-2) |
| 3 | Thử mức giảm 150% | Không lưu, báo lỗi ngay tại ô | Báo “Nhập số nguyên từ 1 đến 100”. Database chưa có mã | [Đạt](#bước-3) |
| 4 | Sửa lại 20% và lưu | Mã ở trạng thái Đang nhận, đã dùng 0/100 | TANGIA20 Đang nhận, giảm 20%, đã dùng 0/100 | [Đạt](#bước-4) |
| 5 | Khách dùng mã cho đèn gỗ | Tính đúng mức giảm và phí vận chuyển mới | 64,00 $ − 12,80 $ + phí 4,50 $ = 55,70 $ | [Đạt](#bước-5) |
| 6 | Chủ shop tắt mã | Trạng thái Đã tắt | TANGIA20 chuyển sang Đã tắt | [Đạt](#bước-6) |
| 7 | Khách mở lại giỏ | Không còn được giảm, giỏ báo rõ lý do | Giỏ báo mã TANGIA20 không còn dùng được, tổng tính lại là 68,50 $ | [Đạt](#bước-7) |

## Quy tắc

- Mã không phân biệt hoa thường và là duy nhất trong từng shop.
- Số lượt được giữ khi khách mở trang thanh toán và trả lại nếu khách không trả tiền.
- Đơn đã tạo giữ nguyên phí và mức giảm tại thời điểm đó.

## Bằng chứng

### Bước 1

Đổi phí vận chuyển thành 4.50 $, miễn phí từ 120 $.

![UAT-11 bước 1](images/11-phi-va-ma-giam/01.webp)

### Bước 2

Điền mã `TANGIA20` giảm 20%, đơn từ 50 $, 100 lượt, có hạn dùng.

![UAT-11 bước 2](images/11-phi-va-ma-giam/02.webp)

### Bước 3

Thử mức giảm 150%.

![UAT-11 bước 3](images/11-phi-va-ma-giam/03.webp)

### Bước 4

Sửa lại 20% và lưu.

![UAT-11 bước 4](images/11-phi-va-ma-giam/04.webp)

### Bước 5

Khách dùng mã cho đèn gỗ.

![UAT-11 bước 5](images/11-phi-va-ma-giam/05.webp)

### Bước 6

Chủ shop tắt mã.

![UAT-11 bước 6](images/11-phi-va-ma-giam/06.webp)

### Bước 7

Khách mở lại giỏ.

![UAT-11 bước 7](images/11-phi-va-ma-giam/07.webp)

---

[← UAT-10: Tổng quan và quản lý đơn hàng](10-tong-quan.md) · [→ UAT-12: Tích hợp API](12-api-tich-hop.md)
