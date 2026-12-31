// How fast pages feel on a mid-range phone with a slow 4G connection (the profile Lighthouse uses).
import { adminUrl, storeUrl } from '../lib/env.mjs';
import { expect, ids, open, test } from '../lib/fixtures.mjs';

const shop = `${storeUrl}/s/nha-may`;
const pages = [
  ['store-home', () => shop], ['store-category', () => `${shop}/category/${ids.category}`], ['store-product', () => `${shop}/product/${ids.product}`],
  ['store-search', () => `${storeUrl}/s/kho-ao/search`], ['store-cart', () => `${shop}/cart`],
  ['admin-overview', () => `${adminUrl}/${ids.shop}`, 'owner'], ['admin-orders', () => `${adminUrl}/${ids.shop}/orders`, 'owner'], ['admin-products', () => `${adminUrl}/${ids.shop}/products`, 'owner'],
];

for (const [name, url, user] of pages) {
  test(name, async ({ browser }) => {
    const context = await open(browser, { user, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const network = await context.newCDPSession(page);
    await network.send('Network.enable');
    await network.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await network.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const size = { script: 0, image: 0, font: 0, all: 0 };
    const types = {};
    network.on('Network.responseReceived', ({ requestId, type }) => { types[requestId] = type.toLowerCase(); });
    network.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
      size.all += encodedDataLength;
      if (types[requestId] in size) size[types[requestId]] += encodedDataLength;
    });
    await page.addInitScript(() => {
      window.speed = { lcp: 0, cls: 0, blocked: 0 };
      new PerformanceObserver((list) => { for (const e of list.getEntries()) { speed.lcp = e.startTime; speed.what = `${e.element?.tagName} ${(e.url || e.element?.innerText || '').slice(-60)}`; } }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) speed.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((list) => { for (const e of list.getEntries()) speed.blocked += e.duration - 50; }).observe({ type: 'longtask', buffered: true });
    });
    await page.goto(url(), { waitUntil: 'load' });
    await page.waitForTimeout(2_500);
    const result = await page.evaluate(() => ({
      ...speed,
      firstByte: performance.getEntriesByType('navigation')[0].responseStart,
      firstPaint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
    }));
    const kb = Object.fromEntries(Object.entries(size).map(([key, value]) => [key, Math.round(value / 1024)]));
    console.log(`SPEED ${name}: first byte ${Math.round(result.firstByte)} ms, first paint ${Math.round(result.firstPaint)} ms, largest ${Math.round(result.lcp)} ms (${result.what}), shift ${result.cls.toFixed(3)}, blocked ${Math.round(result.blocked)} ms, KB ${JSON.stringify(kb)}`);
    await context.close();
    expect(result.cls).toBeLessThan(0.1);
    // The cart is kept in the browser, so its content waits for the scripts. Until then the page shows its outline.
    expect(result.lcp).toBeLessThan(name === 'store-cart' ? 3_000 : 2_500);
  });
}
