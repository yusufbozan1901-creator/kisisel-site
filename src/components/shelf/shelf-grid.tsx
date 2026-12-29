'use client';

import * as React from 'react';
import { FilterTabs } from '@/components/common/filter-tabs';
import { Poster } from '@/components/common/poster';
import { SmartLink } from '@/components/common/smart-link';
import { useVisitor } from '@/components/visitor/visitor';
import type { ShelfItem } from '@/lib/schemas';
import type { ShelfCard } from '@/lib/shelf';
import { normalizeForMatch } from '@/lib/utils';
import { ReadBar } from './read-bar';

type Filter = 'all' | ShelfItem['type'];
type Sort = 'latest' | 'rating' | 'year';

/** Search and sorting only help once the shelf fills up */
const MIN_ITEMS_FOR_TOOLS = 9;

const FILTERS: readonly { readonly value: Filter; readonly title: string }[] = [
  { value: 'all', title: 'Hepsi' },
  { value: 'movie', title: 'Film' },
  { value: 'series', title: 'Dizi' },
  { value: 'book', title: 'Kitap' },
];

const matches = (item: ShelfCard, filter: Filter) => filter === 'all' || item.type === filter;

const HEADING = 'text-xl font-semibold tracking-tight';

function Rating({ value }: { readonly value: string }) {
  return (
    <span className="font-semibold">
      <span className="sr-only">Puan: </span>
      {value}
    </span>
  );
}

function CurrentWork({ item }: { readonly item: ShelfCard }) {
  return (
    <SmartLink href={item.href} className="group flex items-center gap-4 rounded-lg bg-muted p-3.5">
      <Poster src={item.poster} title={item.title} sizes="84px" decorative className="w-[72px] shrink-0 rounded-md sm:w-[84px]" />
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block text-lg font-semibold leading-tight underline-offset-4 [overflow-wrap:anywhere] group-hover:underline">
          {item.title}
        </span>
        <span className="mt-1 block text-[0.9375rem] text-muted-foreground">{item.progress || item.detail}</span>
        {item.isPrivate && <span className="block text-[0.875rem] text-muted-foreground">Arkadaşlara özel</span>}
        <ReadBar item={item} className="mt-2.5" />
      </span>
    </SmartLink>
  );
}

function FinishedWork({ item }: { readonly item: ShelfCard }) {
  return (
    <SmartLink href={item.href} className="group block">
      <Poster
        src={item.poster}
        title={item.title}
        sizes="(max-width: 640px) 33vw, (max-width: 1024px) 25vw, 170px"
        decorative
        className="motion-safe:transition-transform motion-safe:group-hover:-translate-y-1"
      />
      <span className="mt-2.5 flex flex-col text-sm font-semibold leading-tight sm:flex-row sm:justify-between sm:gap-2 sm:text-base sm:leading-tight">
        <span className="min-w-0 underline-offset-4 [overflow-wrap:anywhere] group-hover:underline">{item.title}</span>
        {item.rating && <Rating value={item.rating} />}
      </span>
      <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted-foreground sm:text-sm">
        {item.isPrivate ? 'Arkadaşlara özel' : (item.isPaused && item.progress) || item.detail}
      </span>
    </SmartLink>
  );
}

function Covers({ id, title, items }: { readonly id: string; readonly title: string; readonly items: readonly ShelfCard[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={id} className="pt-8">
      <h2 id={id} className={HEADING}>
        {title}
      </h2>
      <ul className="mt-3.5 grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-6">
        {items.map((item) => (
          <li key={item.href} className="min-w-0">
            <FinishedWork item={item} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ShelfGrid({ items: everyone }: { readonly items: readonly ShelfCard[] }) {
  const { works } = useVisitor();
  const [filter, setFilter] = React.useState<Filter>('all');
  const [query, setQuery] = React.useState('');
  const [sort, setSort] = React.useState<Sort>('latest');

  // What only friends see comes first; both lists arrive newest first
  const items = [...works, ...everyone];
  const wanted = normalizeForMatch(query);
  const visible = items.filter((item) => matches(item, filter) && normalizeForMatch(item.title).includes(wanted));
  if (sort !== 'latest') visible.sort((a, b) => (Number(b[sort]) || 0) - (Number(a[sort]) || 0));
  const current = visible.filter(({ isInProgress }) => isInProgress);
  const paused = visible.filter(({ isPaused }) => isPaused);
  const finished = visible.filter(({ isInProgress, isPaused }) => !isInProgress && !isPaused);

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
      {current.length > 0 && (
        <section aria-labelledby="su-an" className="pt-7">
          <h2 id="su-an" className={HEADING}>
            Şu an
          </h2>
          <ul className="mt-3.5 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {current.map((item) => (
              <li key={item.href} className="min-w-0">
                <CurrentWork item={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <Covers id="bitirdiklerim" title="Bitirdiklerim" items={finished} />
      <Covers id="yarim-kalanlar" title="Yarım kalanlar" items={paused} />
      <p className="pt-10 text-[0.875rem] text-muted-foreground">
        Dizi bilgileri ve afişlerin çoğu{' '}
        <a href="https://www.tvmaze.com" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-foreground">
          TVmaze
        </a>{' '}
        sitesinden.
      </p>
    </>
  );
}
