'use client';

import * as React from 'react';
import type { StreamEntry } from '@/lib/stream';
import { ShareButton } from '@/components/common/share-button';
import { StreamContent } from '@/components/thoughts/stream-content';
import { ThoughtPermalink } from '@/components/thoughts/thought-permalink';
import { BookOpen, Check, Clapperboard, Copy, FileText, Sparkles, Tv, Video, type LucideIcon } from 'lucide-react';

const ICONS: Record<StreamEntry['kind'], LucideIcon> = {
  note: Sparkles,
  movie: Clapperboard,
  series: Tv,
  book: BookOpen,
  video: Video,
  post: FileText,
};

interface ThoughtCardProps {
  readonly thought: StreamEntry;
}

export function ThoughtCard({ thought }: ThoughtCardProps) {
  const [copiedMarkdown, setCopiedMarkdown] = React.useState(false);

  const shareText = [thought.title, thought.text].filter(Boolean).join('\n');

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedMarkdown(true);
      setTimeout(() => setCopiedMarkdown(false), 2000);
    } catch {
      // Clipboard copy failed
    }
  };

  const Icon = ICONS[thought.kind];

  return (
    <article
      id={thought.id}
      className="relative pl-6 sm:pl-8 group scroll-mt-28"
    >
      {/* Timeline Indicator Node */}
      <span
        aria-hidden="true"
        className="absolute -left-[17px] sm:-left-[21px] top-6 w-3 h-3 rounded-full bg-background border-2 border-foreground ring-2 ring-border transition-transform group-hover:scale-110"
      />

      {/* Main Card Container */}
      <div className="relative flex flex-col bg-card border border-border p-5 sm:p-6 rounded-xl hover:border-foreground/30 transition-colors shadow-sm space-y-4">
        {/* Header Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon aria-hidden="true" className="w-3.5 h-3.5 text-muted-foreground" />
            <time
              dateTime={thought.date}
              className="text-xs font-mono text-muted-foreground"
            >
              {thought.formattedDate}
            </time>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {thought.tags.length > 0 && (
              <div className="flex items-center gap-1">
                {thought.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded bg-muted border border-border text-[10px] font-mono text-muted-foreground"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <StreamContent entry={thought} />

        {/* Footer Actions */}
        <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
          <ThoughtPermalink slug={thought.id} />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copyMarkdown}
              className="hover:text-foreground transition-colors flex items-center gap-1 px-2 py-1 rounded bg-muted border border-border text-[11px] font-mono"
              title="Metni kopyala"
            >
              {copiedMarkdown ? (
                <>
                  <Check className="w-3 h-3 text-emerald-500" />
                  <span className="text-emerald-500">Kopyalandı</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Kopyala</span>
                </>
              )}
            </button>

            <ShareButton
              title={`Yusuf Bozan — Akış (${thought.formattedDate})`}
              text={shareText.slice(0, 140)}
              url={`/akis#${thought.id}`}
            />
          </div>
        </div>
      </div>
    </article>
  );
}
