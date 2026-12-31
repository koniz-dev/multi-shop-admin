# UAT-13: Ngôn ngữ, giao diện tối và điện thoại

[Mục lục UAT](README.md)

Người dùng đổi được tiếng Việt, tiếng Anh, giao diện sáng, tối và dùng tốt trên điện thoại.

**Vai trò:** Chủ shop, Khách mua  
**Kết quả:** 6/6 bước đạt, chạy ngày 31/12/26

## Luồng

```mermaid
flowchart LR
  A([Admin]) --> S1["① Tiếng Anh"] --> S2["② Giao diện tối"]
  A --> S3["③ Menu trên điện thoại"]
  B([Cửa hàng]) --> S4["④ Tiếng Anh"]
  B --> S5["⑤ Trang chủ trên điện thoại"] --> S6["⑥ Trang sản phẩm<br/>trên điện thoại"]
```

Số trên sơ đồ là số bước trong bảng và số trên ảnh bằng chứng.

## Kết quả từng bước

| Bước | Thao tác | Mong đợi | Thực tế | Kết quả |
|:-:|---|---|---|:-:|
| 1 | Trong Admin, đổi ngôn ngữ sang English | Toàn bộ nhãn, ngày và số tiền theo tiếng Anh | Tiêu đề là “Overview”, thuộc tính ngôn ngữ của trang là en | [Đạt](#bước-1) |
| 2 | Đổi sang giao diện tối | Trang chuyển sang nền tối, chữ và biểu đồ vẫn rõ | Trang ở chế độ tối | [Đạt](#bước-2) |
| 3 | Mở menu Admin trên điện thoại | Menu mở đủ mục, trang không tràn ngang | Menu mở đủ mục, trang rộng đúng bằng màn hình | [Đạt](#bước-3) |
| 4 | Trong cửa hàng, bấm EN | Giao diện chuyển sang tiếng Anh, tên sản phẩm giữ như chủ shop nhập | Các nhãn chuyển sang tiếng Anh, ví dụ “Featured products” | [Đạt](#bước-4) |
| 5 | Mở cửa hàng trên điện thoại | Banner và lưới sản phẩm vừa màn hình | Trang rộng đúng bằng màn hình 390 px | [Đạt](#bước-5) |
| 6 | Mở một sản phẩm trên điện thoại | Ảnh, giá và lựa chọn vừa màn hình | Ảnh và giá vừa màn hình, không phải kéo ngang | [Đạt](#bước-6) |

## Quy tắc

- Lựa chọn ngôn ngữ lưu trong cookie, nên máy chủ trả về đúng ngôn ngữ ngay từ lần tải đầu.
- Mọi trang đều được kiểm tra tự động về bố cục, lỗi trình duyệt và khả năng tiếp cận trong `e2e/tests/pages.spec.mjs`.

## Bằng chứng

### Bước 1

Trong Admin, đổi ngôn ngữ sang English.

![UAT-13 bước 1](images/13-ngon-ngu-giao-dien/01.webp)

### Bước 2

Đổi sang giao diện tối.

![UAT-13 bước 2](images/13-ngon-ngu-giao-dien/02.webp)

### Bước 3

Mở menu Admin trên điện thoại.

<img src="images/13-ngon-ngu-giao-dien/03.webp" width="320" alt="UAT-13 bước 3">

### Bước 4

Trong cửa hàng, bấm EN.

![UAT-13 bước 4](images/13-ngon-ngu-giao-dien/04.webp)

### Bước 5

Mở cửa hàng trên điện thoại.

<img src="images/13-ngon-ngu-giao-dien/05.webp" width="320" alt="UAT-13 bước 5">

### Bước 6

Mở một sản phẩm trên điện thoại.

<img src="images/13-ngon-ngu-giao-dien/06.webp" width="320" alt="UAT-13 bước 6">

---

[← UAT-12: Tích hợp API](12-api-tich-hop.md)
