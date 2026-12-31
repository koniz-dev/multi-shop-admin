import { emailOf } from '../lib/clerk.mjs';
import { adminUrl } from '../lib/env.mjs';
import { expect, feature, ids } from './evidence.mjs';

feature({
  id: 'UAT-01', file: '01-dang-nhap', title: 'Đăng nhập và phân quyền',
  goal: 'Chỉ người có quyền mới vào được trang quản trị. Mỗi chủ shop chỉ thấy shop của mình.',
  roles: ['Chủ shop', 'Quản trị viên nền tảng'],
  diagram: `flowchart TD
  A([Mở một trang quản trị]) --> B{Đã đăng nhập?}
  B -- Chưa --> S1["① Chuyển tới trang đăng nhập"]
  S1 --> S2["② Nhập email"]
  S2 --> S3["③ Nhập mã gửi qua email"]
  S3 --> C
  B -- Rồi --> C{Có quyền với trang này?}
  C -- "Chủ của shop" --> S4["④ Vào tổng quan shop"]
  C -- "Shop của người khác" --> S5["⑤ Báo không tìm thấy"]
  C -- "Trang nền tảng,<br/>không phải quản trị viên" --> S6["⑥ Báo không tìm thấy"]
  C -- "Quản trị viên nền tảng" --> S7["⑦ Vào trang quản trị nền tảng"]`,
  steps: {
    1: { do: 'Mở đường dẫn của shop khi chưa đăng nhập', expect: 'Chuyển tới trang đăng nhập, không lộ dữ liệu shop' },
    2: { do: 'Nhập email của chủ shop rồi tiếp tục', expect: 'Yêu cầu mã xác minh gửi qua email' },
    3: { do: 'Nhập mã 6 số', expect: 'Đăng nhập thành công' },
    4: { do: 'Mở lại đường dẫn của shop', expect: 'Thấy trang tổng quan của shop Nhà Mây' },
    5: { do: 'Một tài khoản khác mở đúng đường dẫn đó', expect: 'Báo không tìm thấy, không cho biết shop có tồn tại' },
    6: { do: 'Chủ shop mở trang quản trị nền tảng', expect: 'Báo không tìm thấy' },
    7: { do: 'Quản trị viên nền tảng mở cùng trang đó', expect: 'Thấy danh sách yêu cầu đăng ký' },
  },
  rules: [
    'Quyền được kiểm tra ở máy chủ trong từng trang và từng API, không chỉ ẩn nút trên giao diện.',
    'API ghi dữ liệu trả về 403 khi người gọi không sở hữu shop. Ca này nằm trong `e2e/tests/checkout-rules.spec.mjs`.',
    'Danh sách quản trị viên nền tảng nằm trong biến môi trường `PLATFORM_ADMIN_USER_IDS`.',
  ],
  async run({ as, step }) {
    const page = await as('');
    const shop = `${adminUrl}/${ids.shop}`;
    await step(1, page, async () => {
      await page.goto(shop);
      await page.waitForURL(/\/sign-in/);
      const email = page.locator('input[name=identifier]');
      await email.waitFor();
      await expect(page.locator('body')).not.toContainText('Nhà Mây');
      return { at: page.locator('.cl-card, .cl-cardBox'), saw: 'Địa chỉ chuyển sang `/sign-in`, trang không có tên hay số liệu của shop' };
    });
    await step(2, page, async () => {
      await page.locator('input[name=identifier]').fill(emailOf('linh'));
      await page.locator('.cl-formButtonPrimary').click();
      const code = page.locator('input[autocomplete="one-time-code"]');
      await code.waitFor();
      return { at: page.locator('.cl-card, .cl-cardBox'), saw: 'Hiện ô nhập mã 6 số cho đúng email đã nhập' };
    });
    await step(3, page, async () => {
      await page.locator('input[autocomplete="one-time-code"]').pressSequentially('424242', { delay: 60 });
      await page.waitForURL((url) => !url.pathname.startsWith('/sign-in'), { timeout: 30_000 });
      await page.getByRole('heading', { level: 1 }).waitFor();
      return { at: page.getByRole('button', { name: /user|tài khoản/i }).or(page.locator('.cl-userButtonTrigger')), saw: 'Đăng nhập xong, ảnh đại diện của Phạm Linh hiện ở góc phải' };
    });
    await step(4, page, async () => {
      await page.goto(shop);
      const heading = page.getByRole('heading', { name: 'Tổng quan' });
      await heading.waitFor();
      return { at: page.getByText('Tình hình bán hàng của Nhà Mây.'), saw: 'Trang tổng quan hiện “Tình hình bán hàng của Nhà Mây”' };
    });
    const stranger = await as('thu');
    await step(5, stranger, async () => {
      await stranger.goto(shop);
      const heading = stranger.getByRole('heading', { name: 'Không tìm thấy trang' });
      await heading.waitFor();
      await expect(stranger.locator('body')).not.toContainText('Nhà Mây');
      return { at: heading, saw: 'Tài khoản Trần Thư chỉ thấy “Không tìm thấy trang”' };
    });
    await step(6, page, async () => {
      await page.goto(`${adminUrl}/platform`);
      const heading = page.getByRole('heading', { name: 'Không tìm thấy trang' });
      await heading.waitFor();
      return { at: heading, saw: 'Chủ shop không vào được `/platform`' };
    });
    const admin = await as('nam');
    await step(7, admin, async () => {
      await admin.goto(`${adminUrl}/platform`);
      const heading = admin.getByRole('heading', { level: 1, name: 'Yêu cầu đăng ký' });
      await heading.waitFor();
      return { at: heading, saw: 'Quản trị viên thấy trang “Yêu cầu đăng ký”' };
    });
  },
});
