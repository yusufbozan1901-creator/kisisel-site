import Link from 'next/link';
import { PageBand } from '@/components/common/page-band';
import { Container } from '@/components/ui/container';

export default function NotFound() {
  return (
    <>
      <PageBand title="Bu sayfa yok" text="Taşınmış ya da silinmiş olabilir." />
      <Container className="py-9 sm:py-12">
        <Link href="/" className="font-bold text-brand underline underline-offset-4">
          Ana sayfaya dön
        </Link>
      </Container>
    </>
  );
}
