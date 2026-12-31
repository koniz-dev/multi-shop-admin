// Lets visitors open the sample shop from the sign-in page: creates a Clerk user that can only read its workspace.
// Usage: node --env-file=.env scripts/demo/account.mjs [--apply]
import { PrismaClient } from '@prisma/client';

import { shop } from './catalog.en.mjs';

const apply = process.argv.includes('--apply');
// +clerk_test addresses receive no mail.
const email = 'demo+clerk_test@example.com';

async function clerk(path, method = 'GET', body) {
  const response = await fetch(`https://api.clerk.com/v1/${path}`, {
    method, headers: { Authorization: `Bearer ${process.env.CLERK_SECRET_KEY}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Clerk ${method} ${path.split('?')[0]} answered ${response.status}`);
  return response.json();
}

const db = new PrismaClient();
try {
  const config = await db.storefrontConfig.findFirst({ where: { slug: shop.slug }, include: { store: { include: { workspace: { include: { stores: true, members: true } } } } } });
  const workspace = config?.store.workspace;
  if (!workspace) throw new Error(`No shop with a workspace uses the address ${shop.slug}`);
  console.log(`Workspace "${workspace.name}" has the shops`, workspace.stores.map(({ name }) => name), 'and', workspace.members.map(({ role }) => role));
  let [user] = await clerk(`users?email_address=${encodeURIComponent(email)}`);
  if (!apply) {
    console.log(`${user ? 'The demo user exists.' : 'The demo user is missing.'} Nothing was changed. Add --apply to give it read access to every shop above.`);
  } else {
    user ??= await clerk('users', 'POST', { email_address: [email], skip_password_requirement: true, first_name: 'Demo', last_name: 'Visitor' });
    // Visitors share this account, so none of them may delete it.
    await clerk(`users/${user.id}`, 'PATCH', { delete_self_enabled: false });
    const key = { workspaceId: workspace.id, userId: user.id };
    await db.workspaceMember.upsert({ where: { workspaceId_userId: key }, create: { ...key, role: 'DEMO' }, update: { role: 'DEMO' } });
    console.log('The demo account is ready.');
  }
} finally {
  await db.$disconnect();
}
