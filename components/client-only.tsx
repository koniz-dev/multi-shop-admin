'use client';

import { type ReactNode, useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * Clerk's components render nothing on the server, but render at once in the browser if Clerk
 * loaded before React reached them. Waiting for hydration keeps the two sides the same.
 */
export function ClientOnly({ children }: { children: ReactNode }) {
  return useSyncExternalStore(subscribe, () => true, () => false) ? children : null;
}
