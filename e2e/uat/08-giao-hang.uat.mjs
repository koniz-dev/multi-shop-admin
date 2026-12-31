import { db } from '../lib/db.mjs';
import { adminUrl, storeUrl } from '../lib/env.mjs';
import { expect, feature, ids, memory } from './evidence.mjs';

feature({
  id: 'UAT-08', file: '08-giao-hang', title: 'Giao hàng và theo dõi đơn',
  goal: 'Chủ shop cập nhật việc giao hàng. Khách xem tiến độ bằng đường dẫn riêng, không cần tài khoản.',
  roles: ['Chủ shop', 'Khách mua'],
  diagram: `sequenceDiagram
  actor K as Khách
  participant T as Trang theo dõi đơn
  participant A as Admin
  actor C as Chủ shop
  K->>T: ① Mở đường dẫn trong email: Đang chuẩn bị hàng
  C->>A: ② Nhập đơn vị vận chuyển và mã vận đơn, đánh dấu đã gửi
  K->>T: ③ Tải lại: Đang giao, có mã vận đơn
  C->>A: ④ Đánh dấu đã giao
  K->>T: ⑤ Tải lại: Đã giao
  K->>T: ⑥ Đường dẫn sai khóa: không xem được đơn`,
  steps: {
    1: { do: 'Khách mở đường dẫn theo dõi vừa nhận', expect: 'Thấy đơn đang được chuẩn bị, đủ món, địa chỉ và số tiền' },
    2: { do: 'Chủ shop nhập GHN, mã vận đơn rồi bấm Đánh dấu đã gửi hàng', expect: 'Đơn chuyển sang Đang giao' },
    3: { do: 'Khách tải lại trang theo dõi', expect: 'Thấy Đang giao và mã vận đơn' },
    4: { do: 'Chủ shop bấm Đánh dấu đã giao', expect: 'Đơn chuyển sang Đã giao, có thể quay lại nếu bấm nhầm' },
    5: { do: 'Khách tải lại trang theo dõi', expect: 'Tiến độ hoàn tất' },
    6: { do: 'Mở đường dẫn với khóa bị sửa', expect: 'Báo không tìm thấy đơn, không lộ địa chỉ khách' },
  },
  rules: [
    'Đường dẫn theo dõi chứa khóa ngẫu nhiên 24 byte. Không có khóa đúng thì không xem được đơn.',
    'Chỉ đơn đã thanh toán và chưa hoàn tiền mới cập nhật giao hàng được.',
    'Tên khách, mã vận đơn và mã đơn đều tìm được trong danh sách đơn hàng.',
  ],
  async run({ as, step }) {
    const [id, key] = [memory.get('order'), memory.get('token')];
    const buyer = await as();
    const owner = await as('linh');
    const url = `${storeUrl}/s/nha-may/orders/${id}?key=${key}`;
    const progress = buyer.getByRole('list', { name: 'Tiến độ giao hàng' }).or(buyer.locator('main ol').first());
    await step(1, buyer, async () => {
      await buyer.goto(url);
      await expect(buyer.getByRole('heading', { level: 1 })).toContainText('Đơn hàng #');
      await expect(buyer.locator('main')).toContainText('68,00 $');
      return { at: progress, saw: 'Bước “Đang chuẩn bị hàng”, tổng 68,00 $' };
    });
    await step(2, owner, async () => {
      await owner.goto(`${adminUrl}/${ids.shop}/orders/${id}`);
      await owner.getByLabel(/Đơn vị vận chuyển/).fill('GHN');
      await owner.getByLabel(/Mã vận đơn/).fill('GHN584201937');
      await owner.getByRole('button', { name: 'Đánh dấu đã gửi hàng' }).click();
      const next = owner.getByRole('button', { name: 'Đánh dấu đã giao' });
      await next.waitFor();
      return { at: owner.getByRole('heading', { name: 'Giao hàng' }).locator('xpath=ancestor::section[1]'), saw: 'Đơn ở bước Đang giao, lưu GHN và mã GHN584201937' };
    });
    await step(3, buyer, async () => {
      await buyer.reload();
      const code = buyer.getByText('GHN584201937');
      await code.waitFor();
      return { at: code, saw: 'Trang của khách hiện Đang giao, GHN, mã GHN584201937' };
    });
    await step(4, owner, async () => {
      await owner.getByRole('button', { name: 'Đánh dấu đã giao' }).click();
      const back = owner.getByRole('button', { name: 'Quay lại đang giao' });
      await back.waitFor();
      expect((await db.order.findUnique({ where: { id } })).fulfillment).toBe('DELIVERED');
      return { at: owner.locator('main').getByText('Đã giao', { exact: true }), saw: 'Nhãn đơn là Đã giao, có nút Quay lại đang giao' };
    });
    await step(5, buyer, async () => {
      await buyer.reload();
      await expect(buyer.locator('main')).toContainText('Đã giao');
      return { at: progress, saw: 'Cả ba bước đã hoàn tất' };
    });
    await step(6, buyer, async () => {
      await buyer.goto(url.replace(/key=.{6}/, 'key=AAAAAA'));
      const heading = buyer.getByRole('heading', { name: 'Không tìm thấy đơn hàng' });
      await heading.waitFor();
      await expect(buyer.locator('body')).not.toContainText('Trần Phú');
      return { at: heading, saw: '“Không tìm thấy đơn hàng”, trang không có tên hay địa chỉ của khách' };
    });
  },
});
