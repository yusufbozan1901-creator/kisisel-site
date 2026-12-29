'use client';

import * as React from 'react';
import { usePhotoUrls } from '@/components/visitor/visitor';
import type { PhotoView } from '@/lib/friends/photo-types';

interface PhotoStripProps {
  readonly photos: readonly PhotoView[];
  readonly alt: string;
}

/** Photos shared together, side by side. Swiped on a phone, with buttons elsewhere; a click opens the full size. */
export function PhotoStrip({ photos, alt }: PhotoStripProps) {
  const strip = React.useRef<HTMLDivElement>(null);
  const [index, setIndex] = React.useState(0);
  const { full, medium } = usePhotoUrls();
  const first = photos[0];
  if (!first) return null;
  // One shape for all, so the page does not jump while swiping
  const ratio = Math.min(1.91, Math.max(0.75, first.width / first.height));

  const move = (by: number) => {
    const element = strip.current;
    element?.scrollTo({ left: (index + by) * element.clientWidth, behavior: 'smooth' });
  };

  const arrow = 'absolute top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-xl text-white hover:bg-black/80 sm:grid';

  return (
    <div className="relative" role="group" aria-label={photos.length > 1 ? `${photos.length} fotoğraf` : undefined}>
      <div
        ref={strip}
        className="flex snap-x snap-mandatory overflow-x-auto rounded-lg bg-muted [scrollbar-width:none]"
        onScroll={({ currentTarget }) => setIndex(Math.round(currentTarget.scrollLeft / currentTarget.clientWidth))}
      >
        {photos.map((photo, position) => (
          // eslint-disable-next-line @next/next/no-img-element -- friends' pictures cannot go through the optimizer
          <img
            key={photo.id}
            src={medium(photo.id)}
            data-full={full(photo.id)}
            alt={photos.length > 1 ? `${alt}, ${position + 1}. fotoğraf` : alt}
            loading="lazy"
            className="w-full shrink-0 cursor-zoom-in snap-center object-cover"
            style={{ aspectRatio: ratio }}
          />
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-0.5 text-[0.8125rem] text-white" aria-hidden="true">
            {index + 1}/{photos.length}
          </span>
          {index > 0 && (
            <button type="button" className={`${arrow} left-3`} aria-label="Önceki fotoğraf" onClick={() => move(-1)}>
              ‹
            </button>
          )}
          {index < photos.length - 1 && (
            <button type="button" className={`${arrow} right-3`} aria-label="Sonraki fotoğraf" onClick={() => move(1)}>
              ›
            </button>
          )}
        </>
      )}
    </div>
  );
}
