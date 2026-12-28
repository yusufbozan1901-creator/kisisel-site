'use client';

import * as React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Star, X } from 'lucide-react';
import type { Episode, ShelfItem } from '@/lib/schemas';

const STATUS_LABELS: Record<ShelfItem['status'], string> = {
  watching: 'İzleniyor',
  reading: 'Okunuyor',
  completed: 'Tamamlandı',
  masterpiece: 'Başyapıt',
};

const TYPE_LABELS: Record<ShelfItem['type'], string> = {
  movie: 'Film',
  book: 'Kitap',
  series: 'Dizi',
};

export function getStatusLabel(status: ShelfItem['status']): string {
  return STATUS_LABELS[status];
}

export function getTypeLabel(type: ShelfItem['type']): string {
  return TYPE_LABELS[type];
}

function Rating({ value }: { readonly value: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-mono font-medium text-foreground">
      <Star className="w-3.5 h-3.5 fill-current text-amber-400" />
      <span>{value}</span>
    </span>
  );
}

/** Episode notes, one collapsible group per season. The latest season starts open. */
function EpisodeNotes({ episodes }: { readonly episodes: readonly Episode[] }) {
  const seasons = Array.from(new Set(episodes.map((episode) => episode.season)));
  const latestSeason = seasons.at(-1);

  return (
    <section className="pt-4 border-t border-border space-y-3">
      <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground">
        Bölüm Notları
      </h3>
      {seasons.map((season) => {
        const seasonEpisodes = episodes.filter((episode) => episode.season === season);
        return (
          <details
            key={season}
            open={season === latestSeason}
            className="rounded-lg border border-border bg-muted/40"
          >
            <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-foreground">
              {season}. Sezon
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                {seasonEpisodes.length} bölüm
              </span>
            </summary>
            <ul className="divide-y divide-border border-t border-border">
              {seasonEpisodes.map((episode, index) => (
                <li key={`${episode.episode}-${index}`} className="px-4 py-3 space-y-1">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-foreground">{episode.episode}. Bölüm</span>
                    {episode.rating && <Rating value={episode.rating} />}
                  </div>
                  {episode.noteHtml && (
                    <div
                      className="prose prose-zinc dark:prose-invert max-w-none text-sm leading-relaxed prose-p:my-1"
                      dangerouslySetInnerHTML={{ __html: episode.noteHtml }}
                    />
                  )}
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </section>
  );
}

interface ShelfDetailDialogProps {
  readonly item: ShelfItem | null;
  readonly onClose: () => void;
}

export function ShelfDetailDialog({ item, onClose }: ShelfDetailDialogProps) {
  return (
    <Dialog.Root open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-2xl duration-200 max-h-[90vh] overflow-y-auto"
        >
          {item && (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">
                    {[getTypeLabel(item.type), item.year, item.category].filter(Boolean).join(' • ')}
                  </span>
                  <Dialog.Title className="text-xl sm:text-2xl font-bold text-foreground">
                    {item.title}
                  </Dialog.Title>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Kapat"
                  className="p-1 rounded-md text-muted-foreground hover:text-foreground"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Meta Pills */}
              <div className="flex items-center gap-2 flex-wrap">
                {item.rating && (
                  <span className="px-2.5 py-1 rounded bg-muted border border-border">
                    <Rating value={item.rating} />
                  </span>
                )}
                <span className="px-2.5 py-1 rounded bg-muted border border-border text-xs font-mono text-muted-foreground">
                  {getStatusLabel(item.status)}
                </span>
                {item.progress && (
                  <span className="px-2.5 py-1 rounded bg-muted border border-border text-xs font-mono text-muted-foreground">
                    {item.progress}
                  </span>
                )}
              </div>

              {/* Review */}
              {item.htmlContent ? (
                <div
                  className="prose prose-zinc dark:prose-invert max-w-none text-sm sm:text-base leading-relaxed pt-2 border-t border-border"
                  dangerouslySetInnerHTML={{ __html: item.htmlContent }}
                />
              ) : item.description ? (
                <p className="text-sm text-muted-foreground leading-relaxed pt-2 border-t border-border">
                  {item.description}
                </p>
              ) : null}

              {item.episodes.length > 0 && <EpisodeNotes episodes={item.episodes} />}

              {item.formattedDate && (
                <div className="pt-4 border-t border-border text-xs font-mono text-muted-foreground">
                  Rafa eklendi: {item.formattedDate}
                </div>
              )}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
