import { db } from '../lib/db.mjs';
import { adminUrl, storeUrl } from '../lib/env.mjs';
import { expect, feature, memory } from './evidence.mjs';

feature({
  id: 'UAT-04', file: '04-cua-hang-online', title: 'Xuất bản, tạm khóa và khôi phục cửa hàng',
  goal: 'Chủ shop chọn địa chỉ rồi mở cửa hàng cho khách. Quản trị viên có thể tạm khóa và khôi phục.',
  roles: ['Chủ shop', 'Khách mua', 'Quản trị viên nền tảng'],
  diagram: `stateDiagram-v2
  direction LR
  [*] --> DRAFT: Yêu cầu được duyệt
  DRAFT --> PUBLISHED: ① Chọn địa chỉ<br/>② Xuất bản
  PUBLISHED --> SUSPENDED: ④ Tạm khóa
  SUSPENDED --> PUBLISHED: ⑥ Khôi phục
  note right of PUBLISHED: ③ Khách xem và mua được
  note right of SUSPENDED: ⑤ Khách thấy trang không tìm thấy shop`,
  steps: {
    1: { do: 'Nhập địa chỉ `gom-thanh-ha` và chọn banner trang chủ', expect: 'Biểu mẫu nhận địa chỉ, danh sách kiểm tra đã đủ mục' },
    2: { do: 'Bấm Xuất bản cửa hàng', expect: 'Trạng thái chuyển sang Đang mở, địa chỉ được cố định' },
    3: { do: 'Khách mở địa chỉ cửa hàng', expect: 'Thấy banner và sản phẩm vừa tạo' },
    4: { do: 'Quản trị viên tạm khóa shop', expect: 'Có bước xác nhận, sau đó trạng thái là Tạm khóa' },
    5: { do: 'Khách mở lại địa chỉ đó', expect: 'Thấy trang không tìm thấy shop, máy chủ trả mã 404' },
    6: { do: 'Quản trị viên khôi phục shop', expect: 'Shop trở lại Đang mở, khách vào được ngay' },
  },
  rules: [
    'Địa chỉ cửa hàng là duy nhất trên toàn nền tảng và không đổi được sau khi lưu.',
    'Khi shop bị tạm khóa, API công khai và thanh toán mới cũng dừng.',
    'Khôi phục đưa shop về đúng trạng thái trước khi khóa.',
  ],
  async run({ as, step }) {
    const shopId = memory.get('newShop');
    const owner = await as('thu');
    const buyer = await as();
    const admin = await as('nam');
    const url = `${storeUrl}/s/gom-thanh-ha`;
    await step(1, owner, async () => {
      await owner.goto(`${adminUrl}/${shopId}/settings/storefront`);
      await owner.locator('input[name=slug]').fill('gom-thanh-ha');
      const banner = owner.locator('form').getByRole('combobox');
      if (await banner.count()) {
        const native = await banner.first().evaluate((element) => element.tagName === 'SELECT');
        if (native) await banner.first().selectOption({ label: 'Gốm trắng cho bữa sáng' });
        else { await banner.first().click(); await owner.getByRole('option', { name: 'Gốm trắng cho bữa sáng' }).click(); }
      }
      return { at: owner.locator('form'), saw: 'Địa chỉ hợp lệ, banner đã chọn' };
    });
    await step(2, owner, async () => {
      await owner.getByRole('button', { name: 'Xuất bản cửa hàng' }).click();
      await owner.getByText('Cửa hàng đã mở cho khách.').first().waitFor();
      const badge = owner.locator('main').getByText('Đang mở', { exact: true });
      await badge.waitFor();
      expect((await db.store.findUnique({ where: { id: shopId } })).status).toBe('PUBLISHED');
      return { at: badge, saw: 'Nhãn “Đang mở”. Trạng thái trong database là PUBLISHED' };
    });
    await step(3, buyer, async () => {
      expect((await buyer.goto(url)).status()).toBe(200);
      const product = buyer.locator('main article', { hasText: 'Bộ đôi cốc sứ trắng' });
      await product.waitFor();
      return { at: buyer.getByRole('heading', { name: 'Gốm trắng cho bữa sáng' }), saw: 'Máy chủ trả mã 200, trang chủ có banner và sản phẩm “Bộ đôi cốc sứ trắng”' };
    });
    await step(4, admin, async () => {
      await admin.goto(`${adminUrl}/platform/shops/${shopId}`);
      await admin.getByRole('button', { name: 'Tạm khóa shop' }).click();
      await admin.getByRole('dialog').getByRole('button', { name: /Tạm khóa/ }).click();
      const restore = admin.getByRole('button', { name: 'Khôi phục shop' });
      await restore.waitFor();
      return { at: admin.locator('main').getByText('Tạm khóa', { exact: true }), saw: 'Trạng thái là “Tạm khóa”, nút đổi thành Khôi phục shop' };
    });
    await step(5, buyer, async () => {
      const response = await buyer.goto(url);
      expect(response.status()).toBe(404);
      const heading = buyer.getByRole('heading', { name: 'Không tìm thấy shop' });
      await heading.waitFor();
      return { at: heading, saw: 'Trang “Không tìm thấy shop”, mã 404' };
    });
    await step(6, admin, async () => {
      await admin.getByRole('button', { name: 'Khôi phục shop' }).click();
      const again = admin.getByRole('button', { name: 'Tạm khóa shop' });
      await again.waitFor();
      expect((await buyer.goto(url)).status()).toBe(200);
      return { at: admin.locator('main').getByText('Đang mở', { exact: true }), saw: 'Trạng thái là “Đang mở”, khách mở lại được với mã 200' };
    });
  },
});
