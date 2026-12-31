# Kiểm tra tự động cho Admin và Storefront

Bộ kiểm tra mở Chrome và dùng cả hai ứng dụng như người thật: mua hàng bằng Stripe Sandbox, giao hàng, hoàn tiền, tìm kiếm, mã giảm giá và mọi trang bằng hai ngôn ngữ. Dữ liệu nằm trong một MongoDB tạm trên máy, bị xóa khi chạy xong. Database trong `.env` không bị đụng tới và không có email nào được gửi.

## Cần có

- Hai repo `ecommerce-admin` và `ecommerce-store` nằm cạnh nhau, Google Chrome và Node.js 22.
- `ecommerce-admin/.env` có key test của Clerk và Stripe. Bộ kiểm tra dừng ngay nếu gặp key thật.
- Stripe CLI đã `stripe login` vào Sandbox.

Lần chạy đầu tải MongoDB (khoảng 600 MB) và tạo hai tài khoản thử `e2e-…+clerk_test@example.com` trong Clerk Development.

## Chạy

```powershell
npm run build                              # trong từng repo, sau mỗi lần sửa code
npm --prefix e2e install                   # chỉ lần đầu
npm run test:e2e                           # tất cả
npm run test:e2e -- tests/purchase.spec.mjs  # một file
npm --prefix e2e run report                # xem kết quả, ảnh và từng bước của ca lỗi
```

- `WORKERS=2` chạy hai trình duyệt cùng lúc. Chỉ dùng khi máy còn trống trên 3 GB RAM.
- `UPLOAD=1` thử thêm việc tải ảnh. Mỗi lần chạy để lại một ảnh trong Cloudinary.

## Các file

| File | Nội dung |
|---|---|
| `lib/seed.mjs`, `lib/catalog.mjs` | Shop mẫu Nhà Mây, đơn hàng một năm, mã giảm giá và một shop 60 sản phẩm |
| `uat/*.uat.mjs`, `uat.config.mjs` | Chụp bằng chứng và viết `docs/uat`. Chạy `npm run uat`; mỗi lần để lại hai ảnh trong Cloudinary |
| `tests/purchase.spec.mjs` | Mua, giao hàng và hoàn tiền |
| `tests/checkout-rules.spec.mjs` | Giữ hàng, mã giảm giá và phiên thanh toán hết hạn |
| `tests/admin-*.spec.mjs` | Các thao tác trong Admin |
| `tests/storefront.spec.mjs` | Tìm kiếm, bộ lọc, phân trang và giỏ hàng |
| `tests/speed.spec.mjs` | Tốc độ tải trên điện thoại tầm trung với mạng 4G chậm |
| `tests/pages.spec.mjs` | Mọi trang: bố cục, chữ, lỗi trình duyệt và khả năng tiếp cận. Ảnh nằm ở `results/pages` |
