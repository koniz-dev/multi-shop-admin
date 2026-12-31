import { db, stripe } from '../lib/db.mjs';
import { adminUrl, storeUrl } from '../lib/env.mjs';
import { payWithTestCard } from '../lib/stripe-page.mjs';
import { expect, feature, ids } from './evidence.mjs';

const stockOf = async (id) => (await db.productVariant.findUnique({ where: { id } })).stock;

feature({
  id: 'UAT-09', file: '09-hoan-tien', title: 'Hoàn tiền',
  goal: 'Chủ shop hoàn toàn bộ tiền cho khách ngay trong đơn hàng và chọn có trả hàng về kho hay không.',
  roles: ['Chủ shop', 'Khách mua', 'Stripe'],
  diagram: `flowchart TD
  S1["① Đơn đã thanh toán"] --> S2["② Xác nhận số tiền<br/>và việc trả hàng về kho"]
  S2 --> P[Ghi trạng thái đang hoàn,<br/>gửi yêu cầu tới Stripe]
  P --> R{Stripe trả lời}
  R -- Thành công --> S3["③ Đơn Đã hoàn tiền"]
  R -- Đang xử lý --> W[Chờ webhook<br/>hoặc bấm Kiểm tra lại]
  W --> R
  R -- Từ chối --> F[Báo lỗi, cho thử lại]
  S3 --> S4["④ Hàng trở lại kho một lần"]
  S3 --> S5["⑤ Khách thấy đơn đã hoàn tiền"]`,
  steps: {
    1: { do: 'Khách mua một ghế gỗ, sau đó xin trả. Chủ shop mở đơn', expect: 'Đơn đã thanh toán có nút Hoàn tiền' },
    2: { do: 'Bấm Hoàn tiền', expect: 'Hỏi lại với đúng số tiền, đã chọn sẵn Trả hàng về kho' },
    3: { do: 'Xác nhận', expect: 'Đơn Đã hoàn tiền, Stripe có đúng một lần hoàn đủ tiền' },
    4: { do: 'Mở sản phẩm trong Admin', expect: 'Tồn kho bằng lúc trước khi bán' },
    5: { do: 'Khách mở trang theo dõi đơn', expect: 'Thấy đơn đã hoàn tiền và số tiền' },
  },
  rules: [
    'Chỉ hoàn toàn bộ đơn. Hoàn một phần trên Stripe không làm đổi trạng thái đơn.',
    'Mỗi lần thử có khóa chống trùng, nên mất mạng giữa chừng không làm khách được hoàn hai lần.',
    'Stripe vừa trả lời trực tiếp vừa gửi webhook. Hàng chỉ được cộng lại một lần.',
    'Đơn đã hoàn tiền không còn tính vào doanh thu và không cập nhật giao hàng được.',
  ],
  async run({ as, step }) {
    const buyer = await as();
    const owner = await as('linh');
    const chair = ids.products.chair;
    const before = await stockOf(chair.variants[0]);
    await buyer.goto(`${storeUrl}/s/nha-may/product/${chair.id}?variant=${chair.variants[0]}`);
    await buyer.getByRole('button', { name: 'Thêm vào giỏ' }).first().click();
    await buyer.goto(`${storeUrl}/s/nha-may/cart`);
    await buyer.getByRole('button', { name: 'Thanh toán', exact: true }).click();
    await (await payWithTestCard(buyer, 'thuha.nguyen@example.com'))();
    await buyer.waitForURL(/localhost:3202/, { timeout: 60_000 });
    await buyer.getByRole('link', { name: 'Theo dõi đơn hàng' }).click({ timeout: 30_000 });
    await expect(buyer.getByRole('heading', { level: 1 })).toContainText('#');
    const id = buyer.url().match(/orders\/(\w+)/)[1];
    const sold = await stockOf(chair.variants[0]);
    expect(sold).toBe(before - 1);
    const button = owner.getByRole('button', { name: 'Hoàn tiền' });
    await step(1, owner, async () => {
      await owner.goto(`${adminUrl}/${ids.shop}/orders/${id}`);
      await button.waitFor();
      return { at: button, saw: `Đơn 168,00 $ đã thanh toán, miễn phí vận chuyển. Tồn kho ghế ${before} → ${sold}` };
    });
    const dialog = owner.getByRole('dialog');
    await step(2, owner, async () => {
      await button.click();
      await expect(dialog.getByRole('checkbox', { name: 'Trả hàng về kho' })).toBeChecked();
      const confirm = dialog.getByRole('button', { name: 'Hoàn 168,00 $' });
      await confirm.waitFor();
      return { at: dialog, saw: 'Hộp thoại “Hoàn 168,00 $ cho khách?”, ô Trả hàng về kho đã chọn' };
    });
    await step(3, owner, async () => {
      await dialog.getByRole('button', { name: 'Hoàn 168,00 $' }).click();
      const done = owner.getByText('Đã hoàn toàn bộ tiền cho khách.');
      await done.waitFor({ timeout: 40_000 });
      const { checkout } = await db.order.findUnique({ where: { id }, include: { checkout: true } });
      const session = await stripe.checkout.sessions.retrieve(checkout.stripeSessionId);
      const refunds = await stripe.refunds.list({ payment_intent: session.payment_intent });
      expect(refunds.data.map(({ amount, status }) => [amount, status])).toEqual([[16800, 'succeeded']]);
      return { at: owner.locator('main').getByText('Đã hoàn tiền', { exact: true }), saw: 'Đơn Đã hoàn tiền. Stripe có một lần hoàn 168,00 $, trạng thái succeeded' };
    });
    await step(4, owner, async () => {
      // Leaves time for the webhook, which must not add the item again.
      await owner.waitForTimeout(4_000);
      expect(await stockOf(chair.variants[0])).toBe(before);
      await owner.goto(`${adminUrl}/${ids.shop}/products?q=ghe+an`);
      const row = owner.getByRole('row', { name: /Ghế ăn gỗ sồi/ });
      await row.waitFor();
      return { at: row, saw: `Tồn kho ghế ${sold} → ${before}, không đổi sau khi webhook tới` };
    });
    await step(5, buyer, async () => {
      await buyer.reload();
      const heading = buyer.getByRole('heading', { name: 'Đã hoàn tiền' });
      await heading.waitFor();
      return { at: heading, saw: 'Trang theo dõi ghi “Đã hoàn tiền” và số tiền 168,00 $' };
    });
  },
});
