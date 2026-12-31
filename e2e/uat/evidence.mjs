// Runs one feature step by step. Each step checks its result first and only then takes the numbered screenshot.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';

import { adminDir, adminRequire, adminUrl, mailDir, resultsDir } from '../lib/env.mjs';
import { ids, open } from '../lib/fixtures.mjs';

const sharp = adminRequire('sharp');
const recordDir = `${resultsDir}uat/`;
const imageDir = `${adminDir}docs/uat/images/`;
export const desktop = { viewport: { width: 1240, height: 775 }, deviceScaleFactor: 1.5 };
export const phone = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

/** A signed-in person, or a buyer when no name is given. */
export const test = base.extend({
  as: async ({ browser }, provide) => {
    const contexts = [];
    await provide(async (user, options = {}) => {
      const context = await open(browser, { user, reducedMotion: 'reduce', colorScheme: 'light', ...desktop, ...options });
      context.setDefaultTimeout(15_000);
      contexts.push(context);
      return context.newPage();
    });
    for (const context of contexts) await context.close();
  },
});
export { expect, ids };

/** What one file learns and a later one needs, such as the order that was just paid. */
const memoryFile = `${recordDir}memory.json`;
export const memory = {
  get: (key) => JSON.parse(readFileSync(memoryFile))[key],
  set: (values) => writeFileSync(memoryFile, JSON.stringify({ ...(existsSync(memoryFile) ? JSON.parse(readFileSync(memoryFile)) : {}), ...values })),
};

/** The newest message the app sent to this address. */
export async function mailTo(address, subject) {
  let found;
  await expect.poll(() => {
    found = readdirSync(mailDir).sort().reverse().map((file) => JSON.parse(readFileSync(mailDir + file)))
      .find((mail) => mail.to === address && mail.subject.includes(subject));
    return !!found;
  }, { timeout: 20_000 }).toBe(true);
  return found;
}
const escape = (text) => text.replace(/[&<>]/g, (char) => `&#${char.charCodeAt(0)};`);
export async function showMail(page, mail) {
  const head = `<div style="background:#fff;border-bottom:1px solid #dfe3eb;padding:16px 28px;font:15px/1.6 'Segoe UI',Arial"><b style="font-size:18px">${escape(mail.subject)}</b><br>
    <span style="color:#5b6270">Từ: ${escape(mail.from)} &nbsp;·&nbsp; Tới: ${escape(mail.to)}</span></div>`;
  await page.setContent(mail.html.replace(/<body([^>]*)>/, `<body$1>${head}`));
}

/** Styles are set from script: Stripe's page does not allow them in markup. */
async function mark(page, target, number) {
  const box = await target.boundingBox();
  if (!box) throw new Error(`Nothing to mark for step ${number}`);
  await page.evaluate(({ box, label }) => {
    const add = (parent, css) => {
      const element = document.createElement('div');
      element.style.cssText = css;
      return parent.appendChild(element);
    };
    const layer = add(document.querySelector('dialog[open]') ?? document.documentElement, 'position:fixed;inset:0;z-index:2147483647;pointer-events:none');
    layer.id = 'uat-mark';
    const left = Math.max(3, box.x - 5);
    const top = Math.max(3, box.y - 5);
    const width = Math.min(innerWidth - 3, box.x + box.width + 5) - left;
    const height = Math.min(innerHeight - 3, box.y + box.height + 5) - top;
    add(layer, `position:absolute;left:${left}px;top:${top}px;width:${width}px;height:${height}px;box-sizing:border-box;border:3px solid #e8590c;border-radius:10px;box-shadow:0 0 0 2px #fff8`);
    // Beside a small target, so the number never covers the words next to it.
    const beside = height < 70 && left + width + 40 < innerWidth;
    const x = beside ? left + width + 6 : Math.max(4, left - 15);
    const y = beside ? top + height / 2 - 15 : Math.max(4, height < 70 ? top - 29 : top - 15);
    add(layer, `position:absolute;left:${x}px;top:${y}px;width:30px;height:30px;border-radius:50%;background:#e8590c;color:#fff;font:700 16px/30px Arial,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff`).textContent = label;
  }, { box, label: String(number) });
}

/**
 * `steps` maps a number on the diagram to { do, expect }. Call `step(number, page, check)` in order.
 * `check` returns { at, saw }: the part of the page to mark, and what was really found.
 */
export function feature(about) {
  test(`${about.id} ${about.title}`, async ({ as }) => {
    const folder = `${imageDir}${about.file}/`;
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    mkdirSync(recordDir, { recursive: true });
    const record = { ...about, run: undefined, at: new Date().toISOString(), results: {} };
    const save = () => writeFileSync(`${recordDir}${about.file}.json`, JSON.stringify(record));
    save();
    const step = async (number, page, check) => {
      if (!about.steps[number]) throw new Error(`${about.id} has no step ${number}`);
      await base.step(`${number}. ${about.steps[number].do}`, async () => {
        const { at, saw, block = 'center', hide } = await check();
        const image = `${String(number).padStart(2, '0')}.webp`;
        if (at) await at.first().evaluate((element, position) => element.scrollIntoView({ block: position, behavior: 'instant' }), block);
        await page.evaluate(() => Promise.all([...document.images].filter((img) => {
          const box = img.getBoundingClientRect();
          return box.bottom > 0 && box.top < innerHeight && !img.complete;
        }).map((img) => new Promise((done) => { img.onload = done; img.onerror = done; setTimeout(done, 5_000); }))));
        // Clerk draws the profile picture last.
        if (page.url().startsWith(adminUrl) && !page.url().includes('/sign-in')) {
          await page.waitForFunction(() => document.querySelector('.cl-userButtonTrigger img')?.complete, null, { timeout: 5_000 }).catch(() => {});
        }
        await page.waitForTimeout(450);
        if (at) await mark(page, at.first(), number);
        const png = await page.screenshot({ mask: hide ? [hide] : [], maskColor: '#c9ced8' });
        await page.evaluate(() => document.getElementById('uat-mark')?.remove());
        await sharp(png).webp({ quality: 86 }).toFile(folder + image);
        record.results[number] = { saw, image, phone: page.viewportSize().width < 600 || undefined };
        save();
      });
    };
    await about.run({ as, step });
    const missing = Object.keys(about.steps).filter((number) => !record.results[number]);
    expect(missing, 'steps without evidence').toEqual([]);
  });
}
