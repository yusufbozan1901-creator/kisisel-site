'use client';

import Link from 'next/link';
import { usePhotoUrls, useVisitor } from '@/components/visitor/visitor';

const BUTTON = 'inline-flex min-h-11 items-center rounded-lg bg-foreground px-5 font-semibold text-background hover:opacity-90';

export function PhotoGrid() {
  const { kind, stream } = useVisitor();
  const { medium } = usePhotoUrls();
  const posts = stream.filter((entry) => entry.kind === 'photo');

  if (kind === 'loading') return <div className="min-h-[50vh]" aria-busy="true" />;
  if (kind === 'failed') {
    return <p className="px-5 py-12 text-center">Fotoğraflar şu an açılamadı. İnternetini kontrol edip sayfayı yenile.</p>;
  }
  if (kind === 'nobody') {
    return (
      <div className="mx-auto max-w-[36ch] px-5 py-14 text-center">
        <h2 className="text-xl font-semibold tracking-tight">Fotoğraflar arkadaşlarıma özel</h2>
        <p className="mb-5 mt-2 text-muted-foreground">Tanışıyorsak kayıt ol, onayladığımda görürsün.</p>
        <Link href="/arkadas" className={BUTTON}>
          Arkadaş girişi
        </Link>
      </div>
    );
  }
  if (posts.length === 0) {
    return (
      <div className="px-5 py-14 text-center">
        <p className="mb-5 text-lg">Henüz fotoğraf yok.</p>
        {kind === 'owner' && (
          <a href="/panel#/yeni/foto" className={BUTTON}>
            İlk fotoğrafını ekle
          </a>
        )}
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-3 gap-[3px] sm:gap-1.5 lg:grid-cols-4">
      {posts.map(({ id, text, formattedDate, photos }) => (
        <li key={id} className="relative aspect-[4/5] bg-muted">
          <Link href={`/#${id}`} className="group block size-full">
            {/* eslint-disable-next-line @next/next/no-img-element -- friends' pictures cannot go through the optimizer */}
            <img
              src={medium(photos[0]!.id)}
              alt={[text.slice(0, 120) || 'Fotoğraf', formattedDate].join(', ')}
              loading="lazy"
              className="size-full object-cover transition-opacity group-hover:opacity-90"
            />
          </Link>
          {photos.length > 1 && (
            <span className="pointer-events-none absolute right-1.5 top-1.5 rounded-full bg-black/70 px-2 text-[0.8125rem] text-white">
              <span className="sr-only">Fotoğraf sayısı: </span>
              {photos.length}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
