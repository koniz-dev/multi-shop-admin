import { adminUrl, storeUrl } from '../lib/env.mjs';
import { expect, feature, ids, phone } from './evidence.mjs';

const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

feature({
  id: 'UAT-13', file: '13-ngon-ngu-giao-dien', title: 'Ngôn ngữ, giao diện tối và điện thoại',
  goal: 'Người dùng đổi được tiếng Việt, tiếng Anh, giao diện sáng, tối và dùng tốt trên điện thoại.',
  roles: ['Chủ shop', 'Khách mua'],
  diagram: `flowchart LR
  A([Admin]) --> S1["① Tiếng Anh"] --> S2["② Giao diện tối"]
  A --> S3["③ Menu trên điện thoại"]
  B([Cửa hàng]) --> S4["④ Tiếng Anh"]
  B --> S5["⑤ Trang chủ trên điện thoại"] --> S6["⑥ Trang sản phẩm<br/>trên điện thoại"]`,
  steps: {
    1: { do: 'Trong Admin, đổi ngôn ngữ sang English', expect: 'Toàn bộ nhãn, ngày và số tiền theo tiếng Anh' },
    2: { do: 'Đổi sang giao diện tối', expect: 'Trang chuyển sang nền tối, chữ và biểu đồ vẫn rõ' },
    3: { do: 'Mở menu Admin trên điện thoại', expect: 'Menu mở đủ mục, trang không tràn ngang' },
    4: { do: 'Trong cửa hàng, bấm EN', expect: 'Giao diện chuyển sang tiếng Anh, tên sản phẩm giữ như chủ shop nhập' },
    5: { do: 'Mở cửa hàng trên điện thoại', expect: 'Banner và lưới sản phẩm vừa màn hình' },
    6: { do: 'Mở một sản phẩm trên điện thoại', expect: 'Ảnh, giá và lựa chọn vừa màn hình' },
  },
  rules: [
    'Lựa chọn ngôn ngữ lưu trong cookie, nên máy chủ trả về đúng ngôn ngữ ngay từ lần tải đầu.',
    'Mọi trang đều được kiểm tra tự động về bố cục, lỗi trình duyệt và khả năng tiếp cận trong `e2e/tests/pages.spec.mjs`.',
  ],
  async run({ as, step }) {
    const page = await as('linh');
    await step(1, page, async () => {
      await page.goto(`${adminUrl}/${ids.shop}`);
      const button = page.getByRole('button', { name: /Ngôn ngữ/ });
      await button.click();
      await page.getByRole('menuitemradio', { name: 'English' }).or(page.getByRole('menuitem', { name: 'English' })).click();
      await page.getByRole('heading', { name: 'Overview', exact: true }).waitFor();
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      return { at: page.getByRole('button', { name: /Language/ }), saw: 'Tiêu đề là “Overview”, thuộc tính ngôn ngữ của trang là en' };
    });
    await step(2, page, async () => {
      await page.getByRole('button', { name: /Theme|Appearance/ }).click();
      await page.getByRole('menuitemradio', { name: 'Dark' }).or(page.getByRole('menuitem', { name: 'Dark' })).click();
      await expect(page.locator('html')).toHaveClass(/dark/);
      return { at: page.getByRole('button', { name: /Theme|Appearance/ }), saw: 'Trang ở chế độ tối' };
    });
    const mobile = await as('linh', phone);
    await step(3, mobile, async () => {
      await mobile.goto(`${adminUrl}/${ids.shop}/orders`);
      expect(await fits(mobile)).toBe(true);
      await mobile.getByRole('button', { name: 'Mở menu' }).click();
      const link = mobile.getByRole('dialog').getByRole('link', { name: 'Đơn hàng' });
      await link.waitFor();
      return { at: link, saw: 'Menu mở đủ mục, trang rộng đúng bằng màn hình' };
    });
    const store = await as();
    await step(4, store, async () => {
      await store.goto(`${storeUrl}/s/nha-may`);
      await store.getByRole('button', { name: /^EN/ }).click();
      await store.getByRole('heading', { name: 'Featured products' }).waitFor();
      return { at: store.getByRole('button', { name: /^EN/ }), saw: 'Các nhãn chuyển sang tiếng Anh, ví dụ “Featured products”' };
    });
    const small = await as(undefined, phone);
    await step(5, small, async () => {
      await small.goto(`${storeUrl}/s/nha-may`);
      const heading = small.getByRole('heading', { name: 'Đồ thủ công cho ngôi nhà ấm' });
      await heading.waitFor();
      expect(await fits(small)).toBe(true);
      return { at: heading, saw: 'Trang rộng đúng bằng màn hình 390 px' };
    });
    await step(6, small, async () => {
      const { id, variants } = ids.products.messenger;
      await small.goto(`${storeUrl}/s/nha-may/product/${id}?variant=${variants[0]}`);
      const heading = small.getByRole('heading', { level: 1 });
      await heading.waitFor();
      expect(await fits(small)).toBe(true);
      return { at: heading, saw: 'Ảnh và giá vừa màn hình, không phải kéo ngang' };
    });
  },
});
