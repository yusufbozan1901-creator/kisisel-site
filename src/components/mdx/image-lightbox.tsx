'use client';

import * as React from 'react';
import Image from 'next/image';
import { X } from 'lucide-react';

export function ImageLightbox() {
  const [src, setSrc] = React.useState<string | null>(null);
  const [alt, setAlt] = React.useState('');

  React.useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'IMG' &&
        (target.closest('.prose') || target.classList.contains('cursor-zoom-in')) &&
        !target.closest('a, [role="dialog"]')
      ) {
        const img = target as HTMLImageElement;
        setSrc(img.dataset.full ?? img.src);
        setAlt(img.alt || '');
      }
    };

    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSrc(null);
    };

    if (src) {
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [src]);

  if (!src) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm cursor-zoom-out"
      onClick={() => setSrc(null)}
      role="dialog"
      aria-modal="true"
      aria-label="Görsel önizleme"
    >
      <button
        type="button"
        onClick={() => setSrc(null)}
        className="absolute top-4 right-4 z-10 flex items-center justify-center h-10 w-10 rounded-full bg-zinc-900/80 text-white hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        aria-label="Kapat"
      >
        <X className="h-5 w-5" />
      </button>

      <Image
        src={src}
        alt={alt}
        width={1600}
        height={1000}
        unoptimized
        className="max-h-[90vh] max-w-[90vw] w-auto h-auto object-contain rounded-lg select-none"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
}

