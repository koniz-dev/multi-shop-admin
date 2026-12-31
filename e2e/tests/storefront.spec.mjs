import { storeUrl } from '../lib/env.mjs';
import { expect, ids, test } from '../lib/fixtures.mjs';

const shop = `${storeUrl}/s/nha-may`;
const cards = (page) => page.locator('main article');

test('search from the header, without accents', async ({ buyer }) => {
  await buyer.goto(shop);
  await expect(buyer.getByRole('link', { name: 'Xem tất cả sản phẩm' })).toBeVisible();
  const field = buyer.getByRole('banner').getByRole('searchbox');
  await field.fill('cap da hoi an');
  await field.press('Enter');
  await buyer.waitForURL(/\/search\?q=/);
  await expect(cards(buyer)).toHaveCount(1);
  await expect(cards(buyer)).toContainText('Cặp da công sở Hội An');
  // A category's name finds everything in it.
  await buyer.goto(`${shop}/search?q=giay`);
  await expect(cards(buyer)).toHaveCount(2);
  // Drafts stay hidden.
  await buyer.goto(`${shop}/search?q=vi+da`);
  await expect(buyer.getByRole('heading', { name: 'Không tìm thấy “vi da”' })).toBeVisible();
  await buyer.goto(`${shop}/search?q=${encodeURIComponent('<script>alert(1)</script>')}`);
  await expect(buyer.getByRole('heading', { level: 1 })).toContainText('<script>');
  await buyer.getByRole('link', { name: 'Xem tất cả sản phẩm' }).click();
  await expect(cards(buyer)).toHaveCount(8);
});

test('filters, sorting and pages', async ({ buyer }) => {
  await buyer.goto(`${storeUrl}/s/kho-ao/category/${ids.bigCategory}`);
  await expect(cards(buyer)).toHaveCount(24);
  await expect(buyer.getByRole('navigation', { name: 'Các trang' })).toContainText('Trang 1/3');
  await buyer.getByRole('link', { name: 'Sau' }).click();
  await expect(buyer.getByRole('navigation', { name: 'Các trang' })).toContainText('Trang 2/3');
  await expect(cards(buyer).first()).toContainText('mẫu 25');
  await buyer.getByRole('complementary').getByRole('checkbox', { name: 'Trắng' }).check();
  await expect(buyer.getByText('30 sản phẩm')).toBeVisible();
  await expect(buyer.getByRole('navigation', { name: 'Các trang' })).toContainText('Trang 1/2');
  await buyer.getByRole('complementary').getByRole('checkbox', { name: 'Chỉ hiện hàng còn' }).check();
  await expect(buyer.getByText('24 sản phẩm')).toBeVisible();
  await buyer.getByLabel('Sắp xếp').selectOption('price-desc');
  await expect(cards(buyer).first()).toContainText('mẫu 58');
  await buyer.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect(buyer.getByText('60 sản phẩm')).toBeVisible();
  // An old link with a colour the shop no longer has, and a page that no longer exists.
  await buyer.goto(`${storeUrl}/s/kho-ao/category/${ids.bigCategory}?color=C%C5%A9&page=99`);
  await expect(buyer.getByRole('navigation', { name: 'Các trang' })).toContainText('Trang 3/3');
});

test('cart: minimum for a code, removing and undoing', async ({ buyer }) => {
  await buyer.goto(`${shop}/product/${ids.watchProduct}?variant=${ids.watch}`);
  await buyer.getByRole('button', { name: 'Thêm vào giỏ' }).first().click();
  await buyer.goto(`${shop}/product/${ids.mugProduct}?variant=${ids.mug}`);
  await buyer.getByRole('button', { name: 'Thêm vào giỏ' }).first().click();
  await buyer.goto(`${shop}/cart`);
  const summary = buyer.getByRole('region', { name: 'Tóm tắt đơn hàng' });
  // 189 + 14.50 is above 200.
  await expect(summary).toContainText('Miễn phí');
  await summary.getByLabel('Mã giảm giá').fill('GIAM20');
  await summary.getByRole('button', { name: 'Áp dụng' }).click();
  // The discount brings the goods below 200, so shipping counts again.
  await expect(summary).toContainText('188,50 $');
  await buyer.getByRole('button', { name: 'Xóa Đồng hồ chronograph dây da khỏi giỏ' }).click();
  await expect(summary).toContainText('Mã này dùng cho đơn từ 100,00 $');
  await expect(summary).toContainText('19,50 $');
  await buyer.getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(summary).toContainText('188,50 $');
  await expect(buyer.getByText('Sản phẩm này không còn bán')).toHaveCount(0);
  await buyer.reload();
  await expect(summary).toContainText('GIAM20');
  await summary.getByRole('button', { name: 'Bỏ mã GIAM20' }).click();
  await expect(summary).toContainText('203,50 $');
});
