import { photos } from '../../scripts/demo/catalog.mjs';
import { db } from '../lib/db.mjs';
import { adminUrl } from '../lib/env.mjs';
import { expect, feature, memory } from './evidence.mjs';

async function upload(page, button, url, name) {
  const buffer = Buffer.from(await (await fetch(url)).arrayBuffer());
  await page.getByRole('button', { name: button }).click();
  const widget = page.frameLocator('iframe[src*="cloudinary.com"]').first();
  await widget.locator('input[type=file]').first().setInputFiles({ name, mimeType: 'image/jpeg', buffer });
  await page.getByRole('button', { name: 'Gỡ ảnh 1' }).waitFor({ state: 'attached', timeout: 45_000 });
  const done = widget.getByRole('button', { name: 'Xong' });
  if (await done.isVisible().catch(() => false)) await done.click();
  await expect(page.locator('iframe[src*="cloudinary.com"]:visible')).toHaveCount(0, { timeout: 15_000 });
}

feature({
  id: 'UAT-03', file: '03-hang-hoa', title: 'Tạo hàng hóa cho shop mới',
  goal: 'Chủ shop mới tự đưa sản phẩm đầu tiên lên kệ: banner, danh mục, màu, kích cỡ, sản phẩm và phiên bản có giá, ảnh, tồn kho.',
  roles: ['Chủ shop'],
  diagram: `flowchart LR
  S1["① Danh sách việc<br/>cần chuẩn bị"] --> S2["② Banner"]
  S2 --> S3["③ Danh mục"]
  S1 --> S4["④ Kích cỡ và màu"]
  S3 --> S5["⑤ Sản phẩm"]
  S4 --> S6
  S5 --> S6["⑥ Phiên bản:<br/>giá, ảnh, tồn kho"]
  S6 --> V{Hợp lệ?}
  V -- Không --> S7["⑦ Báo lỗi tại từng ô"]
  S7 --> S6
  V -- Có --> S8["⑧ Sản phẩm sẵn sàng bán"]`,
  steps: {
    1: { do: 'Trần Thư mở shop vừa được duyệt', expect: 'Thấy các bước chuẩn bị mở bán, chưa bước nào xong' },
    2: { do: 'Thêm banner: tải ảnh lên và đặt tiêu đề', expect: 'Ảnh lưu trên Cloudinary và hiện trong biểu mẫu' },
    3: { do: 'Tạo danh mục “Cốc & ly” dùng banner đó', expect: 'Danh mục được lưu' },
    4: { do: 'Tạo kích cỡ, sau đó tạo màu bằng mã màu', expect: 'Màu hiện trong danh sách cùng ô màu' },
    5: { do: 'Tạo sản phẩm “Bộ đôi cốc sứ trắng”, đánh dấu nổi bật', expect: 'Lưu xong chuyển sang bước thêm phiên bản' },
    6: { do: 'Chọn màu, kích cỡ, nhập giá, tồn kho, gợi ý SKU và tải ảnh', expect: 'SKU được gợi ý, ảnh hiện trong biểu mẫu' },
    7: { do: 'Sửa giá thành “24,5” rồi lưu', expect: 'Không lưu, báo lỗi ngay dưới ô giá' },
    8: { do: 'Sửa giá thành 24.50 và lưu lại', expect: 'Sản phẩm hiện đúng giá, ảnh và tồn kho' },
  },
  rules: [
    'Mỗi phiên bản là một cặp màu và kích cỡ. Hệ thống không cho tạo hai phiên bản trùng cặp hoặc trùng SKU.',
    'Banner, danh mục, màu và kích cỡ đang được dùng thì không xóa được. Sản phẩm đã có đơn hàng chỉ được chuyển sang Đã lưu trữ.',
    'Tên sản phẩm được lưu kèm bản không dấu để tìm kiếm.',
  ],
  async run({ as, step }) {
    const shopId = memory.get('newShop');
    const shop = `${adminUrl}/${shopId}`;
    const page = await as('thu');
    const submit = () => page.locator('form button[type=submit]').click();
    await step(1, page, async () => {
      await page.goto(shop);
      const progress = page.getByText('Đã xong 0/6 bước.');
      await progress.waitFor();
      return { at: page.locator('section', { has: progress }), saw: 'Trang tổng quan ghi “Đã xong 0/6 bước”', block: 'start' };
    });
    await step(2, page, async () => {
      await page.goto(`${shop}/billboards/new`);
      await page.locator('input[name=label]').fill('Gốm trắng cho bữa sáng');
      await upload(page, 'Tải ảnh lên', photos['banner-thanh-ha'], 'banner.jpg');
      return { at: page.getByRole('heading', { name: 'Xem trước' }).locator('xpath=ancestor::section[1]'), saw: 'Ảnh vừa tải lên và tiêu đề hiện trong khung xem trước', block: 'end' };
    });
    await submit();
    await page.waitForURL(`${shop}/billboards`);
    const choose = async (index, name) => {
      await page.locator('form').getByRole('combobox').nth(index).click();
      await page.getByRole('option', { name, exact: true }).click();
    };
    await step(3, page, async () => {
      await page.goto(`${shop}/categories/new`);
      await page.locator('input[name=name]').fill('Cốc & ly');
      await choose(0, 'Gốm trắng cho bữa sáng');
      await submit();
      await page.waitForURL(`${shop}/categories`);
      const row = page.getByRole('row', { name: /Cốc & ly/ });
      await row.waitFor();
      return { at: row, saw: 'Danh sách danh mục có “Cốc & ly”, dùng đúng banner' };
    });
    await step(4, page, async () => {
      await page.goto(`${shop}/sizes/new`);
      await page.locator('input[name=label]').fill('Bộ 2 chiếc');
      await submit();
      await page.waitForURL(`${shop}/sizes`);
      await page.goto(`${shop}/colors/new`);
      await page.locator('input[name=name]').fill('Trắng sữa');
      await page.locator('input[name=value]:not([type=color])').fill('#f2efe9');
      await submit();
      await page.waitForURL(`${shop}/colors`);
      const row = page.getByRole('row', { name: /Trắng sữa/ });
      await row.waitFor();
      return { at: row, saw: 'Danh sách màu có “Trắng sữa” với mã #f2efe9' };
    });
    await step(5, page, async () => {
      await page.goto(`${shop}/products/new`);
      await page.locator('input[name=name]').fill('Bộ đôi cốc sứ trắng');
      await page.locator('textarea').fill('Sứ trắng tráng men trong, dung tích 320 ml mỗi chiếc.\nXếp chồng được, dùng được trong máy rửa bát.');
      await choose(1, 'Cốc & ly');
      await page.getByRole('checkbox', { name: 'Sản phẩm nổi bật' }).click();
      return { at: page.locator('form'), saw: 'Biểu mẫu đủ tên, mô tả, danh mục, đã chọn nổi bật', block: 'start' };
    });
    await submit();
    await page.waitForURL(/variants\/new/);
    await step(6, page, async () => {
      await choose(0, 'Trắng sữa');
      await choose(1, 'Bộ 2 chiếc');
      await page.locator('input[name=price]').fill('24.50');
      await page.locator('input[name=stock]').fill('30');
      await page.getByRole('button', { name: 'Gợi ý' }).click();
      await expect(page.locator('input[name=sku]')).not.toHaveValue('');
      await upload(page, 'Thêm ảnh', photos['coc-su-doi-1'], 'coc-su-trang.jpg');
      return { at: page.getByRole('button', { name: 'Gợi ý' }).locator('xpath=ancestor::section[1]'), saw: `SKU gợi ý là \`${await page.locator('input[name=sku]').inputValue()}\`, ảnh đã tải lên` };
    });
    await step(7, page, async () => {
      await page.locator('input[name=price]').fill('24,5');
      await submit();
      const error = page.getByText(/Nhập giá dạng 24\.90/);
      await error.waitFor();
      expect(await db.productVariant.count({ where: { product: { storeId: shopId } } })).toBe(0);
      return { at: error, saw: 'Báo “Nhập giá dạng 24.90, dùng dấu chấm cho phần lẻ”. Database chưa có phiên bản nào' };
    });
    await step(8, page, async () => {
      await page.locator('input[name=price]').fill('24.50');
      await submit();
      await page.waitForURL((url) => !url.pathname.includes('/variants/'));
      await page.goto(`${shop}/products`);
      const row = page.getByRole('row', { name: /Bộ đôi cốc sứ trắng/ });
      await expect(row).toContainText('24,50');
      return { at: row, saw: 'Sản phẩm Đang bán, giá 24,50 $, tồn kho 30' };
    });
  },
});
