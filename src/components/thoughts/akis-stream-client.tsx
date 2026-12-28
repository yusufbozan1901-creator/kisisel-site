'use client';

import * as React from 'react';
import type { StreamEntry, StreamKind } from '@/lib/stream';
import { ThoughtCard } from '@/components/sections/thought-card';
import { X, Calendar, Tag } from 'lucide-react';

interface AkisStreamClientProps {
  readonly thoughts: readonly StreamEntry[];
}

const KIND_LABELS: Record<StreamKind, string> = {
  note: 'Notlar',
  series: 'Diziler',
  movie: 'Filmler',
  book: 'Kitaplar',
  video: 'Videolar',
  post: 'Yazılar',
};

export function AkisStreamClient({ thoughts }: AkisStreamClientProps) {
  const [selectedTag, setSelectedTag] = React.useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = React.useState<string | null>(null);

  const [selectedKind, setSelectedKind] = React.useState<StreamKind | null>(null);
  const kinds = (Object.keys(KIND_LABELS) as StreamKind[]).filter((kind) => thoughts.some((t) => t.kind === kind));

  // Compute tag frequencies
  const tagCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    thoughts.forEach((t) => {
      (t.tags || []).forEach((tag) => {
        map.set(tag, (map.get(tag) || 0) + 1);
      });
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [thoughts]);

  // Compute monthly archive frequencies
  const monthCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    thoughts.forEach((t) => {
      try {
        const d = new Date(t.date);
        if (!isNaN(d.getTime())) {
          const monthYear = new Intl.DateTimeFormat('tr-TR', {
            month: 'long',
            year: 'numeric',
            timeZone: 'Europe/Istanbul',
          }).format(d);
          map.set(monthYear, (map.get(monthYear) || 0) + 1);
        }
      } catch {
        // Ignore date parse error
      }
    });
    return Array.from(map.entries());
  }, [thoughts]);

  // Filter thoughts based on active filters
  const filteredThoughts = React.useMemo(() => {
    return thoughts.filter((t) => {
      if (selectedKind && t.kind !== selectedKind) return false;

      // 1. Tag filter
      if (selectedTag) {
        if (!t.tags || !t.tags.includes(selectedTag)) return false;
      }

      // 3. Month filter
      if (selectedMonth) {
        try {
          const d = new Date(t.date);
          const monthYear = new Intl.DateTimeFormat('tr-TR', {
            month: 'long',
            year: 'numeric',
            timeZone: 'Europe/Istanbul',
          }).format(d);
          if (monthYear !== selectedMonth) return false;
        } catch {
          return false;
        }
      }

      return true;
    });
  }, [thoughts, selectedKind, selectedTag, selectedMonth]);

  const clearAllFilters = () => {
    setSelectedTag(null);
    setSelectedMonth(null);
  };

  const hasActiveFilter = selectedTag !== null || selectedMonth !== null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
      {/* LEFT COLUMN: Main Stream (Approx 70% width on Desktop) */}
      <div className="lg:col-span-8 flex flex-col space-y-8">
        {kinds.length > 1 && (
          <div role="group" aria-label="Akışı süz" className="flex flex-wrap gap-2">
            {[null, ...kinds].map((kind) => (
              <button
                key={kind ?? 'all'}
                type="button"
                aria-pressed={selectedKind === kind}
                onClick={() => setSelectedKind(kind)}
                className={`min-h-10 px-3.5 rounded-lg border text-sm transition-colors ${
                  selectedKind === kind
                    ? 'bg-foreground border-foreground text-background font-medium'
                    : 'bg-card border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                {kind ? KIND_LABELS[kind] : 'Hepsi'}
              </button>
            ))}
          </div>
        )}

        {/* Active Filter Pill Bar */}
        {hasActiveFilter && (
          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-muted border border-border text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span>Aktif Filtre:</span>
              {selectedTag && (
                <span className="font-mono font-medium text-foreground">
                  #{selectedTag}
                </span>
              )}
              {selectedMonth && (
                <span className="font-medium text-foreground">
                  {selectedMonth}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={clearAllFilters}
              className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
            >
              <X className="w-3 h-3" />
              <span>Filtreleri Temizle</span>
            </button>
          </div>
        )}

        {/* Timeline Feed Container */}
        {filteredThoughts.length === 0 ? (
          <div className="text-center py-16 p-8 rounded-xl border border-dashed border-border bg-card text-muted-foreground text-xs">
            Seçilen kriterlere uygun paylaşım bulunamadı.
          </div>
        ) : (
          <div className="relative flex flex-col space-y-8 pl-4 sm:pl-6 my-2">
            {/* Connecting Vertical Timeline Spine */}
            <div
              className="absolute left-[9px] sm:left-[13px] top-6 bottom-6 w-px bg-border"
              aria-hidden="true"
            />

            {filteredThoughts.map((thought) => (
              <ThoughtCard key={thought.id} thought={thought} />
            ))}
          </div>
        )}
      </div>

      {/* RIGHT COLUMN: Sticky Archival Sidebar (Approx 30% width on Desktop) */}
      <aside className="lg:col-span-4 flex flex-col space-y-6 lg:sticky lg:top-24">
        {/* Box 1: Topic Taxonomy */}
        {tagCounts.length > 0 && (
          <div className="bg-card border border-border p-5 sm:p-6 rounded-xl flex flex-col space-y-3.5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-mono font-medium text-foreground uppercase tracking-wider flex items-center gap-1.5">
                <Tag className="w-3 h-3 text-muted-foreground" />
                <span>KONU ETİKETLERİ</span>
              </h2>
              <span className="text-[11px] font-mono text-muted-foreground">
                {tagCounts.length} Etiket
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {tagCounts.map(([tag, count]) => {
                const isSelected = selectedTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag(isSelected ? null : tag)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono transition-colors ${
                      isSelected
                        ? 'bg-foreground text-background font-semibold'
                        : 'bg-muted hover:bg-accent text-muted-foreground hover:text-foreground border border-border'
                    }`}
                  >
                    <span>#{tag}</span>
                    <span className="text-[10px] opacity-70">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Box 2: Time Archive */}
        {monthCounts.length > 0 && (
          <div className="bg-card border border-border p-5 sm:p-6 rounded-xl flex flex-col space-y-3.5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-mono font-medium text-foreground uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-3 h-3 text-muted-foreground" />
                <span>ZAMAN ARŞİVİ</span>
              </h2>
              <span className="text-[11px] font-mono text-muted-foreground">
                {thoughts.length} Paylaşım
              </span>
            </div>
            <ul className="space-y-1 pt-1">
              {monthCounts.map(([month, count]) => {
                const isSelected = selectedMonth === month;
                return (
                  <li key={month}>
                    <button
                      type="button"
                      onClick={() => setSelectedMonth(isSelected ? null : month)}
                      className={`w-full flex items-center justify-between p-2 rounded-lg text-xs transition-colors text-left ${
                        isSelected
                          ? 'bg-foreground text-background font-medium'
                          : 'hover:bg-muted text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <span>{month}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                        {count}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}
