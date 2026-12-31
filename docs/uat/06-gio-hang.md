# UAT-06: Giỏ hàng, phí vận chuyển và mã giảm giá

[Mục lục UAT](README.md)

Khách thấy trước đúng số tiền sẽ trả, gồm giảm giá và phí vận chuyển, trước khi sang trang thanh toán.

**Vai trò:** Khách mua  
**Kết quả:** 6/6 bước đạt, chạy ngày 31/12/26

## Luồng

```mermaid
flowchart LR
  S1["① Thêm vào giỏ"] --> S2["② Giỏ hàng<br/>tính phí vận chuyển"]
  S2 --> S3["③ Đổi số lượng"]
  S3 --> M{Mã hợp lệ?}
  M -- Không --> S4["④ Báo lý do"]
  M -- Có --> S5["⑤ Trừ tiền hàng"]
  S5 --> S6["⑥ Xóa rồi hoàn tác"]
  S6 --> T([Thanh toán])
```

Số trên sơ đồ là số bước trong bảng và số trên ảnh bằng chứng.

## Kết quả từng bước

| Bước | Thao tác | Mong đợi | Thực tế | Kết quả |
|:-:|---|---|---|:-:|
| 1 | Thêm “Cốc gốm men xanh” vào giỏ | Báo đã thêm, có nút xem giỏ hàng | Thông báo “Đã thêm Cốc gốm men xanh 300 ml vào giỏ” | [Đạt](#bước-1) |
| 2 | Thêm “Gối tựa vải lanh” rồi mở giỏ | Cộng phí vận chuyển 5 $ và báo còn thiếu bao nhiêu để được miễn phí | Tiền hàng 52,00 $ + phí 5,00 $ = 57,00 $. Còn thiếu 98,00 $ để được miễn phí vận chuyển | [Đạt](#bước-2) |
| 3 | Tăng số cốc lên 2 | Tạm tính và tổng cộng cập nhật ngay | Tiền hàng 70,00 $, tổng cộng 75,00 $ | [Đạt](#bước-3) |
| 4 | Nhập mã đã hết hạn `HE2026` | Không giảm tiền, báo mã không dùng được | Báo “Mã không đúng hoặc đã hết hạn”, tổng vẫn 75,00 $ | [Đạt](#bước-4) |
| 5 | Nhập mã `chaoban10` bằng chữ thường | Giảm 10% tiền hàng, phí vận chuyển giữ nguyên | 70,00 − 7,00 + 5,00 = 68,00 $ | [Đạt](#bước-5) |
| 6 | Xóa gối khỏi giỏ rồi bấm Hoàn tác | Gối trở lại giỏ với đúng số tiền | Sau khi xóa còn 37,40 $. Hoàn tác xong gối trở lại, tổng là 68,00 $ | [Đạt](#bước-6) |

## Quy tắc

- Tổng cộng = tiền hàng − giảm giá + phí vận chuyển.
- Mã giảm giá không giảm phí vận chuyển. Mức miễn phí vận chuyển xét trên tiền hàng sau khi giảm.
- Giỏ hàng lưu trong trình duyệt, tách riêng theo từng shop. Giá và tồn kho luôn được hỏi lại từ máy chủ.

## Bằng chứng

### Bước 1

Thêm “Cốc gốm men xanh” vào giỏ.

![UAT-06 bước 1](images/06-gio-hang/01.webp)

### Bước 2

Thêm “Gối tựa vải lanh” rồi mở giỏ.

![UAT-06 bước 2](images/06-gio-hang/02.webp)

### Bước 3

Tăng số cốc lên 2.

![UAT-06 bước 3](images/06-gio-hang/03.webp)

### Bước 4

Nhập mã đã hết hạn `HE2026`.

![UAT-06 bước 4](images/06-gio-hang/04.webp)

### Bước 5

Nhập mã `chaoban10` bằng chữ thường.

![UAT-06 bước 5](images/06-gio-hang/05.webp)

### Bước 6

Xóa gối khỏi giỏ rồi bấm Hoàn tác.

![UAT-06 bước 6](images/06-gio-hang/06.webp)

---

[← UAT-05: Xem hàng, lọc và tìm kiếm](05-xem-hang.md) · [→ UAT-07: Thanh toán qua Stripe](07-thanh-toan.md)
