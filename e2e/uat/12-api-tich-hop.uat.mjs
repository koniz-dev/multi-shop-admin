import { db } from '../lib/db.mjs';
import { adminUrl } from '../lib/env.mjs';
import { expect, feature, ids } from './evidence.mjs';

const escape = (text) => text.replace(/[&<>]/g, (char) => `&#${char.charCodeAt(0)};`);
/** Shows a real request and its answer. */
async function showCall(page, title, url, status, body) {
  await page.setContent(`<body style="margin:0;background:#f3f5f9;font:16px/1.6 'Segoe UI',Arial;color:#17191f"><main style="padding:40px 56px">
    <h1 style="font-size:22px;margin:0 0 18px">${title}</h1>
    <pre style="margin:0;padding:18px 22px;border-radius:12px 12px 0 0;background:#1d2433;color:#e7ecf6;font:15px/1.6 Consolas,monospace;white-space:pre-wrap;word-break:break-all">GET ${escape(url)}
Authorization: Bearer ec_••••••••</pre>
    <pre id="answer" style="margin:0;padding:18px 22px;border-radius:0 0 12px 12px;background:#fff;border:1px solid #dfe3eb;font:14px/1.6 Consolas,monospace;white-space:pre-wrap"><b>HTTP ${status}</b>\n${escape(body)}</pre></main>`);
  return page.locator('#answer');
}

