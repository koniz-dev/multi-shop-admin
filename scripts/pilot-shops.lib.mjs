import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i).transform((id) => id.toLowerCase());
const owner = z.string().regex(/^user_[a-z\d]+$/i);
const slug = z.string().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const legacyUrl = z.string().transform((value, ctx) => {
  try {
    const url = new URL(value);
    const validProtocol = url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost');
    if (validProtocol && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash) {
      return url.origin;
    }
  } catch {
    // Report a validation error without printing the supplied URL.
  }
  ctx.addIssue({ code: 'custom', message: 'Expected a legacy storefront origin (HTTPS or localhost).' });
  return z.NEVER;
});

const entrySchema = z.object({
  storeId: objectId,
  ownerId: owner,
  workspaceId: objectId.optional(),
  workspaceName: z.string().trim().min(2).max(100).optional(),
  slug,
  billboardId: objectId.nullable(),
  legacyUrl,
}).strict().refine(({ workspaceId, workspaceName }) => Boolean(workspaceId) !== Boolean(workspaceName), {
  message: 'Provide exactly one of workspaceId and workspaceName.',
});

export function parseManifest(raw) {
  const entries = z.array(entrySchema).min(1).parse(raw);
  const seen = { storeId: new Set(), slug: new Set(), legacyUrl: new Set() };
  const workspaceNames = new Map();
  for (const entry of entries) {
    for (const field of Object.keys(seen)) {
      if (seen[field].has(entry[field])) throw new Error(`Duplicate ${field} in manifest for shop ${entry.storeId}.`);
      seen[field].add(entry[field]);
    }
    if (!entry.workspaceName) continue;
    const old = workspaceNames.get(entry.ownerId);
    if (old && old !== entry.workspaceName) throw new Error('Use one workspaceName for shops of the same legacy owner.');
    workspaceNames.set(entry.ownerId, entry.workspaceName);
  }
  return entries;
}

