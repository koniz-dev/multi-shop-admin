'use client';

import { createContext, type ReactNode, useContext } from 'react';

const ReadOnlyContext = createContext(false);

/** True in the demo account. The server refuses its changes in any case; this lets the page say so at once. */
export const useReadOnly = () => useContext(ReadOnlyContext);

export function ReadOnlyProvider({ value, children }: { value: boolean; children: ReactNode }) {
  return <ReadOnlyContext value={value}>{children}</ReadOnlyContext>;
}
