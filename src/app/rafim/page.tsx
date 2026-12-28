import type { Metadata } from 'next';
import { PageBand } from '@/components/common/page-band';
import { ShelfGrid } from '@/components/shelf/shelf-grid';
import { Container } from '@/components/ui/container';
import { SITE_CONFIG } from '@/config/site';
import { describeItem, getAllShelfItems, isInProgress } from '@/lib/shelf';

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
    <>
      <PageBand title="Raf" text={DESCRIPTION} />
      <Container className="pb-16 pt-3">
        <ShelfGrid
          items={items.map((item) => ({
            slug: item.slug,
            title: item.title,
            type: item.type,
            poster: item.poster,
            rating: item.rating,
            year: item.year,
            detail: describeItem(item),
            isInProgress: isInProgress(item),
          }))}
        />
      </Container>
    </>
  );
}
