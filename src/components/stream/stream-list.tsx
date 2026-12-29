'use client';

import * as React from 'react';
import { FilterTabs } from '@/components/common/filter-tabs';
import { useVisitor } from '@/components/visitor/visitor';
import type { StreamEntry, StreamKind } from '@/lib/stream';
import { StreamCard } from './stream-card';

const PAGE_SIZE = 30;

const FILTERS: readonly { readonly value: StreamKind | 'all'; readonly title: string }[] = [
  { value: 'all', title: 'Hepsi' },
  { value: 'photo', title: 'Fotoğraflar' },
  { value: 'note', title: 'Notlar' },
  { value: 'series', title: 'Diziler' },
  { value: 'movie', title: 'Filmler' },
  { value: 'book', title: 'Kitaplar' },
  { value: 'video', title: 'Videolar' },
  { value: 'post', title: 'Yazılar' },
];

interface StreamListProps {
  /** What everyone sees; friends and the owner also get the rest */
  readonly entries: readonly StreamEntry[];
}

export function StreamList({ entries: everyone }: StreamListProps) {
  const { stream: own } = useVisitor();
  const entries = React.useMemo(
    () => (own.length > 0 ? [...everyone, ...own].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)) : everyone),
    [everyone, own]
  );
  const [filter, setFilter] = React.useState<StreamKind | 'all'>('all');
  const [limit, setLimit] = React.useState(PAGE_SIZE);
  const [linkedId, setLinkedId] = React.useState('');

  // A link such as /#raf-the-mentalist-2x8 may point to a share that is filtered out or further down
  React.useEffect(() => {
    const openLinked = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const index = entries.findIndex((entry) => entry.id === id);
      if (index < 0) return;
      setFilter('all');
      setLimit((current) => Math.max(current, index + 1));
      setLinkedId(id);
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'center', behavior: 'instant' }));
    };
    const frame = requestAnimationFrame(openLinked);
    window.addEventListener('hashchange', openLinked);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', openLinked);
    };
  }, [entries]);

  const matching = entries.filter((entry) => filter === 'all' || entry.kind === filter);
  const options = FILTERS.filter(({ value }) => value === 'all' || entries.some((entry) => entry.kind === value));

  return (
    <div>
      {options.length > 2 && (
        <FilterTabs
          label="Akışı süz"
          options={options}
          value={filter}
          onChange={(value) => {
            setFilter(value);
            setLimit(PAGE_SIZE);
          }}
        />
      )}
      {matching.slice(0, limit).map((entry) => (
        <StreamCard key={entry.id} entry={entry} isHighlighted={entry.id === linkedId} />
      ))}
      {entries.length === 0 && <p className="py-6 text-muted-foreground">Henüz bir paylaşım yok.</p>}
      {matching.length > limit && (
        <button
          type="button"
          onClick={() => setLimit(limit + PAGE_SIZE)}
          className="mt-6 min-h-12 rounded-lg bg-muted px-5 font-bold hover:brightness-95"
        >
          Daha eskiler
        </button>
      )}
    </div>
  );
}
