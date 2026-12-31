import { db } from '../lib/db.mjs';
import { adminUrl, storeUrl } from '../lib/env.mjs';
import { expect, feature, ids } from './evidence.mjs';

const inDays = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

feature({
  id: 'UAT-11', file: '11-phi-va-ma-giam', title: 'Cài đặt phí vận chuyển và mã giảm giá',
  goal: 'Chủ shop tự đổi phí vận chuyển và tạo mã giảm giá. Giỏ hàng của khách áp dụng ngay.',
  roles: ['Chủ shop', 'Khách mua'],
  diagram: `flowchart LR
  S1["① Đặt phí và mức<br/>miễn phí vận chuyển"] --> S5
  S2["② Nhập mã giảm giá"] --> V{Hợp lệ?}
  V -- Không --> S3["③ Báo lỗi tại ô sai"]
  S3 --> S2
  V -- Có --> S4["④ Mã đang nhận"]
  S4 --> S5["⑤ Giỏ hàng của khách<br/>tính theo mức mới"]
  S4 --> S6["⑥ Tắt mã"]
  S6 --> S7["⑦ Khách không dùng<br/>được mã nữa"]`,
  steps: {
    1: { do: 'Đổi phí vận chuyển thành 4.50 $, miễn phí từ 120 $', expect: 'Lưu thành công' },
    2: { do: 'Điền mã `TANGIA20` giảm 20%, đơn từ 50 $, 100 lượt, có hạn dùng', expect: 'Biểu mẫu nhận đủ thông tin' },
    3: { do: 'Thử mức giảm 150%', expect: 'Không lưu, báo lỗi ngay tại ô' },
    4: { do: 'Sửa lại 20% và lưu', expect: 'Mã ở trạng thái Đang nhận, đã dùng 0/100' },
    5: { do: 'Khách dùng mã cho đèn gỗ', expect: 'Tính đúng mức giảm và phí vận chuyển mới' },
    6: { do: 'Chủ shop tắt mã', expect: 'Trạng thái Đã tắt' },
    7: { do: 'Khách mở lại giỏ', expect: 'Không còn được giảm, giỏ báo rõ lý do' },
  },
  rules: [
    'Mã không phân biệt hoa thường và là duy nhất trong từng shop.',
    'Số lượt được giữ khi khách mở trang thanh toán và trả lại nếu khách không trả tiền.',
    'Đơn đã tạo giữ nguyên phí và mức giảm tại thời điểm đó.',
  ],
  async run({ as, step }) {
    const owner = await as('linh');
    const buyer = await as();
    const shop = `${adminUrl}/${ids.shop}`;
    const lamp = await db.productVariant.findUnique({ where: { id: ids.products.woodLamp.variants[0] } });
    const cents = Math.round(Number(lamp.price) * 100);
    const money = (value) => `${(value / 100).toFixed(2).replace('.', ',')} $`;
    const shipping = owner.locator('section', { has: owner.getByRole('heading', { name: 'Phí vận chuyển' }) }).last();
    const row = owner.getByRole('row', { name: /TANGIA20/ });
    const summary = buyer.getByRole('region', { name: 'Tóm tắt đơn hàng' });
    await step(1, owner, async () => {
      await owner.goto(`${shop}/settings`);
      await shipping.getByLabel('Phí mỗi đơn (USD)').fill('4.50');
      await shipping.getByLabel('Miễn phí từ (USD)').fill('120');
      await shipping.getByRole('button', { name: 'Lưu thay đổi' }).click();
      await expect.poll(async () => (await db.store.findUnique({ where: { id: ids.shop } })).shippingFee).toBe(450);
      return { at: shipping, saw: 'Đã lưu phí 4,50 $ và mức miễn phí 120 $' };
    });
    await step(2, owner, async () => {
      await owner.goto(`${shop}/discounts/new`);
      await owner.getByLabel('Mã', { exact: true }).fill('TANGIA20');
      await owner.getByLabel('Phần trăm giảm').fill('20');
      await owner.getByLabel('Tiền hàng tối thiểu (USD)').fill('50');
      await owner.getByLabel('Số lượt dùng').fill('100');
      await owner.getByLabel('Ngày cuối cùng').fill(inDays(30));
      return { at: owner.locator('main form'), saw: 'Biểu mẫu đủ mức giảm và ba giới hạn', block: 'start' };
    });
    await step(3, owner, async () => {
      await owner.getByLabel('Phần trăm giảm').fill('150');
      await owner.getByRole('button', { name: 'Thêm mã' }).click();
      const error = owner.getByText('Nhập số nguyên từ 1 đến 100.');
      await error.waitFor();
      expect(await db.discount.count({ where: { code: 'TANGIA20' } })).toBe(0);
      return { at: error, saw: 'Báo “Nhập số nguyên từ 1 đến 100”. Database chưa có mã' };
    });
    await step(4, owner, async () => {
      await owner.getByLabel('Phần trăm giảm').fill('20');
      await owner.getByRole('button', { name: 'Thêm mã' }).click();
      await expect(row).toContainText('Đang nhận');
      await expect(row).toContainText('0/100');
      return { at: row, saw: 'TANGIA20 Đang nhận, giảm 20%, đã dùng 0/100' };
    });
    const discount = Math.round(cents * 0.2);
    const fee = cents - discount >= 12000 ? 0 : 450;
    await step(5, buyer, async () => {
      await buyer.goto(`${storeUrl}/s/nha-may/product/${ids.products.woodLamp.id}?variant=${lamp.id}`);
      await buyer.getByRole('button', { name: 'Thêm vào giỏ' }).first().click();
      await buyer.goto(`${storeUrl}/s/nha-may/cart`);
      await summary.getByLabel('Mã giảm giá').fill('TANGIA20');
      await summary.getByRole('button', { name: 'Áp dụng' }).click();
      await expect(summary).toContainText(`-${money(discount)}`);
      await expect(summary).toContainText(money(cents - discount + fee));
      return { at: summary, saw: `${money(cents)} − ${money(discount)} + phí ${money(fee)} = ${money(cents - discount + fee)}` };
    });
    await step(6, owner, async () => {
      await owner.getByRole('link', { name: /TANGIA20/ }).click();
      await owner.getByRole('checkbox', { name: 'Đang bật' }).click();
      await owner.getByRole('button', { name: 'Lưu thay đổi' }).click();
      await expect(row).toContainText('Đã tắt');
      return { at: row, saw: 'TANGIA20 chuyển sang Đã tắt' };
    });
    await step(7, buyer, async () => {
      await buyer.reload();
      const alert = summary.getByRole('alert');
      await expect(alert).toContainText('Mã TANGIA20 không còn dùng được');
      await expect(summary).not.toContainText(`-${money(discount)}`);
      await expect(summary).toContainText(money(cents + 450));
      return { at: alert, saw: `Giỏ báo mã TANGIA20 không còn dùng được, tổng tính lại là ${money(cents + 450)}` };
    });
  },
});
