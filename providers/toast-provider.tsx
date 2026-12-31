'use client';

import { Toaster } from 'react-hot-toast';

export const ToastProvider = () => (
  <Toaster
    toastOptions={{
      duration: 4500,
      style: {
        background: 'var(--popover)',
        color: 'var(--popover-foreground)',
        border: '1px solid var(--border)',
        fontSize: '0.875rem',
        maxWidth: '26rem',
      },
    }}
  />
);