feature({
  id: 'UAT-12', file: '12-api-tich-hop', title: 'Tích hợp API',
  goal: 'Phần mềm bên ngoài, ví dụ quản lý kho, đọc được hàng hóa bằng key có giới hạn quyền và thời hạn.',
  roles: ['Quản trị viên nền tảng', 'Chủ shop', 'Hệ thống tích hợp'],
  diagram: `sequenceDiagram
  autonumber
  actor P as Quản trị viên
  actor C as Chủ shop
  participant A as Admin
  participant K as Phần mềm kho
  P->>A: Cấp quyền đọc hàng hóa trong 90 ngày
  C->>A: Phát hành key, key bí mật chỉ hiện một lần
  K->>A: Gọi API kèm key, nhận danh sách sản phẩm
  K->>A: Gọi API của shop khác, bị từ chối 403
  C->>A: Thu hồi quyền
  K->>A: Gọi lại bằng key cũ, bị từ chối 403
  P->>A: Xem nhật ký thao tác`,
  steps: {
    1: { do: 'Quản trị viên cấp quyền catalog:read cho “Phần mềm kho KiotSync”', expect: 'Quyền được tạo, chưa có key' },
    2: { do: 'Chủ shop bấm Phát hành key', expect: 'Key hiện đúng một lần, database chỉ lưu bản băm' },
    3: { do: 'Gọi API hàng hóa bằng key', expect: 'Trả mã 200 và danh sách sản phẩm đang bán' },
    4: { do: 'Dùng key đó cho một shop khác', expect: 'Trả mã 403' },
    5: { do: 'Chủ shop thu hồi quyền', expect: 'Trạng thái Đã thu hồi' },
    6: { do: 'Gọi lại API bằng key cũ', expect: 'Trả mã 403 ngay' },
    7: { do: 'Quản trị viên xem nhật ký API key', expect: 'Có đủ cấp quyền, phát hành và thu hồi' },
  },
  rules: [
    'Database chỉ lưu bản băm SHA-256 của key. Mất key thì phải đổi key mới.',
    'Khi đổi key, key cũ còn dùng được tối đa 15 phút để hệ thống bên ngoài kịp cập nhật.',
    'Key trong ảnh được che khi chụp. “KiotSync” là tên giả định.',
  ],
  async run({ as, step }) {
    const admin = await as('nam');
    const owner = await as('linh');
    const system = await as();
    const label = 'Phần mềm kho KiotSync';
    const url = `${adminUrl}/api/integrations/${ids.shop}/catalog`;
    const call = async (address, key) => {
      const response = await fetch(address, { headers: { authorization: `Bearer ${key}` } });
      return { status: response.status, text: await response.text() };
    };
    const card = (page) => page.locator('main li', { hasText: label }).first();
    await step(1, admin, async () => {
      await admin.goto(`${adminUrl}/platform/shops/${ids.shop}`);
      await admin.locator('input[name=label]').fill(label);
      await admin.getByRole('checkbox', { name: /Đọc hàng hóa/ }).check();
      await admin.getByRole('button', { name: 'Cấp quyền' }).click();
      await expect(card(admin)).toContainText('Chưa phát hành key');
      return { at: card(admin), saw: 'Quyền catalog:read, trạng thái Chưa phát hành key' };
    });
    let key;
    await step(2, owner, async () => {
      await owner.goto(`${adminUrl}/${ids.shop}/settings/api-keys`);
      await card(owner).getByRole('button', { name: 'Phát hành key' }).click();
      const title = owner.getByText('Key bí mật, chỉ hiện một lần');
      await title.waitFor();
      const secret = owner.locator('main').getByText(/ec_[a-f\d]{24}\.[\w-]{43}/).first();
      const field = owner.locator('main input[value^="ec_"]').first();
      const shown = await secret.count() ? secret : field;
      key = (await shown.evaluate((element) => element.value || element.textContent)).match(/ec_[a-f\d]{24}\.[\w-]{43}/)[0];
      const saved = await db.apiCredential.findFirst({ orderBy: { createdAt: 'desc' } });
      expect(JSON.stringify(saved)).not.toContain(key.split('.')[1]);
      return { at: title, saw: 'Key hiện một lần. Database chỉ có bản băm, không có key', hide: shown };
    });
    await step(3, system, async () => {
      const { status, text } = await call(url, key);
      expect(status).toBe(200);
      const { products } = JSON.parse(text);
      expect(products.length).toBe(await db.product.count({ where: { storeId: ids.shop, status: 'active' } }));
      const { name, category, variants } = products[0];
      const sample = { products: [{ name, category: category.name, variants: variants.map(({ price, stock, color, size }) => ({ price, stock, color: color.name, size: size.label })) }, `… ${products.length - 1} sản phẩm khác`] };
      return { at: await showCall(system, 'Phần mềm kho đọc hàng hóa (kết quả rút gọn)', url, status, JSON.stringify(sample, null, 2)), saw: `Mã 200, ${products.length} sản phẩm, bằng số sản phẩm đang bán trong database` };
    });
    await step(4, system, async () => {
      const other = await db.store.findFirst({ where: { id: { not: ids.shop } } });
      const address = `${adminUrl}/api/integrations/${other?.id ?? '0'.repeat(24)}/catalog`;
      const { status, text } = await call(address, key);
      expect(status).toBe(403);
      return { at: await showCall(system, 'Dùng key của Nhà Mây cho shop khác', address, status, text), saw: 'Mã 403, không có dữ liệu' };
    });
    await step(5, owner, async () => {
      await owner.reload();
      await card(owner).getByRole('button', { name: 'Thu hồi' }).click();
      await owner.getByRole('dialog').getByRole('button', { name: 'Thu hồi' }).click();
      await expect(card(owner)).toContainText('Đã thu hồi');
      return { at: card(owner), saw: 'Tích hợp ở trạng thái Đã thu hồi' };
    });
    await step(6, system, async () => {
      const { status, text } = await call(url, key);
      expect(status).toBe(403);
      return { at: await showCall(system, 'Gọi lại sau khi thu hồi', url, status, text), saw: 'Mã 403 ngay sau khi thu hồi' };
    });
    await step(7, admin, async () => {
      await admin.reload();
      const log = admin.getByRole('heading', { name: 'Nhật ký API key' }).locator('xpath=ancestor::section[1]');
      for (const event of ['Cấp quyền', 'Phát hành key', 'Thu hồi']) await expect(log).toContainText(`${event} · ${label}`);
      return { at: log, saw: 'Nhật ký có Cấp quyền, Phát hành key và Thu hồi, kèm thời gian và người làm' };
    });
  },
});
