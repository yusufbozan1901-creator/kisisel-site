'use client';

import * as React from 'react';
import Image from 'next/image';
import { Star, Bookmark } from 'lucide-react';
import { ShelfDetailDialog, getTypeLabel } from '@/components/shelf/shelf-detail-dialog';
import type { ShelfItem } from '@/lib/schemas';

interface ShelfShowcaseProps {
  readonly items: readonly ShelfItem[];
}

export function ShelfShowcase({ items }: ShelfShowcaseProps) {
  const [selectedItem, setSelectedItem] = React.useState<ShelfItem | null>(null);

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {items.map((item) => (
          <div
            key={item.slug}
            onClick={() => setSelectedItem(item)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSelectedItem(item);
              }
            }}
            className="group bg-card border border-border rounded-xl overflow-hidden flex flex-col hover:border-foreground/30 transition-colors shadow-sm text-left cursor-pointer select-none"
          >
            <div className="relative w-full aspect-[2/3] bg-muted overflow-hidden">
              {item.poster ? (
                <Image
                  src={item.poster}
                  alt={item.title}
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 25vw"
                  unoptimized={item.poster.startsWith('http')}
                  className="object-cover grayscale contrast-125 group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-muted-foreground">
                  <Bookmark className="w-8 h-8 mb-2 opacity-50" />
                  <span className="text-xs font-mono font-medium">{item.title}</span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-80" />
              {item.progress && (
                <div className="absolute top-2.5 left-2.5">
                  <span className="px-2 py-0.5 rounded bg-black/80 backdrop-blur-md border border-white/20 text-[10px] font-mono font-medium text-white">
                    {item.progress}
                  </span>
                </div>
              )}
              {item.rating && (
                <div className="absolute bottom-2.5 right-2.5">
                  <span className="px-2 py-0.5 rounded bg-black/80 backdrop-blur-md border border-white/20 font-mono text-xs text-white flex items-center gap-1">
                    <Star className="w-3 h-3 fill-current text-amber-400" />
                    <span>{item.rating}</span>
                  </span>
                </div>
              )}
            </div>
            <div className="p-3.5 flex-1 flex flex-col justify-between gap-1.5">
              <div>
                <span className="text-[10px] font-mono text-muted-foreground tracking-wider uppercase font-semibold">
                  {[getTypeLabel(item.type), item.year || item.category].filter(Boolean).join(' • ')}
                </span>
                <h3 className="text-sm font-semibold text-foreground mt-0.5 truncate">
                  {item.title}
                </h3>
                {item.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
                    {item.description}
                  </p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <ShelfDetailDialog item={selectedItem} onClose={() => setSelectedItem(null)} />
    </>
  );
}
