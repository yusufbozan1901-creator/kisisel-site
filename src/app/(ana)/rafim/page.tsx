import type { Metadata } from 'next';
import { ShelfGrid } from '@/components/shelf/shelf-grid';
import { Container } from '@/components/ui/container';
import { SITE_CONFIG } from '@/config/site';
import { getAllShelfItems, toShelfCard } from '@/lib/shelf';

const DESCRIPTION = 'İzlediğim filmler ve diziler, okuduğum kitaplar.';

export const metadata: Metadata = {
  title: 'Raf',
  description: DESCRIPTION,
  openGraph: {
    title: `Raf | ${SITE_CONFIG.name}`,
    description: DESCRIPTION,
    url: `${SITE_CONFIG.url}/rafim`,
    type: 'website',
    images: [SITE_CONFIG.ogImage],
  },
};

export default async function RafimPage() {
  const items = await getAllShelfItems();

  return (
    <Container className="pb-16 pt-6 sm:pt-8">
      <h1 className="sr-only">Raf</h1>
      <ShelfGrid items={items.map((item) => toShelfCard(item))} />
    </Container>
  );
}
