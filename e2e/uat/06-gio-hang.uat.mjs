import { storeUrl } from '../lib/env.mjs';
import { expect, feature, ids } from './evidence.mjs';

feature({
  id: 'UAT-06', file: '06-gio-hang', title: 'Giỏ hàng, phí vận chuyển và mã giảm giá',
  goal: 'Khách thấy trước đúng số tiền sẽ trả, gồm giảm giá và phí vận chuyển, trước khi sang trang thanh toán.',
  roles: ['Khách mua'],
  diagram: `flowchart LR
  S1["① Thêm vào giỏ"] --> S2["② Giỏ hàng<br/>tính phí vận chuyển"]
  S2 --> S3["③ Đổi số lượng"]
  S3 --> M{Mã hợp lệ?}
  M -- Không --> S4["④ Báo lý do"]
  M -- Có --> S5["⑤ Trừ tiền hàng"]
  S5 --> S6["⑥ Xóa rồi hoàn tác"]
  S6 --> T([Thanh toán])`,
  steps: {
    1: { do: 'Thêm “Cốc gốm men xanh” vào giỏ', expect: 'Báo đã thêm, có nút xem giỏ hàng' },
    2: { do: 'Thêm “Gối tựa vải lanh” rồi mở giỏ', expect: 'Cộng phí vận chuyển 5 $ và báo còn thiếu bao nhiêu để được miễn phí' },
    3: { do: 'Tăng số cốc lên 2', expect: 'Tạm tính và tổng cộng cập nhật ngay' },
    4: { do: 'Nhập mã đã hết hạn `HE2026`', expect: 'Không giảm tiền, báo mã không dùng được' },
    5: { do: 'Nhập mã `chaoban10` bằng chữ thường', expect: 'Giảm 10% tiền hàng, phí vận chuyển giữ nguyên' },
    6: { do: 'Xóa gối khỏi giỏ rồi bấm Hoàn tác', expect: 'Gối trở lại giỏ với đúng số tiền' },
  },
  rules: [
    'Tổng cộng = tiền hàng − giảm giá + phí vận chuyển.',
    'Mã giảm giá không giảm phí vận chuyển. Mức miễn phí vận chuyển xét trên tiền hàng sau khi giảm.',
    'Giỏ hàng lưu trong trình duyệt, tách riêng theo từng shop. Giá và tồn kho luôn được hỏi lại từ máy chủ.',
  ],
  async run({ as, step }) {
    const page = await as();
    const shop = `${storeUrl}/s/nha-may`;
    const summary = page.getByRole('region', { name: 'Tóm tắt đơn hàng' });
    const { mug, cushion } = ids.products;
    await step(1, page, async () => {
      await page.goto(`${shop}/product/${mug.id}?variant=${mug.variants[0]}`);
      await page.getByRole('button', { name: 'Thêm vào giỏ' }).first().click();
      const note = page.getByText('Đã thêm Cốc gốm men xanh 300 ml vào giỏ');
      await note.waitFor();
      return { at: note, saw: 'Thông báo “Đã thêm Cốc gốm men xanh 300 ml vào giỏ”' };
    });
    await step(2, page, async () => {
      await page.goto(`${shop}/product/${cushion.id}?variant=${cushion.variants[0]}`);
      await page.getByRole('button', { name: 'Thêm vào giỏ' }).first().click();
      await page.goto(`${shop}/cart`);
      await expect(summary).toContainText('Mua thêm 98,00 $ để được miễn phí vận chuyển');
      await expect(summary).toContainText('57,00 $');
      return { at: summary, saw: 'Tiền hàng 52,00 $ + phí 5,00 $ = 57,00 $. Còn thiếu 98,00 $ để được miễn phí vận chuyển' };
    });
    await step(3, page, async () => {
      const row = page.locator('main li', { hasText: 'Cốc gốm men xanh' }).first();
      await row.getByRole('button', { name: /Tăng số lượng/ }).click();
      await expect(summary).toContainText('75,00 $');
      return { at: row, saw: 'Tiền hàng 70,00 $, tổng cộng 75,00 $' };
    });
    await step(4, page, async () => {
      await summary.getByLabel('Mã giảm giá').fill('HE2026');
      await summary.getByRole('button', { name: 'Áp dụng' }).click();
      const alert = summary.getByRole('alert');
      await expect(alert).toContainText('Mã không đúng hoặc đã hết hạn');
      await expect(summary).toContainText('75,00 $');
      return { at: alert, saw: 'Báo “Mã không đúng hoặc đã hết hạn”, tổng vẫn 75,00 $' };
    });
    await step(5, page, async () => {
      await summary.getByLabel('Mã giảm giá').fill('chaoban10');
      await summary.getByRole('button', { name: 'Áp dụng' }).click();
      await expect(summary).toContainText('-7,00 $');
      await expect(summary).toContainText('68,00 $');
      return { at: summary, saw: '70,00 − 7,00 + 5,00 = 68,00 $' };
    });
    await step(6, page, async () => {
      await page.getByRole('button', { name: 'Xóa Gối tựa vải lanh 45 × 45 khỏi giỏ' }).click();
      const undo = page.getByRole('button', { name: 'Hoàn tác' });
      await undo.waitFor();
      await expect(summary).toContainText('37,40 $');
      await undo.click();
      await expect(summary).toContainText('68,00 $');
      return { at: page.locator('main li', { hasText: 'Gối tựa vải lanh' }), saw: 'Sau khi xóa còn 37,40 $. Hoàn tác xong gối trở lại, tổng là 68,00 $' };
    });
  },
});
