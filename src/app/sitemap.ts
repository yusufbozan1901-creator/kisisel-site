import type { MetadataRoute } from 'next';
import { SITE_CONFIG } from '@/config/site';
import { getNavItems } from '@/lib/navigation';
import { getAllPosts } from '@/lib/posts';
import { getAllShelfItems } from '@/lib/shelf';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_CONFIG.url;

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/rafim`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/profil`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
  ];

  // Videos and posts only once there are any
  const listPages: MetadataRoute.Sitemap = (await getNavItems())
    .filter(({ href }) => href === '/videolar' || href === '/blog')
    .map(({ href }) => ({ url: `${baseUrl}${href}`, changeFrequency: 'weekly', priority: 0.8 }));

  const shelfPages: MetadataRoute.Sitemap = (await getAllShelfItems()).map((item) => ({
    url: `${baseUrl}/rafim/${item.slug}`,
    changeFrequency: 'monthly',
    priority: 0.7,
  }));

  const posts = getAllPosts();
  const postEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: new Date(post.publishedAt),
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  return [...staticPages, ...listPages, ...shelfPages, ...postEntries];
}
