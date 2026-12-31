# UAT-05: Xem hàng, lọc và tìm kiếm

[Mục lục UAT](README.md)

Khách tìm được món cần mua bằng danh mục, bộ lọc hoặc ô tìm kiếm, kể cả khi gõ không dấu.

**Vai trò:** Khách mua  
**Kết quả:** 7/7 bước đạt, chạy ngày 31/12/26

## Luồng

```mermaid
flowchart TD
  S1["① Trang chủ"] --> S2["② Trang danh mục"]
  S1 --> S4["④ Tìm bằng chữ không dấu"]
  S2 --> S3["③ Lọc và sắp xếp"]
  S4 --> K{Có kết quả?}
  K -- Không --> S5["⑤ Gợi ý cách tìm khác"]
  K -- Có --> S6["⑥ Trang sản phẩm"]
  S3 --> S6
  S6 --> H{Phiên bản còn hàng?}
  H -- Có --> G([Thêm vào giỏ])
  H -- Hết --> S7["⑦ Đánh dấu hết hàng,<br/>khóa nút mua"]
```

Số trên sơ đồ là số bước trong bảng và số trên ảnh bằng chứng.

## Kết quả từng bước

| Bước | Thao tác | Mong đợi | Thực tế | Kết quả |
|:-:|---|---|---|:-:|
| 1 | Mở trang chủ của Nhà Mây | Thấy banner, danh mục và sản phẩm nổi bật | Banner, 4 danh mục và 6 sản phẩm nổi bật | [Đạt](#bước-1) |
| 2 | Mở danh mục “Gốm sứ” | Chỉ có sản phẩm thuộc danh mục này | 3 sản phẩm: Cốc gốm men xanh 300 ml, Tô gốm men nâu, Cốc sứ dáng cao màu than | [Đạt](#bước-2) |
| 3 | Ở trang tất cả sản phẩm, chọn “Chỉ hiện hàng còn”, màu Nâu và sắp xếp giá cao đến thấp | Danh sách đúng bộ lọc và đúng thứ tự giá | 5 sản phẩm màu Nâu còn hàng, món đầu tiên là “Ghế ăn gỗ sồi sẫm màu” giá 168,00 $ | [Đạt](#bước-3) |
| 4 | Tìm “gio may” | Ra các sản phẩm “Giỏ mây” | 2 sản phẩm: Giỏ mây đi chợ có quai, Giỏ mây cắm hoa | [Đạt](#bước-4) |
| 5 | Tìm một món shop không bán | Báo không tìm thấy và gợi ý cách tìm | Trang báo không tìm thấy, có nút xem tất cả sản phẩm | [Đạt](#bước-5) |
| 6 | Mở “Túi đeo chéo da bò sáp”, chọn cỡ 15 inch | Giá và số hàng còn đổi theo phiên bản | Giá đổi từ 129,00 $ thành 149,00 $, ghi “Chỉ còn 4 sản phẩm” | [Đạt](#bước-6) |
| 7 | Mở “Cặp công sở da thuộc thảo mộc”, cỡ 15 inch | Báo hết hàng và không cho thêm vào giỏ | Nút mua đổi thành “Hết hàng” và không bấm được | [Đạt](#bước-7) |

## Quy tắc

- Tìm kiếm, lọc, sắp xếp và chia trang đều chạy ở máy chủ. Mỗi trang có 24 sản phẩm.
- Bộ lọc nằm trong địa chỉ trang, nên khách gửi được đường dẫn cho người khác.
- Sản phẩm ở trạng thái Bản nháp hoặc Đã lưu trữ không xuất hiện trong bất kỳ kết quả nào.

## Bằng chứng

### Bước 1

Mở trang chủ của Nhà Mây.

![UAT-05 bước 1](images/05-xem-hang/01.webp)

### Bước 2

Mở danh mục “Gốm sứ”.

![UAT-05 bước 2](images/05-xem-hang/02.webp)

### Bước 3

Ở trang tất cả sản phẩm, chọn “Chỉ hiện hàng còn”, màu Nâu và sắp xếp giá cao đến thấp.

![UAT-05 bước 3](images/05-xem-hang/03.webp)

### Bước 4

Tìm “gio may”.

![UAT-05 bước 4](images/05-xem-hang/04.webp)

### Bước 5

Tìm một món shop không bán.

![UAT-05 bước 5](images/05-xem-hang/05.webp)

### Bước 6

Mở “Túi đeo chéo da bò sáp”, chọn cỡ 15 inch.

![UAT-05 bước 6](images/05-xem-hang/06.webp)

### Bước 7

Mở “Cặp công sở da thuộc thảo mộc”, cỡ 15 inch.

![UAT-05 bước 7](images/05-xem-hang/07.webp)

---

[← UAT-04: Xuất bản, tạm khóa và khôi phục cửa hàng](04-cua-hang-online.md) · [→ UAT-06: Giỏ hàng, phí vận chuyển và mã giảm giá](06-gio-hang.md)
