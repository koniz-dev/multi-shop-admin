# UAT-01: Đăng nhập và phân quyền

[Mục lục UAT](README.md)

Chỉ người có quyền mới vào được trang quản trị. Mỗi chủ shop chỉ thấy shop của mình.

**Vai trò:** Chủ shop, Quản trị viên nền tảng  
**Kết quả:** 7/7 bước đạt, chạy ngày 31/12/26

## Luồng

```mermaid
flowchart TD
  A([Mở một trang quản trị]) --> B{Đã đăng nhập?}
  B -- Chưa --> S1["① Chuyển tới trang đăng nhập"]
  S1 --> S2["② Nhập email"]
  S2 --> S3["③ Nhập mã gửi qua email"]
  S3 --> C
  B -- Rồi --> C{Có quyền với trang này?}
  C -- "Chủ của shop" --> S4["④ Vào tổng quan shop"]
  C -- "Shop của người khác" --> S5["⑤ Báo không tìm thấy"]
  C -- "Trang nền tảng,<br/>không phải quản trị viên" --> S6["⑥ Báo không tìm thấy"]
  C -- "Quản trị viên nền tảng" --> S7["⑦ Vào trang quản trị nền tảng"]
```

Số trên sơ đồ là số bước trong bảng và số trên ảnh bằng chứng.

## Kết quả từng bước

| Bước | Thao tác | Mong đợi | Thực tế | Kết quả |
|:-:|---|---|---|:-:|
| 1 | Mở đường dẫn của shop khi chưa đăng nhập | Chuyển tới trang đăng nhập, không lộ dữ liệu shop | Địa chỉ chuyển sang `/sign-in`, trang không có tên hay số liệu của shop | [Đạt](#bước-1) |
| 2 | Nhập email của chủ shop rồi tiếp tục | Yêu cầu mã xác minh gửi qua email | Hiện ô nhập mã 6 số cho đúng email đã nhập | [Đạt](#bước-2) |
| 3 | Nhập mã 6 số | Đăng nhập thành công | Đăng nhập xong, ảnh đại diện của Phạm Linh hiện ở góc phải | [Đạt](#bước-3) |
| 4 | Mở lại đường dẫn của shop | Thấy trang tổng quan của shop Nhà Mây | Trang tổng quan hiện “Tình hình bán hàng của Nhà Mây” | [Đạt](#bước-4) |
| 5 | Một tài khoản khác mở đúng đường dẫn đó | Báo không tìm thấy, không cho biết shop có tồn tại | Tài khoản Trần Thư chỉ thấy “Không tìm thấy trang” | [Đạt](#bước-5) |
| 6 | Chủ shop mở trang quản trị nền tảng | Báo không tìm thấy | Chủ shop không vào được `/platform` | [Đạt](#bước-6) |
| 7 | Quản trị viên nền tảng mở cùng trang đó | Thấy danh sách yêu cầu đăng ký | Quản trị viên thấy trang “Yêu cầu đăng ký” | [Đạt](#bước-7) |

## Quy tắc

- Quyền được kiểm tra ở máy chủ trong từng trang và từng API, không chỉ ẩn nút trên giao diện.
- API ghi dữ liệu trả về 403 khi người gọi không sở hữu shop. Ca này nằm trong `e2e/tests/checkout-rules.spec.mjs`.
- Danh sách quản trị viên nền tảng nằm trong biến môi trường `PLATFORM_ADMIN_USER_IDS`.

## Bằng chứng

### Bước 1

Mở đường dẫn của shop khi chưa đăng nhập.

![UAT-01 bước 1](images/01-dang-nhap/01.webp)

### Bước 2

Nhập email của chủ shop rồi tiếp tục.

![UAT-01 bước 2](images/01-dang-nhap/02.webp)

### Bước 3

Nhập mã 6 số.

![UAT-01 bước 3](images/01-dang-nhap/03.webp)

### Bước 4

Mở lại đường dẫn của shop.

![UAT-01 bước 4](images/01-dang-nhap/04.webp)

### Bước 5

Một tài khoản khác mở đúng đường dẫn đó.

![UAT-01 bước 5](images/01-dang-nhap/05.webp)

### Bước 6

Chủ shop mở trang quản trị nền tảng.

![UAT-01 bước 6](images/01-dang-nhap/06.webp)

### Bước 7

Quản trị viên nền tảng mở cùng trang đó.

![UAT-01 bước 7](images/01-dang-nhap/07.webp)

---

[→ UAT-02: Đăng ký và duyệt mở shop](02-mo-shop.md)
