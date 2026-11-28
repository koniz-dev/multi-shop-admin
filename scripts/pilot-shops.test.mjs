import assert from 'node:assert/strict';
import test from 'node:test';

import { databaseTarget, inspectPilotShop, parseManifest, pilotReport, writePilotShop } from './pilot-shops.lib.mjs';

const id = (char) => char.repeat(24);
const alice = 'user_StagingAlice';
const shopA = {
  storeId: id('a'), ownerId: alice, workspaceName: 'Alice workspace',
  slug: 'shop-a', billboardId: id('d'), legacyUrl: 'https://a.example.test',
};
const shopB = { ...shopA, storeId: id('b'), slug: 'shop-b', billboardId: null, legacyUrl: 'https://b.example.test' };

function fixture() {
  const shops = new Map([shopA, shopB].map((entry) => [entry.storeId, {
    id: entry.storeId, userId: entry.ownerId, name: entry.slug, workspaceId: null, status: null,
    products: [{ id: id('7'), price: 123 }],
    orders: [{ id: id('8'), isPaid: true }],
    _count: { products: 1, orders: 1, billboards: entry.billboardId ? 1 : 0, categories: 1 },
  }]));
  const workspaces = new Map();
  const configs = new Map();
  const writes = [];
  let seq = 20;
  const db = {
    $transaction: async (callback) => callback(db),
    store: {
      findUnique: async ({ where }) => shops.has(where.id)
        ? { ...shops.get(where.id), storefront: configs.get(where.id) ?? null }
        : null,
      updateMany: async ({ where, data }) => {
        const current = shops.get(where.id);
        assert.deepEqual(Object.keys(data), ['workspaceId']);
        if (current.userId !== where.userId || current.workspaceId) return { count: 0 };
        writes.push('workspace-assignment');
        Object.assign(current, data);
        return { count: 1 };
      },
      update: async ({ where, data }) => {
        assert.deepEqual(data, { status: 'PUBLISHED' });
        writes.push('published');
        return Object.assign(shops.get(where.id), data);
      },
    },
    workspace: {
      findUnique: async ({ where, select }) => {
        const match = [...workspaces.values()].find((workspace) =>
          where.id ? workspace.id === where.id : workspace.bootstrapKey === where.bootstrapKey);
        return match && { id: match.id, members: match.members.filter((member) =>
          member.userId === select.members.where.userId && member.role === select.members.where.role) };
      },
      create: async ({ data }) => {
        writes.push('workspace-created');
        const item = { ...data, id: (++seq).toString(16).padStart(24, '0'), members: [data.members.create] };
        workspaces.set(item.id, item);
        return item;
      },
    },
    storefrontConfig: {
      findUnique: async ({ where }) => [...configs.values()].find(({ slug }) => slug === where.slug),
      findFirst: async ({ where }) => [...configs.values()].find((config) =>
        config.legacyUrl === where.legacyUrl && config.storeId !== where.storeId.not),
      create: async ({ data }) => { writes.push('storefront-created'); configs.set(data.storeId, { ...data }); },
      update: async ({ where, data }) => {
        assert.deepEqual(Object.keys(data).sort(), ['legacyUrl', 'pilotRoute']);
        writes.push('route-changed');
        return Object.assign(configs.get(where.storeId), data);
      },
    },
    billboard: { findUnique: async ({ where }) => where.id === shopA.billboardId && where.storeId === shopA.storeId ? { id: where.id } : null },
  };
  return { db, shops, workspaces, configs, writes };
}

test('validates the manifest and derives a target without connection credentials', () => {
  assert.equal(databaseTarget('mongodb+srv://account:p%40ss@cluster.test/pilot?retryWrites=true'), 'cluster.test/pilot');
  assert.equal(databaseTarget('mongodb://one:27017,two:27018/pilot'), 'one:27017,two:27018/pilot');
  assert.throws(() => databaseTarget('mongodb://pass@example.test/'), /explicit database/);
  assert.deepEqual(parseManifest([shopA, shopB]), [shopA, shopB]);
  assert.throws(() => parseManifest([shopA, { ...shopB, slug: shopA.slug }]), /Duplicate slug/);
  assert.throws(() => parseManifest([shopA, { ...shopB, legacyUrl: 'https://a.example.test/' }]), /Duplicate legacyUrl/);
  assert.throws(() => parseManifest([{ ...shopA, legacyUrl: 'https://legacy.test/s/other' }]));
});