export function databaseTarget(uri) {
  const match = /^mongodb(?:\+srv)?:\/\/([^/?#]+)\/([^/?#]+)(?:\?[^#]*)?$/.exec(uri ?? '');
  if (!match) throw new Error('PILOT_DATABASE_URL must be a MongoDB URI with an explicit database.');
  const host = match[1].slice(match[1].lastIndexOf('@') + 1).toLowerCase();
  let database;
  try { database = decodeURIComponent(match[2]); } catch { throw new Error('Invalid MongoDB target database.'); }
  if (!host || !/^[a-z\d_.-]+$/i.test(database)) throw new Error('Invalid MongoDB target host or database.');
  return `${host}/${database}`;
}

const selectStore = {
  id: true, name: true, userId: true, workspaceId: true, status: true,
  storefront: { select: { slug: true, billboardId: true, pilotRoute: true, legacyUrl: true } },
  _count: { select: { products: true, orders: true, billboards: true, categories: true } },
};

class PilotConflict extends Error {}
const verify = (condition, message) => {
  if (!condition) throw new PilotConflict(message);
};

export async function inspectPilotShop(db, entry, operation) {
  const { storeId, ownerId, workspaceId, workspaceName, slug, billboardId, legacyUrl: destination } = entry;
  const store = await db.store.findUnique({ where: { id: storeId }, select: selectStore });
  verify(store, `Shop ${storeId} does not exist.`);
  const config = store.storefront;
  if (operation === 'rollback') {
    verify(config?.pilotRoute && config.slug === slug && config.legacyUrl === destination,
      `Pilot route for shop ${storeId} does not match the manifest.`);
    return { store, workspace: store.workspaceId ? { id: store.workspaceId } : null, desiredRoute: 'LEGACY' };
  }
  verify(store.userId === ownerId, `Shop ${storeId} no longer matches the manifest's legacy owner.`);
  verify(store.status === null || store.status === 'PUBLISHED', `Shop ${storeId} is not a public legacy shop.`);
  verify(!workspaceId || !store.workspaceId || store.workspaceId === workspaceId,
    `Shop ${storeId} is already assigned to a different workspace.`);

  const workspaceKey = `legacy:${ownerId}`;
  const assignedId = store.workspaceId ?? workspaceId;
  const workspace = await db.workspace.findUnique({
    where: assignedId ? { id: assignedId } : { bootstrapKey: workspaceKey },
    select: {
      id: true,
      members: { where: { userId: ownerId, role: 'OWNER' }, take: 1, select: { id: true } },
    },
  });
  verify(!assignedId || workspace, `Workspace for shop ${storeId} does not exist.`);
  verify(!workspace || workspace.members.length, `Legacy owner of shop ${storeId} is not an owner of the target workspace.`);

  verify(!config || config.slug === slug, `Shop ${storeId} already has another slug.`);
  verify(!config || config.billboardId === billboardId, `Shop ${storeId} already uses a different homepage banner.`);
  verify(!config?.legacyUrl || config.legacyUrl === destination, `Shop ${storeId} already has a different legacy destination.`);
  const destinationCollision = await db.storefrontConfig.findFirst({
    where: { legacyUrl: destination, storeId: { not: storeId } },
    select: { storeId: true },
  });
  verify(!destinationCollision, `The legacy destination for shop ${storeId} is already assigned to another shop.`);

  if (billboardId) {
    const banner = await db.billboard.findUnique({ where: { id: billboardId, storeId }, select: { id: true } });
    verify(banner, `Banner for shop ${storeId} does not exist in this shop.`);
  }
  if (!config) {
    const collision = await db.storefrontConfig.findUnique({ where: { slug }, select: { storeId: true } });
    verify(!collision, `Slug ${slug} belongs to another shop.`);
  }

  if (operation !== 'backfill') {
    verify(store.workspaceId && config?.pilotRoute && config.legacyUrl, `Shop ${storeId} has not been prepared by backfill.`);
    verify(config.pilotRoute !== 'SLUG' || store.status === 'PUBLISHED', `Slug rollout for shop ${storeId} is inconsistent.`);
  }

  // Adopting a slug that already serves traffic must preserve that route.
  const route = config?.pilotRoute ?? (config && store.status === 'PUBLISHED' ? 'SLUG' : 'LEGACY');
  const desiredRoute = operation === 'rollout' ? 'SLUG' : route;
  return { store, workspace, workspaceKey, workspaceName, desiredRoute, createWorkspace: operation === 'backfill' && !workspace };
}

export async function writePilotShop(db, entry, operation) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.$transaction(async (tx) => {
        const { store, workspace, workspaceKey, workspaceName, desiredRoute } = await inspectPilotShop(tx, entry, operation);
        const config = store.storefront;
        let target = workspace;
        if (operation === 'backfill') {
          target ??= await tx.workspace.create({
            data: { bootstrapKey: workspaceKey, name: workspaceName,
              members: { create: { userId: store.userId, role: 'OWNER' } } },
            select: { id: true },
          });
          if (!store.workspaceId) {
            const attached = await tx.store.updateMany({
              where: { id: store.id, userId: store.userId,
                OR: [{ workspaceId: null }, { workspaceId: { isSet: false } }] },
              data: { workspaceId: target.id },
            });
            verify(attached.count === 1, `Shop ${store.id} changed while assigning its workspace.`);
          }
        }

        if (operation === 'rollout' && store.status !== 'PUBLISHED') {
          await tx.store.update({ where: { id: store.id }, data: { status: 'PUBLISHED' } });
        }
        if (!config) {
          await tx.storefrontConfig.create({
            data: { storeId: store.id, slug: entry.slug, billboardId: entry.billboardId,
              pilotRoute: desiredRoute, legacyUrl: entry.legacyUrl },
          });
        } else if (config.pilotRoute !== desiredRoute || !config.legacyUrl) {
          await tx.storefrontConfig.update({
            where: { storeId: store.id, slug: entry.slug },
            data: { pilotRoute: desiredRoute, legacyUrl: entry.legacyUrl },
          });
        }
        return { storeId: store.id, workspaceId: target?.id ?? null, pilotRoute: desiredRoute };
      });
    } catch (error) {
      if (!['P2034', 'P2002'].includes(error?.code) || attempt >= 3) throw error;
    }
  }
}

export function pilotReport(plan) {
  return {
    storeId: plan.store.id,
    workspaceId: plan.store.workspaceId,
    targetWorkspaceId: plan.workspace?.id ?? null,
    workspaceWillBeCreated: plan.createWorkspace ?? false,
    status: plan.store.status,
    currentRoute: plan.store.storefront?.pilotRoute ?? null,
    desiredRoute: plan.desiredRoute,
    counts: plan.store._count,
  };
}
