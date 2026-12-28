import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { WorkView } from '@/components/shelf/work-view';
import { SITE_CONFIG } from '@/config/site';
import { getAllShelfItems, getShelfItemBySlug } from '@/lib/shelf';
import { excerpt } from '@/lib/stream';

interface WorkPageProps {
  readonly params: Promise<{ slug: string }>;
}

// Every page is built ahead; other addresses are a 404
export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getAllShelfItems()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: WorkPageProps): Promise<Metadata> {
  const item = await getShelfItemBySlug((await params).slug);
  if (!item) return { title: 'Bulunamadı' };

  const description =
    excerpt(item.content || item.description) || `Yusuf Bozan'ın ${item.title} için puanı ve notları.`;
  return {
    title: item.title,
    description,
    openGraph: {
      title: `${item.title} | ${SITE_CONFIG.name}`,
      description,
      url: `${SITE_CONFIG.url}/rafim/${item.slug}`,
      type: 'article',
      images: [item.poster || SITE_CONFIG.ogImage],
    },
  };
}

export default async function WorkPage({ params }: WorkPageProps) {
  const item = await getShelfItemBySlug((await params).slug);
  if (!item) notFound();

  return <WorkView item={item} />;
}
