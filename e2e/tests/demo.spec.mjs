import { userId } from '../lib/clerk.mjs';
import { db } from '../lib/db.mjs';
import { adminUrl } from '../lib/env.mjs';
import { expect, ids, open, test } from '../lib/fixtures.mjs';

test('a visitor opens the demo, sees everything and changes nothing', async ({ browser }) => {
  test.setTimeout(150_000);
  const order = await db.order.findFirst({ where: { storeId: ids.shop, isPaid: true, customerEmail: { not: null } }, orderBy: { createdAt: 'desc' } });
  const real = { customerName: 'Real Visitor', customerEmail: 'real.visitor@company.test', phone: '+14155550123', address: '1 Private Road' };
  await db.order.update({ where: { id: order.id }, data: { ...real, searchText: 'real visitor real.visitor@company.test' } });
  const outside = await db.store.create({ data: { name: 'Someone else', userId: 'user_other', status: 'PUBLISHED' } });

  const context = await open(browser, { user: null, lang: 'en' });
  const page = await context.newPage();
  await page.goto(`${adminUrl}/sign-in`);
  await page.getByRole('button', { name: 'View the demo shop' }).click();
  await page.waitForURL(/\/[a-f\d]{24}$/, { timeout: 40_000 });
  const base = `${adminUrl}/${ids.shop}`;
  const banner = page.getByText("You're viewing a demo.");

  await page.goto(base);
  await expect(page.getByRole('button', { name: 'Leave demo' })).toBeVisible();
  await expect(page.locator('.cl-userButtonTrigger')).toHaveCount(0);
  const [product, color, discount, billboard, category, size] = await Promise.all(
    ['product', 'color', 'discount', 'billboard', 'category', 'size'].map((name) => db[name].findFirst({ where: { storeId: ids.shop } })));
  const variant = await db.productVariant.findFirst({ where: { productId: product.id } });
  for (const path of ['', '/orders', `/orders/${order.id}`, '/products', `/products/${product.id}`, '/categories', '/billboards', '/sizes', '/colors', '/discounts', '/settings', '/settings/storefront', '/settings/api-keys']) {
    await page.goto(base + path);
    await expect(banner, path).toBeVisible();
    for (const secret of Object.values(real)) expect(await page.content(), path).not.toContain(secret);
  }
  await page.goto(`${base}/orders?q=real.visitor`);
  await expect(page.locator(`a[href$="${order.id}"]`)).toHaveCount(0);

  // The page says so at once.
  await page.goto(`${base}/colors/${color.id}`);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText("This is a demo, so changes aren't saved.")).toBeVisible();

  // The server refuses even when the page is bypassed.
  const api = `${adminUrl}/api/${ids.shop}`;
  const calls = [
    ['PATCH', `${adminUrl}/api/stores/${ids.shop}`, { name: 'Hacked' }], ['DELETE', `${adminUrl}/api/stores/${ids.shop}`],
    ['PATCH', `${adminUrl}/api/stores/${ids.shop}/shipping`, { shippingFee: 0, freeShippingFrom: null }],
    ['PUT', `${adminUrl}/api/stores/${ids.shop}/storefront`, { slug: 'nha-may', billboardId: null, publish: true }],
    ['PATCH', `${api}/colors/${color.id}`, { name: 'Hacked', value: '#000000' }], ['DELETE', `${api}/colors/${color.id}`],
    ['POST', `${api}/colors`, { name: 'Hacked', value: '#000000' }],
    ['DELETE', `${api}/sizes/${size.id}`], ['DELETE', `${api}/categories/${category.id}`], ['DELETE', `${api}/billboards/${billboard.id}`],
    ['DELETE', `${api}/discounts/${discount.id}`], ['DELETE', `${api}/products/${product.id}`], ['DELETE', `${api}/products/${product.id}/variants/${variant.id}`],
    ['PATCH', `${api}/orders/${order.id}`, { fulfillment: 'DELIVERED', carrier: '', trackingCode: '' }],
    ['POST', `${api}/orders/${order.id}/refund`, {}], ['POST', `${api}/orders/${order.id}/email`, {}],
  ];
  const answers = [];
  for (const [method, url, data] of calls) {
    const response = await context.request.fetch(url, { method, data, headers: { Origin: adminUrl } });
    answers.push(`${method} ${url.replace(adminUrl, '')} ${response.status()}`);
  }
  // Changes to the shop itself look it up among the shops you manage, so they answer "not found".
  expect(answers.filter((answer) => !answer.endsWith(answer.includes('/api/stores/') ? ' 404' : ' 403'))).toEqual([]);
  expect(await db.color.findUnique({ where: { id: color.id } })).toEqual(color);
  expect(await db.color.count({ where: { name: 'Hacked' } })).toBe(0);
  expect(await db.product.count({ where: { id: product.id } })).toBe(1);

  // Pages with a loading screen answer 200 before the check ends, so the content decides.
  for (const path of [outside.id, 'platform']) {
    await page.goto(`${adminUrl}/${path}`);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    expect(await page.content()).not.toContain('Someone else');
  }
  await page.goto(`${adminUrl}/requests`);
  await expect(page).toHaveURL(/\/[a-f\d]{24}$/);

  await page.getByRole('button', { name: 'Leave demo' }).click();
  await page.waitForURL(/sign-in/);

  // The button goes away when the account could do more than look.
  const demo = await userId('demo');
  const owned = await db.workspace.create({ data: { name: 'Owned', members: { create: { userId: demo, role: 'OWNER' } } } });
  await page.goto(`${adminUrl}/sign-in`);
  await page.locator('.cl-signIn-root').waitFor();
  await expect(page.getByRole('button', { name: 'View the demo shop' })).toHaveCount(0);
  await db.workspace.delete({ where: { id: owned.id } });
  await db.store.delete({ where: { id: outside.id } });
  await context.close();
});
