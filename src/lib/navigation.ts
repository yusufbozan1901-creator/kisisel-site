import { NAV_ITEMS } from '@/config/site';
import type { NavItem } from '@/types';
import { isMembersEnabled } from './members/db';
import { getAllPosts } from './posts';
import { getAllVideos } from './videos';

/** Menu items; videos and posts join once there is something in them, friends once a database is connected. */
export async function getNavItems(): Promise<NavItem[]> {
  const isEmpty: Record<string, boolean> = {
    '/videolar': (await getAllVideos()).length === 0,
    '/blog': getAllPosts().length === 0,
    '/arkadas': !isMembersEnabled(),
  };
  return NAV_ITEMS.filter((item) => !isEmpty[item.href]);
}
