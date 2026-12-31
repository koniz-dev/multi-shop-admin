import Link from 'next/link';

import { Brand } from '@/components/brand';
import { HeaderActions } from '@/components/header-actions';

export function SimpleHeader() {
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="rounded-md"><Brand /></Link>
        <div className="flex items-center gap-1"><HeaderActions /></div>
      </div>
    </header>
  );
}
