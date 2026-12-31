import { db } from '../lib/db.mjs';
import { adminUrl } from '../lib/env.mjs';
import { expect, feature, ids } from './evidence.mjs';

feature({
  id: 'UAT-10', file: '10-tong-quan', title: 'Tổng quan và quản lý đơn hàng',
  goal: 'Chủ shop mở trang là biết việc cần làm hôm nay, doanh thu ra sao và tìm được đơn bất kỳ.',
  roles: ['Chủ shop'],
  diagram: `flowchart TD
  S1["① Tổng quan:<br/>việc cần làm và số liệu"] --> S2["② Doanh thu 12 tháng"]
  S1 --> S3["③ Đơn chờ gửi hàng"]
  S1 --> S5["⑤ Đơn cần kiểm kho"]
  S3 --> S4["④ Tìm đơn theo tên khách<br/>không dấu"]
  S5 --> Q{Còn hàng thật?}
  Q -- Có --> S6["⑥ Gửi hàng,<br/>cảnh báo được gỡ"]
  Q -- Không --> R([Hoàn tiền: UAT-09])`,
  steps: {
    1: { do: 'Mở trang tổng quan', expect: 'Doanh thu và số đơn khớp với database' },
    2: { do: 'Xem biểu đồ doanh thu theo tháng', expect: 'Có đủ 12 tháng gần nhất' },
    3: { do: 'Bấm mục đơn đang chờ gửi hàng', expect: 'Danh sách chỉ có đơn Chờ gửi hàng' },
    4: { do: 'Tìm khách bằng chữ không dấu', expect: 'Ra đúng đơn của khách đó' },
    5: { do: 'Mở đơn Cần kiểm kho', expect: 'Có cảnh báo khách đã trả tiền nhưng hàng không đủ' },
    6: { do: 'Kiểm kho xong, bấm Đánh dấu đã gửi hàng', expect: 'Đơn chuyển sang Đang giao, không còn cảnh báo' },
  },
  rules: [
    'Doanh thu chỉ tính đơn đã thanh toán và trừ đơn đã hoàn tiền.',
    'Tháng được tính theo giờ Việt Nam.',
    'Danh sách tìm, lọc, sắp xếp và chia trang ở máy chủ.',
  ],
  async run({ as, step }) {
    const page = await as('linh');
    const shop = `${adminUrl}/${ids.shop}`;
    const main = page.locator('main');
    await step(1, page, async () => {
      const paid = await db.order.count({ where: { storeId: ids.shop, isPaid: true } })
        - await db.order.count({ where: { storeId: ids.shop, isPaid: true, refundState: 'REFUNDED' } });
      await page.goto(shop);
      const card = main.getByText('Đơn đã thanh toán', { exact: true }).locator('xpath=..');
      await expect(card).toContainText(String(paid));
      return { at: card.locator('xpath=..'), saw: `Đơn đã thanh toán: ${paid}, bằng số đếm trực tiếp trong database` };
    });
    await step(2, page, async () => {
      const section = page.getByRole('heading', { name: 'Doanh thu theo tháng' }).locator('xpath=ancestor::section[1]');
      await section.getByText('Xem dạng bảng').click();
      const rows = await section.locator('tbody tr').count();
      expect(rows).toBe(12);
      await section.getByText('Xem dạng bảng').click();
      return { at: section, saw: 'Biểu đồ và bảng kèm theo có đủ 12 tháng' };
    });
    await step(3, page, async () => {
      await main.getByRole('link', { name: /đơn đang chờ gửi hàng/ }).click();
      await page.waitForURL(/\/orders\?/);
      const rows = page.locator('tbody tr');
      await rows.first().waitFor();
      const states = await rows.allInnerTexts();
      for (const row of states) expect(row).toContain('Chờ gửi hàng');
      return { at: page.locator('table'), saw: `${states.length} đơn, tất cả đều Chờ gửi hàng` };
    });
    await step(4, page, async () => {
      await page.goto(`${shop}/orders`);
      const target = await db.order.findFirst({ where: { storeId: ids.shop, isPaid: true, customerName: { startsWith: 'Đ' } }, orderBy: { createdAt: 'desc' } });
      const plain = target.customerName.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
      const field = page.getByPlaceholder('Tìm mã đơn, sản phẩm, khách, vận đơn');
      await field.fill(plain);
      await page.waitForURL(/q=/);
      await expect(page.locator('tbody tr').first()).toContainText(target.customerName);
      const rows = await page.locator('tbody tr').allInnerTexts();
      for (const row of rows) expect(row).toContain(target.customerName);
      return { at: field, saw: `Gõ “${plain}” ra ${rows.length} đơn, đều của ${target.customerName}` };
    });
    await step(5, page, async () => {
      await page.goto(`${shop}/orders/${ids.reviewOrder}`);
      const alert = main.getByText('Khách đã trả tiền nhưng hàng không đủ');
      await alert.waitFor();
      return { at: alert.locator('xpath=..'), saw: 'Đơn hiện cảnh báo và hướng dẫn kiểm tra hàng thực tế' };
    });
    await step(6, page, async () => {
      await page.getByRole('button', { name: 'Đánh dấu đã gửi hàng' }).click();
      await page.getByRole('button', { name: 'Đánh dấu đã giao' }).waitFor();
      await expect(main.getByText('Khách đã trả tiền nhưng hàng không đủ')).toHaveCount(0);
      return { at: main.getByText('Đang giao', { exact: true }), saw: 'Đơn Đang giao, cảnh báo đã biến mất' };
    });
  },
});
