// Every page in both languages, on a computer and a phone: layout, wording, console errors and accessibility.
import AxeBuilder from '@axe-core/playwright';

import { adminUrl, resultsDir, storeUrl } from '../lib/env.mjs';
import { expect, ids, open, test } from '../lib/fixtures.mjs';

test.describe.configure({ mode: 'parallel', timeout: 60_000 });

function pages() {
  const s = `/${ids.shop}`;
  const draft = `/${ids.draftShop}`;
  const shop = '/s/nha-may';
  return {
    owner: [adminUrl, 'owner', [
      ['overview', s], ['overview-new', draft], ['products', `${s}/products`], ['product', `${s}/products/${ids.product}`], ['product-new', `${s}/products/new`],
      ['variant', `${s}/products/${ids.product}/variants/${ids.bag}`], ['categories', `${s}/categories`], ['category', `${s}/categories/${ids.category}`],
      ['banners', `${s}/billboards`], ['banner', `${s}/billboards/${ids.banner}`], ['sizes', `${s}/sizes`], ['size', `${s}/sizes/${ids.size}`],
      ['colors', `${s}/colors`], ['color', `${s}/colors/${ids.color}`], ['orders', `${s}/orders`], ['order', `${s}/orders/${ids.reviewOrder}`],
      ['discounts', `${s}/discounts`], ['discount', `${s}/discounts/${ids.discount}`], ['discounts-empty', `${draft}/discounts`],
      ['storefront', `${s}/settings/storefront`], ['settings', `${s}/settings`], ['api-keys', `${s}/settings/api-keys`], ['requests', '/requests'],
      ['not-found', `${s}/orders/${'a'.repeat(24)}`],
    ]],
    platform: [adminUrl, 'platform', [
      ['platform', '/platform'], ['platform-request', `/platform/requests/${ids.request}`], ['platform-shops', '/platform/shops'], ['platform-shop', `/platform/shops/${ids.shop}`],
    ]],
    // null means signed out, with Clerk's bot check off.
    signedOut: [adminUrl, null, [['sign-in', '/sign-in'], ['sign-up', '/sign-up']]],
    store: [storeUrl, undefined, [
      ['store-landing', '/'], ['store-not-found', '/s'], ['store-home', shop], ['store-category', `${shop}/category/${ids.category}`], ['store-search', `${shop}/search?q=da`], ['store-search-none', `${shop}/search?q=zzz`],
      ['store-product', `${shop}/product/${ids.product}`], ['store-cart', `${shop}/cart`], ['store-order-missing', `${shop}/orders/${'a'.repeat(24)}`], ['store-paging', `/s/kho-ao/search?page=2`],
    ]],
  };
}

for (const [lang, width, colorScheme] of [['vi', 1440, 'light'], ['en', 1440, 'dark'], ['vi', 390, 'light'], ['en', 390, 'dark']]) {
  for (const [group, part, parts] of [['owner', 0, 4], ['owner', 1, 4], ['owner', 2, 4], ['owner', 3, 4], ['platform', 0, 1], ['signedOut', 0, 1], ['store', 0, 2], ['store', 1, 2]]) {
    test(`${group} ${part + 1}/${parts} ${lang} ${width} ${colorScheme}`, async ({ browser }) => {
      const [origin, user, all] = pages()[group];
      const list = all.filter((_, index) => index % parts === part);
      const context = await open(browser, { user, lang, viewport: { width, height: 900 }, colorScheme, reducedMotion: 'reduce' });
      const problems = [];
      for (const [name, path] of list) {
        const page = await context.newPage();
        const logs = [];
        page.on('console', (message) => message.type() === 'error' && !/404|development keys/.test(message.text()) && logs.push(message.text().slice(0, 200)));
        page.on('pageerror', (error) => logs.push(error.message.slice(0, 200)));
        await page.goto(origin + path);
        // Clerk draws its own page a moment later.
        await page.locator('h1').first().waitFor().catch(() => {});
        await page.waitForTimeout(700);
        const facts = await page.evaluate(() => ({
          lang: document.documentElement.lang,
          tooWide: document.documentElement.scrollWidth > innerWidth,
          headings: document.querySelectorAll('h1').length,
          rawKeys: document.body.innerText.match(/\b(common|products|orders|refund|discounts|shipping|nav|Cart|Search|Discount|Order)\.[a-zA-Z.]+/g) ?? [],
        }));
        if (facts.lang !== lang) logs.push(`language is ${facts.lang}`);
        if (facts.tooWide) logs.push('wider than the screen');
        if (facts.headings !== 1) logs.push(`${facts.headings} main headings`);
        logs.push(...facts.rawKeys);
        // Clerk's own widgets are outside this project.
        const { violations } = await new AxeBuilder({ page }).exclude('[class*="cl-rootBox"]').exclude('[class*="cl-userButton"]')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
        logs.push(...violations.map(({ id, nodes }) => `${id} ×${nodes.length}: ${nodes[0].target.join(' ')} ${(nodes[0].any[0]?.message ?? '').slice(0, 140)}`));
        await page.screenshot({ path: `${resultsDir}pages/${name}-${lang}-${width}.png`, fullPage: true });
        problems.push(...logs.map((log) => `${name}: ${log}`));
        await page.close();
      }
      await context.close();
      expect(problems).toEqual([]);
    });
  }
}
