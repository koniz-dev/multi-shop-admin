// Test accounts in the Clerk Development instance. Addresses with +clerk_test receive no email and accept the code 424242.
import { adminUrl } from './env.mjs';

const users = {
  owner: { email: 'e2e-owner+clerk_test@example.com', first_name: 'Hà', last_name: 'Nguyễn' },
  // The people in the UAT screenshots.
  linh: { email: 'linh.pham+clerk_test@example.com', first_name: 'Linh', last_name: 'Phạm' },
  thu: { email: 'thu.tran+clerk_test@example.com', first_name: 'Thư', last_name: 'Trần' },
  nam: { email: 'nam.nguyen+clerk_test@example.com', first_name: 'Nam', last_name: 'Nguyễn' },
  demo: { email: 'demo+clerk_test@example.com', first_name: 'Demo', last_name: 'Visitor' },
  platform: { email: 'e2e-platform+clerk_test@example.com', first_name: 'Minh', last_name: 'Trần' },
};
const headers = { Authorization: `Bearer ${process.env.CLERK_SECRET_KEY}`, 'Content-Type': 'application/json' };

async function clerk(path, body, tries = 3) {
  let response;
  try {
    response = await fetch(`https://api.clerk.com/v1/${path}`, { headers, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}) });
  } catch (error) {
    // No connection. An answer, good or bad, is never asked for twice.
    if (tries <= 1) throw error;
    return clerk(path, body, tries - 1);
  }
  if (!response.ok) throw new Error(`Clerk ${path.split('?')[0]} answered ${response.status}`);
  return response.json();
}

export const emailOf = (name) => users[name].email;

export async function userId(name) {
  const { email, ...rest } = users[name];
  const find = async () => (await clerk(`users?email_address=${encodeURIComponent(email)}`))[0]?.id;
  return await find()
    // Another process may have just created the account.
    ?? await clerk('users', { email_address: [email], skip_password_requirement: true, ...rest }).then(({ id }) => id, async (error) => {
      const id = await find();
      if (!id) throw error;
      return id;
    });
}

const frontendApi = Buffer.from(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.split('_')[2], 'base64').toString().replace('$', '');

let token;
/** Clerk's official testing token, which skips its bot check. */
export async function allowClerk(context) {
  token ??= (await clerk('testing_tokens', {})).token;
  await context.route((url) => url.host === frontendApi && url.pathname.startsWith('/v1/'), async (route) => {
    const url = new URL(route.request().url());
    url.searchParams.set('__clerk_testing_token', token);
    await route.continue({ url: url.href });
  });
}

export async function signIn(browser, name, path) {
  await userId(name);
  const context = await browser.newContext();
  await allowClerk(context);
  const page = await context.newPage();
  await page.goto(`${adminUrl}/sign-in`);
  await page.waitForFunction(() => window.Clerk?.loaded);
  await page.evaluate(async (email) => {
    const attempt = await window.Clerk.client.signIn.create({ identifier: email });
    const factor = attempt.supportedFirstFactors.find(({ strategy }) => strategy === 'email_code');
    await attempt.prepareFirstFactor({ strategy: 'email_code', emailAddressId: factor.emailAddressId });
    const done = await attempt.attemptFirstFactor({ strategy: 'email_code', code: '424242' });
    await window.Clerk.setActive({ session: done.createdSessionId });
  }, users[name].email);
  await page.waitForTimeout(800);
  await context.storageState({ path });
  await context.close();
}
