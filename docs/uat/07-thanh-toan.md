# UAT-07: Thanh toán qua Stripe

[Mục lục UAT](README.md)

Khách trả tiền an toàn trên trang của Stripe. Hàng được giữ trong lúc khách trả tiền và trở lại kho nếu khách bỏ dở.

**Vai trò:** Khách mua, Chủ shop, Stripe  
**Kết quả:** 8/8 bước đạt, chạy ngày 31/12/26

## Luồng

```mermaid
sequenceDiagram
  actor K as Khách
  participant S as Storefront
  participant A as Admin API
  participant D as Database
  participant P as Stripe
  K->>S: ① Bấm Thanh toán
  S->>A: Gửi giỏ hàng, mã giảm giá và khóa chống gửi trùng
  A->>D: Giữ hàng và lượt dùng mã trong một giao dịch
  A->>P: Tạo phiên thanh toán
  P-->>K: ② Trang thanh toán của Stripe
  Note over A,D: ③ Đơn Chờ thanh toán, tồn kho đã trừ
  K->>P: ④ Thẻ bị từ chối, nhập thẻ khác
  P-->>K: ⑤ Quay về cửa hàng, báo thành công
  P->>A: Webhook có chữ ký
  A->>D: ⑥ Đơn Đã thanh toán, lưu khách và địa chỉ
  A-->>K: ⑦ Email xác nhận
  opt Khách bỏ dở
    P->>A: Webhook báo phiên hết hạn
    A->>D: ⑧ Trả hàng và lượt dùng mã
  end
```

Số trên sơ đồ là số bước trong bảng và số trên ảnh bằng chứng.

## Kết quả từng bước

| Bước | Thao tác | Mong đợi | Thực tế | Kết quả |
|:-:|---|---|---|:-:|
| 1 | Mở giỏ gồm 2 cốc và 1 gối, đã áp mã CHAOBAN10 | Tổng cộng 68,00 $, nút Thanh toán sẵn sàng | Tổng cộng 68,00 $ | [Đạt](#bước-1) |
| 2 | Bấm Thanh toán | Mở trang Stripe với đúng tên món, giảm giá, phí vận chuyển và tổng tiền | Trang Stripe tiếng Việt, có 2 cốc, 1 gối, mã CHAOBAN10 và tổng 68,00 US$ | [Đạt](#bước-2) |
| 3 | Trong lúc đó, chủ shop xem đơn | Đơn Chờ thanh toán, hàng đang được giữ | Đơn Chờ thanh toán. Tồn kho cốc 46 → 44, gối 19 → 18 | [Đạt](#bước-3) |
| 4 | Trả bằng thẻ thử luôn bị từ chối | Stripe báo thẻ bị từ chối, đơn chưa được thanh toán | Stripe báo thẻ bị từ chối. Đơn trong database vẫn chưa thanh toán | [Đạt](#bước-4) |
| 5 | Đổi sang thẻ thử hợp lệ | Quay về cửa hàng, báo thanh toán thành công, giỏ được làm trống | Trang giỏ báo “Thanh toán thành công”, liệt kê hai món đã mua và giỏ đã trống | [Đạt](#bước-5) |
| 6 | Chủ shop mở lại đơn | Đơn Chờ gửi hàng, có đủ khách, địa chỉ và các khoản tiền | Đơn Chờ gửi hàng của Nguyễn Thu Hà, tổng 68,00 $, giảm 7,00 $, phí 5,00 $ | [Đạt](#bước-6) |
| 7 | Mở hộp thư của khách | Có email xác nhận với đúng món và tổng tiền | Email “Nhà Mây đã nhận đơn #750760”, tổng cộng 68,00 $ | [Đạt](#bước-7) |
| 8 | Một khách khác mở trang Stripe rồi bỏ dở tới khi hết hạn | Đơn Đã đóng, tồn kho trở lại như trước | Tồn kho giỏ mây 12 → 11 khi khách mở trang trả tiền, về lại 12 khi phiên hết hạn | [Đạt](#bước-8) |

## Quy tắc

- Ứng dụng không nhận và không lưu số thẻ. Khách nhập thẻ trên trang của Stripe.
- Bấm Thanh toán hai lần với cùng một giỏ sẽ mở lại đúng phiên cũ, không tạo đơn thứ hai.
- Đơn chỉ chuyển sang đã thanh toán khi nhận webhook có chữ ký hợp lệ từ Stripe và số tiền khớp.
- Tiền tính bằng cent ở máy chủ. Giá trình duyệt gửi lên không được dùng.
- Ba người cùng dùng lượt cuối của một mã thì chỉ một người được. Ca này nằm trong `e2e/tests/checkout-rules.spec.mjs`.

## Bằng chứng

### Bước 1

Mở giỏ gồm 2 cốc và 1 gối, đã áp mã CHAOBAN10.

![UAT-07 bước 1](images/07-thanh-toan/01.webp)

### Bước 2

Bấm Thanh toán.

![UAT-07 bước 2](images/07-thanh-toan/02.webp)

### Bước 3

Trong lúc đó, chủ shop xem đơn.

![UAT-07 bước 3](images/07-thanh-toan/03.webp)

### Bước 4

Trả bằng thẻ thử luôn bị từ chối.

![UAT-07 bước 4](images/07-thanh-toan/04.webp)

### Bước 5

Đổi sang thẻ thử hợp lệ.

![UAT-07 bước 5](images/07-thanh-toan/05.webp)

### Bước 6

Chủ shop mở lại đơn.

![UAT-07 bước 6](images/07-thanh-toan/06.webp)

### Bước 7

Mở hộp thư của khách.

![UAT-07 bước 7](images/07-thanh-toan/07.webp)

### Bước 8

Một khách khác mở trang Stripe rồi bỏ dở tới khi hết hạn.

![UAT-07 bước 8](images/07-thanh-toan/08.webp)

---

[← UAT-06: Giỏ hàng, phí vận chuyển và mã giảm giá](06-gio-hang.md) · [→ UAT-08: Giao hàng và theo dõi đơn](08-giao-hang.md)
