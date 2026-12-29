import { NAV_ITEMS } from '@/config/site';
import type { NavItem } from '@/types';
import { isPhotosEnabled } from './friends/photos';
import { getAllPosts } from './posts';
import { getAllVideos } from './videos';

export interface Tab extends NavItem {
  readonly isEmpty: boolean;
}

/** The tabs of the main page. Empty ones are not shown; photos have a tab once a store for them is connected. */
export async function getTabs(): Promise<Tab[]> {
  const isEmpty: Record<string, boolean> = {
    '/fotograflar': !isPhotosEnabled(),
    '/videolar': (await getAllVideos()).length === 0,
    '/blog': getAllPosts().length === 0,
  };
  return NAV_ITEMS.map((item) => ({ ...item, isEmpty: isEmpty[item.href] ?? false }));
}

export async function getNavItems(): Promise<NavItem[]> {
  return (await getTabs()).filter((tab) => !tab.isEmpty).map(({ title, href }) => ({ title, href }));
}
