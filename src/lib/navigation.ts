import { NAV_ITEMS } from '@/config/site';
import type { NavItem } from '@/types';
import { getAllPosts } from './posts';
import { getAllVideos } from './videos';

/** Menu items; videos and posts join once there is something in them. */
export async function getNavItems(): Promise<NavItem[]> {
  const isEmpty: Record<string, boolean> = {
    '/videolar': (await getAllVideos()).length === 0,
    '/blog': getAllPosts().length === 0,
  };
  return NAV_ITEMS.filter((item) => !isEmpty[item.href]);
}
