import React from 'react';
import Link from 'next/link';
import { Bookmark, Quote } from 'lucide-react';
import type { NowState, ShelfItem } from '@/lib/schemas';

const TYPE_LABELS: Record<ShelfItem['type'], string> = {
  movie: 'Film',
  series: 'Dizi',
  book: 'Kitap',
};

const MAX_SHELF_ITEMS = 3;

interface NowBentoProps {
  readonly now: NowState;
  /** Items being watched or read, taken from the shelf */
  readonly inProgress: readonly ShelfItem[];
}

export function NowBento({ now, inProgress }: NowBentoProps) {
  const { focus, thought } = now;

  const hasFocus = Boolean(focus?.title?.trim());
  const hasShelf = inProgress.length > 0;
  const hasThought = Boolean(thought?.quote?.trim());

  if (!hasFocus && !hasShelf && !hasThought) {
    return null;
  }

  const activeCount = (hasFocus ? 1 : 0) + (hasShelf ? 1 : 0) + (hasThought ? 1 : 0);
  const gridColsClass =
    activeCount === 3
      ? 'grid-cols-1 md:grid-cols-3'
      : activeCount === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 max-w-xl mx-auto';

  return (
    <section className="w-full pt-4">
      <div className={`grid ${gridColsClass} gap-4`}>
        {/* Card 1: Üzerinde Çalıştığım */}
        {hasFocus && (
          <div className="p-4 bg-card border border-border rounded-xl flex flex-col justify-between hover:border-foreground/30 transition-colors min-h-[12rem]">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-muted-foreground tracking-wider uppercase font-semibold">
                  ÜZERİNDE ÇALIŞTIĞIM
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-white animate-pulse" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">
                {focus.title}
              </h3>
              {focus.description && (
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                  {focus.description}
                </p>
              )}
            </div>
            {focus.status && (
              <div className="pt-3 border-t border-border flex items-center justify-between text-xs font-mono text-muted-foreground">
                <span>Durum: {focus.status}</span>
              </div>
            )}
          </div>
        )}

        {/* Card 2: Şu An Rafta */}
        {hasShelf && (
          <div className="p-4 bg-card border border-border rounded-xl flex flex-col justify-between hover:border-foreground/30 transition-colors min-h-[12rem]">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-muted-foreground tracking-wider uppercase font-semibold">
                  İZLEDİĞİM / OKUDUĞUM
                </span>
                <Bookmark className="w-3.5 h-3.5 text-muted-foreground" />
              </div>
              <ul className="divide-y divide-border">
                {inProgress.slice(0, MAX_SHELF_ITEMS).map((item) => (
                  <li key={item.slug} className="flex items-center justify-between gap-2 py-2.5 first:pt-0">
                    <Link
                      href={`/rafim#${item.slug}`}
                      className="truncate text-sm font-semibold text-foreground tracking-tight hover:underline underline-offset-4"
                    >
                      {item.title}
                    </Link>
                    <span className="px-1.5 py-0.5 rounded bg-muted border border-border text-[10px] font-mono text-muted-foreground shrink-0">
                      {[TYPE_LABELS[item.type], item.progress].filter(Boolean).join(' • ')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="pt-3 border-t border-border text-xs font-mono text-muted-foreground">
              <Link href="/rafim" className="hover:text-foreground transition-colors">
                Rafıma git →
              </Link>
            </div>
          </div>
        )}

        {/* Card 3: Son Düşünce */}
        {hasThought && (
          <div className="p-4 bg-card border border-border rounded-xl flex flex-col justify-between hover:border-foreground/30 transition-colors min-h-[12rem]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-muted-foreground tracking-wider uppercase font-semibold">
                SON DÜŞÜNCE
              </span>
              <Quote className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
            <div className="my-auto py-2.5 space-y-1.5">
              <h3 className="text-sm sm:text-base font-medium text-foreground italic leading-snug">
                &ldquo;{thought.quote}&rdquo;
              </h3>
              {thought.context && (
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                  {thought.context}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
