import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { PrismaClient } from '@prisma/client';

import { databaseTarget, inspectPilotShop, parseManifest, pilotReport, writePilotShop } from './pilot-shops.lib.mjs';

const help = `Usage: npm run pilot:shops -- <backfill|verify|rollout|rollback> --manifest <file> --target <hosts/db> [--shop <storeId>] [--apply] [--backup-ref <ref>]

Reads the connection only from PILOT_DATABASE_URL. Backfill, rollout and rollback are dry runs unless --apply is set.
Rollout and rollback require --shop. Backfill --apply requires a snapshot or backup reference.
Verify is read-only and reports the current route, canonical storeId, owner workspace and related record counts.`;

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      manifest: { type: 'string' },
      target: { type: 'string' },
      shop: { type: 'string' },
      apply: { type: 'boolean', default: false },
      'backup-ref': { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) { console.log(help); return; }

  const [operation] = positionals;
  if (positionals.length !== 1 || !['backfill', 'verify', 'rollout', 'rollback'].includes(operation)
      || !values.manifest || !values.target) throw new Error(help);
  if (operation === 'verify' && values.apply) throw new Error('Verify is read-only.');
  if (['rollout', 'rollback'].includes(operation) && !values.shop) throw new Error('Select exactly one shop with --shop.');
  if (operation === 'backfill' && values.apply && !values['backup-ref']?.trim()) {
    throw new Error('Back up the target database first and pass the reference with --backup-ref.');
  }

  const uri = process.env.PILOT_DATABASE_URL;
  const target = databaseTarget(uri);
  if (target !== values.target) throw new Error('The connection target differs from --target. Nothing was written.');

  let manifest;
  try {
    manifest = JSON.parse(await readFile(values.manifest, 'utf8'));
  } catch {
    throw new Error('Cannot read the manifest as UTF-8 JSON.');
  }
  const entries = parseManifest(manifest);
  const selected = values.shop ? entries.filter((entry) => entry.storeId === values.shop.toLowerCase()) : entries;
  if (!selected.length) throw new Error('The selected shop is not in the manifest.');

  console.log(JSON.stringify({ operation, target, apply: values.apply, shopCount: selected.length }));
  const db = new PrismaClient({ datasourceUrl: uri });
  try {
    // Preflight all selected shops before the first write. Each write rechecks its own plan.
    for (const entry of selected) {
      console.log(JSON.stringify({ phase: 'preflight', ...pilotReport(await inspectPilotShop(db, entry, operation)) }));
    }
    if (values.apply) {
      for (const entry of selected) {
        const result = await writePilotShop(db, entry, operation);
        console.log(JSON.stringify({ phase: 'applied', ...result }));
        const verification = operation === 'rollback' ? 'rollback' : 'verify';
        const report = pilotReport(await inspectPilotShop(db, entry, verification));
        if (report.currentRoute !== result.pilotRoute || report.workspaceId !== result.workspaceId) {
          throw new Error(`Shop ${entry.storeId} changed after the write. Inspect its current state before retrying.`);
        }
        console.log(JSON.stringify({ phase: 'verified', ...report }));
      }
    }
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  if (Array.isArray(error?.issues)) {
    for (const issue of error.issues) console.error(`Invalid manifest field ${issue.path.join('.')}: ${issue.message}`);
  } else if (error?.name?.startsWith('PrismaClient')) {
    console.error(`Pilot stopped: database operation failed (${error.code ?? error.errorCode ?? 'connection/validation'}). Inspect the target database and rerun the dry run.`);
  } else {
    console.error(error.message);
  }
  process.exitCode = 1;
});
