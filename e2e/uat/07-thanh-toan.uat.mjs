import { db, stripe } from '../lib/db.mjs';
import { adminUrl, storeUrl } from '../lib/env.mjs';
import { payWithTestCard } from '../lib/stripe-page.mjs';
import { expect, feature, ids, mailTo, memory, showMail } from './evidence.mjs';

const stockOf = async (id) => (await db.productVariant.findUnique({ where: { id } })).stock;

feature({
  id: 'UAT-07', file: '07-thanh-toan', title: 'Thanh toán qua Stripe',
  goal: 'Khách trả tiền an toàn trên trang của Stripe. Hàng được giữ trong lúc khách trả tiền và trở lại kho nếu khách bỏ dở.',
  roles: ['Khách mua', 'Chủ shop', 'Stripe'],
  diagram: `sequenceDiagram
  actor K as Khách
  participant S as Storefront
  participant A as Admin API
  participant D as Database
  participant P as Stripe
  K->>S: ① Bấm Thanh toán
  S->>A: Gửi giỏ hàng, mã giảm giá và khóa chống gửi trùng
  A->>D: Giữ hàng và lượt dùng mã trong một giao dịch
  A->>P: Tạo phiên thanh toán
  P-->>K: ② Trang thanh toán của Stripe
  Note over A,D: ③ Đơn Chờ thanh toán, tồn kho đã trừ
  K->>P: ④ Thẻ bị từ chối, nhập thẻ khác
  P-->>K: ⑤ Quay về cửa hàng, báo thành công
  P->>A: Webhook có chữ ký
  A->>D: ⑥ Đơn Đã thanh toán, lưu khách và địa chỉ
  A-->>K: ⑦ Email xác nhận
  opt Khách bỏ dở
    P->>A: Webhook báo phiên hết hạn
    A->>D: ⑧ Trả hàng và lượt dùng mã
  end`,
  steps: {
    1: { do: 'Mở giỏ gồm 2 cốc và 1 gối, đã áp mã CHAOBAN10', expect: 'Tổng cộng 68,00 $, nút Thanh toán sẵn sàng' },
    2: { do: 'Bấm Thanh toán', expect: 'Mở trang Stripe với đúng tên món, giảm giá, phí vận chuyển và tổng tiền' },
    3: { do: 'Trong lúc đó, chủ shop xem đơn', expect: 'Đơn Chờ thanh toán, hàng đang được giữ' },
    4: { do: 'Trả bằng thẻ thử luôn bị từ chối', expect: 'Stripe báo thẻ bị từ chối, đơn chưa được thanh toán' },
    5: { do: 'Đổi sang thẻ thử hợp lệ', expect: 'Quay về cửa hàng, báo thanh toán thành công, giỏ được làm trống' },
    6: { do: 'Chủ shop mở lại đơn', expect: 'Đơn Chờ gửi hàng, có đủ khách, địa chỉ và các khoản tiền' },
    7: { do: 'Mở hộp thư của khách', expect: 'Có email xác nhận với đúng món và tổng tiền' },
    8: { do: 'Một khách khác mở trang Stripe rồi bỏ dở tới khi hết hạn', expect: 'Đơn Đã đóng, tồn kho trở lại như trước' },
  },
  rules: [
    'Ứng dụng không nhận và không lưu số thẻ. Khách nhập thẻ trên trang của Stripe.',
    'Bấm Thanh toán hai lần với cùng một giỏ sẽ mở lại đúng phiên cũ, không tạo đơn thứ hai.',
    'Đơn chỉ chuyển sang đã thanh toán khi nhận webhook có chữ ký hợp lệ từ Stripe và số tiền khớp.',
    'Tiền tính bằng cent ở máy chủ. Giá trình duyệt gửi lên không được dùng.',
    'Ba người cùng dùng lượt cuối của một mã thì chỉ một người được. Ca này nằm trong `e2e/tests/checkout-rules.spec.mjs`.',
  ],
  async run({ as, step }) {
    const page = await as();
    const owner = await as('linh');
    const shop = `${storeUrl}/s/nha-may`;
    const { mug, cushion, basket } = ids.products;
    const summary = page.getByRole('region', { name: 'Tóm tắt đơn hàng' });
    const before = [await stockOf(mug.variants[0]), await stockOf(cushion.variants[0])];
    await step(1, page, async () => {
      await page.goto(`${shop}/product/${mug.id}?variant=${mug.variants[0]}`);
      await page.getByRole('button', { name: 'Tăng số lượng' }).click();
      await page.getByRole('button', { name: 'Thêm vào giỏ' }).first().click();
      await page.goto(`${shop}/product/${cushion.id}?variant=${cushion.variants[0]}`);
      await page.getByRole('button', { name: 'Thêm vào giỏ' }).first().click();
      await page.goto(`${shop}/cart`);
      await summary.getByLabel('Mã giảm giá').fill('CHAOBAN10');
      await summary.getByRole('button', { name: 'Áp dụng' }).click();
      await expect(summary).toContainText('68,00 $');
      return { at: page.getByRole('button', { name: 'Thanh toán', exact: true }), saw: 'Tổng cộng 68,00 $' };
    });
    let pay;
    await step(2, page, async () => {
      await page.getByRole('button', { name: 'Thanh toán', exact: true }).click();
      pay = await payWithTestCard(page, 'thuha.nguyen@example.com', '4000000000000002');
      await expect(page.locator('body')).toContainText('68,00');
      await expect(page.locator('body')).toContainText('Cốc gốm men xanh 300 ml');
      return { at: page.getByText(/68,00/).first(), saw: 'Trang Stripe tiếng Việt, có 2 cốc, 1 gối, mã CHAOBAN10 và tổng 68,00 US$' };
    });
    const { id } = await db.order.findFirst({ where: { storeId: ids.shop }, orderBy: { createdAt: 'desc' } });
    await step(3, owner, async () => {
      await owner.goto(`${adminUrl}/${ids.shop}/orders/${id}`);
      const badge = owner.locator('main').getByText('Chờ thanh toán', { exact: true });
      await badge.first().waitFor();
      const now = [await stockOf(mug.variants[0]), await stockOf(cushion.variants[0])];
      expect(now).toEqual([before[0] - 2, before[1] - 1]);
      return { at: badge, saw: `Đơn Chờ thanh toán. Tồn kho cốc ${before[0]} → ${now[0]}, gối ${before[1]} → ${now[1]}` };
    });
    await step(4, page, async () => {
      await pay();
      const form = page.frameLocator('iframe[src*="elements-inner-habanero"]').first();
      const error = form.getByText(/bị từ chối|declined/i).or(page.getByText(/bị từ chối|declined/i)).first();
      await error.waitFor({ timeout: 40_000 });
      expect((await db.order.findUnique({ where: { id } })).isPaid).toBe(false);
      return { at: error, saw: 'Stripe báo thẻ bị từ chối. Đơn trong database vẫn chưa thanh toán' };
    });
    await step(5, page, async () => {
      await pay('4242424242424242');
      await page.waitForURL(/localhost:3202/, { timeout: 60_000 });
      const notice = page.getByRole('status').filter({ hasText: 'Thanh toán thành công' });
      await notice.waitFor({ timeout: 30_000 });
      await page.getByRole('link', { name: 'Theo dõi đơn hàng' }).waitFor();
      await expect(page.getByRole('banner')).not.toContainText(/Giỏ hàng\s*[1-9]/);
      return { at: notice, saw: 'Trang giỏ báo “Thanh toán thành công”, liệt kê hai món đã mua và giỏ đã trống' };
    });
    await step(6, owner, async () => {
      await owner.reload();
      const customer = owner.locator('main section', { hasText: 'thuha.nguyen@example.com' }).last();
      await customer.waitFor();
      const order = await db.order.findUnique({ where: { id }, include: { checkout: true } });
      expect(order).toMatchObject({ isPaid: true, customerName: 'Nguyễn Thu Hà' });
      expect(order.checkout).toMatchObject({ state: 'PAID', amount: 6800, shippingAmount: 500, discountAmount: 700, discountCode: 'CHAOBAN10' });
      memory.set({ order: id, token: order.trackingToken });
      return { at: customer, saw: 'Đơn Chờ gửi hàng của Nguyễn Thu Hà, tổng 68,00 $, giảm 7,00 $, phí 5,00 $', block: 'nearest' };
    });
    const inbox = await as();
    await step(7, inbox, async () => {
      const message = await mailTo('thuha.nguyen@example.com', 'đã nhận đơn');
      await showMail(inbox, message);
      await expect(inbox.locator('body')).toContainText('68,00 $');
      return { at: inbox.getByRole('heading'), saw: `Email “${message.subject}”, tổng cộng 68,00 $` };
    });
    await step(8, owner, async () => {
      const other = await as();
      const start = await stockOf(basket.variants[0]);
      await other.goto(`${shop}/product/${basket.id}?variant=${basket.variants[0]}`);
      await other.getByRole('button', { name: 'Thêm vào giỏ' }).first().click();
      await other.goto(`${shop}/cart`);
      await other.getByRole('button', { name: 'Thanh toán', exact: true }).click();
      await other.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 });
      const held = await stockOf(basket.variants[0]);
      expect(held).toBe(start - 1);
      const open = await db.order.findFirst({ where: { storeId: ids.shop }, orderBy: { createdAt: 'desc' }, include: { checkout: true } });
      // Stripe closes a session by itself after 35 minutes. This asks for the same thing now.
      await stripe.checkout.sessions.expire(open.checkout.stripeSessionId);
      await expect.poll(() => stockOf(basket.variants[0]), { timeout: 30_000 }).toBe(start);
      await owner.goto(`${adminUrl}/${ids.shop}/orders/${open.id}`);
      const badge = owner.locator('main').getByText('Đã đóng', { exact: true });
      await badge.first().waitFor();
      return { at: badge, saw: `Tồn kho giỏ mây ${start} → ${held} khi khách mở trang trả tiền, về lại ${start} khi phiên hết hạn` };
    });
  },
});
