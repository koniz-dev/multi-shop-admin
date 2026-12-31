import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const adminDir = fileURLToPath(new URL('../../', import.meta.url));
// The second name is what the folder was called before the repo was renamed.
const storeDirs = ['multi-shop-storefront', 'ecommerce-store'].map((name) => fileURLToPath(new URL(`../../../${name}/`, import.meta.url)));
export const storeDir = process.env.STORE_DIR ?? storeDirs.find(existsSync) ?? storeDirs[0];
export const resultsDir = fileURLToPath(new URL('../results/', import.meta.url));

export const mongoPort = 27099;
/** Set for the UAT run. The app then delivers its mail to lib/serve.mjs instead of Gmail. */
export const mailPort = process.env.UAT ? 3125 : undefined;
export const adminUrl = 'http://localhost:3100';
export const storeUrl = 'http://localhost:3202';
/** A throwaway database in memory. Tests never touch the one in .env. */
export const databaseUrl = `mongodb://127.0.0.1:${mongoPort}/e2e?replicaSet=testset&directConnection=true`;

if (existsSync(`${adminDir}.env`)) process.loadEnvFile(`${adminDir}.env`);
process.env.DATABASE_URL = databaseUrl;
for (const [name, prefix] of [['CLERK_SECRET_KEY', 'sk_test_'], ['STRIPE_API_KEY', 'sk_test_'], ['NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', 'pk_test_']]) {
  if (!process.env[name]?.startsWith(prefix)) throw new Error(`${name} must be a test key (${prefix}…) in Admin's .env`);
}

export const adminRequire = createRequire(`${adminDir}package.json`);
export const mailDir = `${resultsDir}mail/`;
export const seedFile = `${resultsDir}seed.json`;
export const stateFile = (user) => `${resultsDir}state-${user}.json`;
