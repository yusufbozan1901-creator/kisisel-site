import type { Metadata } from 'next';
import { Container } from '@/components/ui/container';
import { BlogListClient } from '@/components/sections/blog-list-client';
import { getAllPosts } from '@/lib/posts';
import { SITE_CONFIG } from '@/config/site';

export const metadata: Metadata = {
  title: 'Yazılar',
  description: 'Yusuf Bozan — Kişisel notlar, yazılar ve düşünceler.',
  openGraph: {
    title: `Yazılar | ${SITE_CONFIG.name}`,
    description: 'Yusuf Bozan — Kişisel notlar, yazılar ve düşünceler.',
    url: `${SITE_CONFIG.url}/blog`,
    type: 'website',
    images: [
      {
        url: SITE_CONFIG.ogImage,
        width: 1200,
        height: 630,
        alt: `Yazılar | ${SITE_CONFIG.name}`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `Yazılar | ${SITE_CONFIG.name}`,
    description: 'Yusuf Bozan — Kişisel notlar, yazılar ve düşünceler.',
    images: [SITE_CONFIG.ogImage],
  },
};

export default function BlogPage() {
  const posts = getAllPosts();

  return (
    <Container className="pb-16 pt-6 sm:pt-8">
      <h1 className="sr-only">Yazılar</h1>
      <BlogListClient posts={posts} />
    </Container>
  );
}
