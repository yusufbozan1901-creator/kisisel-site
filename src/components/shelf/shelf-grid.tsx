'use client';

import * as React from 'react';
import Link from 'next/link';
import { FilterTabs } from '@/components/common/filter-tabs';
import { Poster } from '@/components/common/poster';
import type { ShelfItem } from '@/lib/schemas';
import { normalizeForMatch } from '@/lib/utils';

export interface ShelfGridItem extends Pick<ShelfItem, 'slug' | 'title' | 'type' | 'poster' | 'rating' | 'year'> {
  readonly detail: string;
  readonly isInProgress: boolean;
}

type Filter = 'all' | 'now' | ShelfItem['type'];
type Sort = 'latest' | 'rating' | 'year';

/** Search and sorting only help once the shelf fills up */
const MIN_ITEMS_FOR_TOOLS = 9;

const FILTERS: readonly { readonly value: Filter; readonly title: string }[] = [
  { value: 'all', title: 'Hepsi' },
  { value: 'now', title: 'Şu an' },
  { value: 'movie', title: 'Film' },
  { value: 'series', title: 'Dizi' },
  { value: 'book', title: 'Kitap' },
];

const matches = (item: ShelfGridItem, filter: Filter) =>
  filter === 'all' || (filter === 'now' ? item.isInProgress : item.type === filter);

export function ShelfGrid({ items }: { readonly items: readonly ShelfGridItem[] }) {
  const [filter, setFilter] = React.useState<Filter>('all');
  const [query, setQuery] = React.useState('');
  const [sort, setSort] = React.useState<Sort>('latest');

  const wanted = normalizeForMatch(query);
  const visible = items.filter((item) => matches(item, filter) && normalizeForMatch(item.title).includes(wanted));
  // Items arrive newest first
  if (sort !== 'latest') visible.sort((a, b) => (Number(b[sort]) || 0) - (Number(a[sort]) || 0));

  if (items.length === 0) return <p className="py-8 text-muted-foreground">Raf henüz boş.</p>;

  return (
    <>
      <FilterTabs
        label="Rafı süz"
        options={FILTERS.filter(({ value }) => items.some((item) => matches(item, value)))}
        value={filter}
        onChange={setFilter}
      />
      {items.length >= MIN_ITEMS_FOR_TOOLS && (
        <div className="flex flex-wrap gap-3 pt-5">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rafta ara"
            aria-label="Rafta ara"
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3.5 text-base placeholder:text-muted-foreground sm:max-w-xs"
          />
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as Sort)}
            aria-label="Sırala"
            className="min-h-11 rounded-lg border border-input bg-background px-3 text-base"
          >
            <option value="latest">En yeni</option>
            <option value="rating">Puana göre</option>
            <option value="year">Yıla göre</option>
          </select>
        </div>
      )}
      {visible.length === 0 && <p className="py-8 text-muted-foreground">Böyle bir şey yok.</p>}
      <ul className="grid grid-cols-3 gap-x-3 gap-y-6 pt-7 sm:grid-cols-4 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-6">
        {visible.map((item) => (
          <li key={item.slug} className="min-w-0">
            <Link href={`/rafim/${item.slug}`} className="group block">
              <Poster
                src={item.poster}
                title={item.title}
                sizes="(max-width: 640px) 33vw, (max-width: 1024px) 25vw, 170px"
                decorative
                className="motion-safe:transition-transform motion-safe:group-hover:-translate-y-1"
              />
              <span className="mt-2.5 flex flex-col text-sm font-bold leading-tight sm:flex-row sm:justify-between sm:gap-2 sm:text-base sm:leading-tight">
                <span className="min-w-0 underline-offset-4 [overflow-wrap:anywhere] group-hover:underline">{item.title}</span>
                {item.rating && (
                  <span className="font-extrabold text-brand">
                    <span className="sr-only">Puan: </span>
                    {item.rating}
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted-foreground sm:text-sm">{item.detail}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
