# UAT-03: Tạo hàng hóa cho shop mới

[Mục lục UAT](README.md)

Chủ shop mới tự đưa sản phẩm đầu tiên lên kệ: banner, danh mục, màu, kích cỡ, sản phẩm và phiên bản có giá, ảnh, tồn kho.

**Vai trò:** Chủ shop  
**Kết quả:** 8/8 bước đạt, chạy ngày 31/12/26

## Luồng

```mermaid
flowchart LR
  S1["① Danh sách việc<br/>cần chuẩn bị"] --> S2["② Banner"]
  S2 --> S3["③ Danh mục"]
  S1 --> S4["④ Kích cỡ và màu"]
  S3 --> S5["⑤ Sản phẩm"]
  S4 --> S6
  S5 --> S6["⑥ Phiên bản:<br/>giá, ảnh, tồn kho"]
  S6 --> V{Hợp lệ?}
  V -- Không --> S7["⑦ Báo lỗi tại từng ô"]
  S7 --> S6
  V -- Có --> S8["⑧ Sản phẩm sẵn sàng bán"]
```

Số trên sơ đồ là số bước trong bảng và số trên ảnh bằng chứng.

## Kết quả từng bước

| Bước | Thao tác | Mong đợi | Thực tế | Kết quả |
|:-:|---|---|---|:-:|
| 1 | Trần Thư mở shop vừa được duyệt | Thấy các bước chuẩn bị mở bán, chưa bước nào xong | Trang tổng quan ghi “Đã xong 0/6 bước” | [Đạt](#bước-1) |
| 2 | Thêm banner: tải ảnh lên và đặt tiêu đề | Ảnh lưu trên Cloudinary và hiện trong biểu mẫu | Ảnh vừa tải lên và tiêu đề hiện trong khung xem trước | [Đạt](#bước-2) |
| 3 | Tạo danh mục “Cốc & ly” dùng banner đó | Danh mục được lưu | Danh sách danh mục có “Cốc & ly”, dùng đúng banner | [Đạt](#bước-3) |
| 4 | Tạo kích cỡ, sau đó tạo màu bằng mã màu | Màu hiện trong danh sách cùng ô màu | Danh sách màu có “Trắng sữa” với mã #f2efe9 | [Đạt](#bước-4) |
| 5 | Tạo sản phẩm “Bộ đôi cốc sứ trắng”, đánh dấu nổi bật | Lưu xong chuyển sang bước thêm phiên bản | Biểu mẫu đủ tên, mô tả, danh mục, đã chọn nổi bật | [Đạt](#bước-5) |
| 6 | Chọn màu, kích cỡ, nhập giá, tồn kho, gợi ý SKU và tải ảnh | SKU được gợi ý, ảnh hiện trong biểu mẫu | SKU gợi ý là `BO-DOI-COC-SU-TRANG-TRANG-SUA-BO-2-CHIEC-075C`, ảnh đã tải lên | [Đạt](#bước-6) |
| 7 | Sửa giá thành “24,5” rồi lưu | Không lưu, báo lỗi ngay dưới ô giá | Báo “Nhập giá dạng 24.90, dùng dấu chấm cho phần lẻ”. Database chưa có phiên bản nào | [Đạt](#bước-7) |
| 8 | Sửa giá thành 24.50 và lưu lại | Sản phẩm hiện đúng giá, ảnh và tồn kho | Sản phẩm Đang bán, giá 24,50 $, tồn kho 30 | [Đạt](#bước-8) |

## Quy tắc

- Mỗi phiên bản là một cặp màu và kích cỡ. Hệ thống không cho tạo hai phiên bản trùng cặp hoặc trùng SKU.
- Banner, danh mục, màu và kích cỡ đang được dùng thì không xóa được. Sản phẩm đã có đơn hàng chỉ được chuyển sang Đã lưu trữ.
- Tên sản phẩm được lưu kèm bản không dấu để tìm kiếm.

## Bằng chứng

### Bước 1

Trần Thư mở shop vừa được duyệt.

![UAT-03 bước 1](images/03-hang-hoa/01.webp)

### Bước 2

Thêm banner: tải ảnh lên và đặt tiêu đề.

![UAT-03 bước 2](images/03-hang-hoa/02.webp)

### Bước 3

Tạo danh mục “Cốc & ly” dùng banner đó.

![UAT-03 bước 3](images/03-hang-hoa/03.webp)

### Bước 4

Tạo kích cỡ, sau đó tạo màu bằng mã màu.

![UAT-03 bước 4](images/03-hang-hoa/04.webp)

### Bước 5

Tạo sản phẩm “Bộ đôi cốc sứ trắng”, đánh dấu nổi bật.

![UAT-03 bước 5](images/03-hang-hoa/05.webp)

### Bước 6

Chọn màu, kích cỡ, nhập giá, tồn kho, gợi ý SKU và tải ảnh.

![UAT-03 bước 6](images/03-hang-hoa/06.webp)

### Bước 7

Sửa giá thành “24,5” rồi lưu.

![UAT-03 bước 7](images/03-hang-hoa/07.webp)

### Bước 8

Sửa giá thành 24.50 và lưu lại.

![UAT-03 bước 8](images/03-hang-hoa/08.webp)

---

[← UAT-02: Đăng ký và duyệt mở shop](02-mo-shop.md) · [→ UAT-04: Xuất bản, tạm khóa và khôi phục cửa hàng](04-cua-hang-online.md)
