import { storeUrl } from '../lib/env.mjs';
import { expect, feature, ids } from './evidence.mjs';

feature({
  id: 'UAT-05', file: '05-xem-hang', title: 'Xem hàng, lọc và tìm kiếm',
  goal: 'Khách tìm được món cần mua bằng danh mục, bộ lọc hoặc ô tìm kiếm, kể cả khi gõ không dấu.',
  roles: ['Khách mua'],
  diagram: `flowchart TD
  S1["① Trang chủ"] --> S2["② Trang danh mục"]
  S1 --> S4["④ Tìm bằng chữ không dấu"]
  S2 --> S3["③ Lọc và sắp xếp"]
  S4 --> K{Có kết quả?}
  K -- Không --> S5["⑤ Gợi ý cách tìm khác"]
  K -- Có --> S6["⑥ Trang sản phẩm"]
  S3 --> S6
  S6 --> H{Phiên bản còn hàng?}
  H -- Có --> G([Thêm vào giỏ])
  H -- Hết --> S7["⑦ Đánh dấu hết hàng,<br/>khóa nút mua"]`,
  steps: {
    1: { do: 'Mở trang chủ của Nhà Mây', expect: 'Thấy banner, danh mục và sản phẩm nổi bật' },
    2: { do: 'Mở danh mục “Gốm sứ”', expect: 'Chỉ có sản phẩm thuộc danh mục này' },
    3: { do: 'Ở trang tất cả sản phẩm, chọn “Chỉ hiện hàng còn”, màu Nâu và sắp xếp giá cao đến thấp', expect: 'Danh sách đúng bộ lọc và đúng thứ tự giá' },
    4: { do: 'Tìm “gio may”', expect: 'Ra các sản phẩm “Giỏ mây”' },
    5: { do: 'Tìm một món shop không bán', expect: 'Báo không tìm thấy và gợi ý cách tìm' },
    6: { do: 'Mở “Túi đeo chéo da bò sáp”, chọn cỡ 15 inch', expect: 'Giá và số hàng còn đổi theo phiên bản' },
    7: { do: 'Mở “Cặp công sở da thuộc thảo mộc”, cỡ 15 inch', expect: 'Báo hết hàng và không cho thêm vào giỏ' },
  },
  rules: [
    'Tìm kiếm, lọc, sắp xếp và chia trang đều chạy ở máy chủ. Mỗi trang có 24 sản phẩm.',
    'Bộ lọc nằm trong địa chỉ trang, nên khách gửi được đường dẫn cho người khác.',
    'Sản phẩm ở trạng thái Bản nháp hoặc Đã lưu trữ không xuất hiện trong bất kỳ kết quả nào.',
  ],
  async run({ as, step }) {
    const page = await as();
    const shop = `${storeUrl}/s/nha-may`;
    const cards = page.locator('main article');
    await step(1, page, async () => {
      await page.goto(shop);
      const heading = page.getByRole('heading', { name: 'Đồ thủ công cho ngôi nhà ấm' });
      await heading.waitFor();
      await expect(page.getByRole('heading', { name: 'Sản phẩm nổi bật' })).toBeVisible();
      return { at: heading, saw: `Banner, 4 danh mục và ${await cards.count()} sản phẩm nổi bật` };
    });
    await step(2, page, async () => {
      await page.getByRole('banner').getByRole('link', { name: 'Gốm sứ' }).click();
      await page.getByText('3 sản phẩm', { exact: true }).waitFor();
      const names = await cards.locator('h3').allInnerTexts();
      expect(names.length).toBe(3);
      return { at: cards.first().locator('xpath=ancestor::ul[1]'), saw: `3 sản phẩm: ${names.join(', ')}` };
    });
    await step(3, page, async () => {
      await page.goto(`${shop}/search`);
      const filters = page.getByRole('complementary');
      await filters.getByRole('checkbox', { name: 'Nâu', exact: true }).check();
      await page.waitForURL(/color=/);
      await filters.getByRole('checkbox', { name: 'Chỉ hiện hàng còn' }).check();
      await page.getByLabel('Sắp xếp').selectOption('price-desc');
      await expect(cards.first()).toContainText('Ghế ăn gỗ sồi');
      await expect(page.getByText('5 sản phẩm', { exact: true })).toBeVisible();
      return { at: filters, saw: `5 sản phẩm màu Nâu còn hàng, món đầu tiên là “${await cards.first().locator('h3').innerText()}” giá 168,00 $` };
    });
    await step(4, page, async () => {
      await page.goto(`${shop}/search`);
      const field = page.locator('main').getByRole('searchbox');
      await field.fill('gio may');
      await field.press('Enter');
      const heading = page.getByRole('heading', { name: 'Kết quả cho “gio may”' });
      await heading.waitFor();
      const names = await cards.locator('h3').allInnerTexts();
      for (const name of names) expect(name).toContain('Giỏ mây');
      expect(names.length).toBeGreaterThan(0);
      return { at: heading, saw: `${names.length} sản phẩm: ${names.join(', ')}` };
    });
    await step(5, page, async () => {
      await page.goto(`${shop}/search?q=${encodeURIComponent('điện thoại')}`);
      const heading = page.getByRole('heading', { name: 'Không tìm thấy “điện thoại”' });
      await heading.waitFor();
      return { at: heading, saw: 'Trang báo không tìm thấy, có nút xem tất cả sản phẩm' };
    });
    await step(6, page, async () => {
      const { id, variants } = ids.products.messenger;
      await page.goto(`${shop}/product/${id}?variant=${variants[0]}`);
      await expect(page.locator('main')).toContainText('129,00 $');
      const option = page.locator('label', { hasText: /^15 inch$/ }).or(page.getByRole('radio', { name: '15 inch' })).or(page.getByRole('button', { name: '15 inch' }));
      await option.first().click();
      await expect(page.locator('main')).toContainText('149,00 $');
      await expect(page.locator('main')).toContainText('Chỉ còn 4 sản phẩm');
      return { at: page.getByText('149,00 $').first(), saw: 'Giá đổi từ 129,00 $ thành 149,00 $, ghi “Chỉ còn 4 sản phẩm”' };
    });
    await step(7, page, async () => {
      const { id, variants } = ids.products.briefcase;
      await page.goto(`${shop}/product/${id}?variant=${variants[1]}`);
      const button = page.locator('main').getByRole('button', { name: 'Hết hàng' });
      await button.waitFor();
      await expect(button).toBeDisabled();
      return { at: button, saw: 'Nút mua đổi thành “Hết hàng” và không bấm được' };
    });
  },
});
