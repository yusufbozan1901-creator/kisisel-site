'use client';

import { usePathname } from 'next/navigation';
import { Analytics } from '@vercel/analytics/react';

/** Visits are counted on the public pages only, never in the panel or the friends' area. */
export function SiteAnalytics() {
  return /^\/(panel|arkadas)(\/|$)/.test(usePathname()) ? null : <Analytics />;
}
