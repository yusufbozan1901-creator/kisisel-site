import type { Metadata } from 'next';
import Link from 'next/link';
import { PageBand } from '@/components/common/page-band';
import { Container } from '@/components/ui/container';
import { mediumPhotoUrl } from '@/lib/friends/photo-types';
import { listPhotoPosts } from '@/lib/friends/photos';
import { requireFriend } from '@/lib/members/session';
import { formatThoughtDate } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Fotoğraflar',
  robots: { index: false, follow: false },
};

export default async function PhotosPage() {
  await requireFriend();
  const posts = await listPhotoPosts('photo');

  return (
    <>
      <PageBand title="Fotoğraflar">
        <p className="mt-4">
          <Link href="/arkadas" className="underline underline-offset-4">
            Arkadaşlar sayfasına dön
          </Link>
        </p>
      </PageBand>
      <Container className="py-6 sm:py-10">
        {posts.length === 0 && <p>Henüz bir fotoğraf paylaşmadım.</p>}
        <ul className="grid grid-cols-3 gap-1 sm:gap-2 lg:grid-cols-4">
          {posts.map((post) => {
            const label = [post.caption || 'Fotoğraf', formatThoughtDate(post.date)].join(', ');
            return (
              <li key={post.id} className="relative aspect-square bg-muted">
                <Link href={`/arkadas#foto-${post.id}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- friends' pictures cannot go through the optimizer */}
                  <img src={mediumPhotoUrl(post.photos[0]!.id)} alt={label} loading="lazy" className="size-full object-cover" />
                </Link>
                {post.photos.length > 1 && (
                  <span className="pointer-events-none absolute right-1.5 top-1.5 rounded-full bg-black/70 px-2 text-[0.8125rem] text-white">
                    <span className="sr-only">Fotoğraf sayısı: </span>
                    {post.photos.length}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </Container>
    </>
  );
}
