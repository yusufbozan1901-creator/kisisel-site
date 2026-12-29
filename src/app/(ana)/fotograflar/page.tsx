import type { Metadata } from 'next';
import { PhotoGrid } from '@/components/photos/photo-grid';
import { Container } from '@/components/ui/container';

export const metadata: Metadata = {
  title: 'Fotoğraflar',
  robots: { index: false, follow: false },
};

/** The same empty page for everyone; the photos come after the visitor's sign-in is checked. */
export default function PhotosPage() {
  return (
    <Container className="pb-16 max-sm:px-0 sm:pt-8">
      <h1 className="sr-only">Fotoğraflar</h1>
      <PhotoGrid />
    </Container>
  );
}