test('dry run writes nothing and repeat backfill preserves IDs/data and shares the legacy workspace', async () => {
  const { db, shops, workspaces, configs, writes } = fixture();
  const data = structuredClone([...shops.values()].map((shop) => [shop.id, shop.products, shop.orders, shop._count]));
  const prospective = pilotReport(await inspectPilotShop(db, shopA, 'backfill'));
  assert.equal(prospective.desiredRoute, 'LEGACY');
  assert.equal(prospective.workspaceWillBeCreated, true);
  assert.deepEqual(writes, []);

  await writePilotShop(db, shopA, 'backfill');
  await writePilotShop(db, shopB, 'backfill');
  const beforeRetry = [...writes];
  await writePilotShop(db, shopA, 'backfill');
  assert.deepEqual(writes, beforeRetry);
  assert.equal(workspaces.size, 1);
  assert.ok(shops.get(shopA.storeId).workspaceId);
  assert.equal(shops.get(shopA.storeId).workspaceId, shops.get(shopB.storeId).workspaceId);
  assert.equal(shops.get(shopA.storeId).status, null);
  assert.equal(configs.get(shopA.storeId).pilotRoute, 'LEGACY');
  assert.deepEqual([...shops.values()].map((shop) => [shop.id, shop.products, shop.orders, shop._count]), data);
});

test('rollout and rollback affect only the selected shop and preserve memberships and later banner changes', async () => {
  const { db, shops, configs } = fixture();
  await writePilotShop(db, shopA, 'backfill');
  await writePilotShop(db, shopB, 'backfill');
  await writePilotShop(db, shopA, 'rollout');
  const workspaceId = shops.get(shopA.storeId).workspaceId;
  assert.equal(configs.get(shopA.storeId).pilotRoute, 'SLUG');
  assert.equal(shops.get(shopA.storeId).status, 'PUBLISHED');
  configs.get(shopA.storeId).billboardId = null;
  await writePilotShop(db, shopA, 'rollback');
  assert.equal(configs.get(shopA.storeId).pilotRoute, 'LEGACY');
  assert.equal(configs.get(shopA.storeId).billboardId, null);
  assert.equal(shops.get(shopA.storeId).workspaceId, workspaceId);
  assert.equal(shops.get(shopA.storeId).status, 'PUBLISHED');
  assert.equal(shops.get(shopA.storeId).orders[0].isPaid, true);
  assert.equal(configs.get(shopB.storeId).pilotRoute, 'LEGACY');
  assert.equal(shops.get(shopB.storeId).status, null);
  await assert.rejects(() => writePilotShop(db, { ...shopA, legacyUrl: shopB.legacyUrl }, 'rollback'), /does not match/);
});

test('rejects ownership and banner conflicts without moving existing shops', async () => {
  const { db, configs, workspaces, writes } = fixture();
  const foreign = id('f');
  workspaces.set(foreign, { id: foreign, members: [{ userId: 'user_StagingOther', role: 'OWNER' }] });
  await assert.rejects(() => writePilotShop(db, { ...shopA, workspaceId: foreign }, 'backfill'), /not an owner/);
  await assert.rejects(() => writePilotShop(db, { ...shopA, ownerId: 'user_StagingOther' }, 'backfill'), /legacy owner/);
  await assert.rejects(() => writePilotShop(db, { ...shopB, billboardId: shopA.billboardId }, 'backfill'), /Banner/);
  configs.set(shopB.storeId, { slug: shopA.slug, storeId: shopB.storeId });
  await assert.rejects(() => writePilotShop(db, shopA, 'backfill'), /belongs to another shop/);
  configs.set(shopB.storeId, { slug: shopB.slug, storeId: shopB.storeId, legacyUrl: shopA.legacyUrl });
  await assert.rejects(() => writePilotShop(db, shopA, 'backfill'), /legacy destination.*another shop/);
  assert.deepEqual(writes, []);
});

test('a shop with an already published slug keeps serving it when adopted into the pilot', async () => {
  const { db, shops, configs } = fixture();
  shops.get(shopA.storeId).status = 'PUBLISHED';
  configs.set(shopA.storeId, { storeId: shopA.storeId, slug: shopA.slug, billboardId: shopA.billboardId });
  await writePilotShop(db, shopA, 'backfill');
  assert.equal(configs.get(shopA.storeId).pilotRoute, 'SLUG');
  assert.equal(configs.get(shopA.storeId).legacyUrl, shopA.legacyUrl);
});
