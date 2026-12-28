'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/** Keeps the public navigation, footer and install prompt off the admin panel. */
export function HideOnPanel({ children }: { readonly children: ReactNode }) {
  return usePathname().startsWith('/panel') ? null : children;
}
