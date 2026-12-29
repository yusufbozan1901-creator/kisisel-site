import Link from 'next/link';
import { Poster } from '@/components/common/poster';
import { StreamList } from '@/components/stream/stream-list';
import { Container } from '@/components/ui/container';
import { getNowData } from '@/lib/now';
import type { ShelfItem } from '@/lib/schemas';
import { describeItem, getAllShelfItems, getFeaturedItems, isInProgress } from '@/lib/shelf';
import { getStream } from '@/lib/stream';

/** What is being watched and read. Beside each other and small on a phone, so the stream starts high up. */
function Current({ items }: { readonly items: readonly ShelfItem[] }) {
  return (
    <section aria-labelledby="su-an">
      <h2 id="su-an" className="mb-3.5 text-xl font-semibold tracking-tight">
        {items.some(isInProgress) ? 'Şu an' : 'Son bitirdiklerim'}
      </h2>
      <ul className="grid grid-cols-2 gap-4">
        {items.map((item) => (
          <li key={item.slug} className="min-w-0">
            <Link href={`/rafim/${item.slug}`} className="group flex flex-col gap-2.5 min-[420px]:max-lg:flex-row min-[420px]:max-lg:items-end">
              <Poster
                src={item.poster}
                title={item.title}
                sizes="(max-width: 1024px) 120px, 160px"
                decorative
                priority
                className="w-[104px] shrink-0 sm:w-[120px] lg:w-full"
              />
              <span className="min-w-0 leading-snug [overflow-wrap:anywhere]">
                <span className="block font-semibold underline-offset-4 group-hover:underline">{item.title}</span>
                <span className="block text-[0.9375rem] text-muted-foreground">{item.progress || describeItem(item)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function HomePage() {
  const [stream, shelf, { thought }] = await Promise.all([getStream(), getAllShelfItems(), getNowData()]);
  const featured = getFeaturedItems(shelf);

  return (
    <Container className="grid grid-cols-[minmax(0,1fr)] gap-y-8 pb-16 pt-6 sm:pt-8 lg:grid-cols-[minmax(0,640px)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-[88px]">
      {featured.length > 0 && (
        <div className="lg:col-start-2">
          <Current items={featured} />
        </div>
      )}
      <section aria-label="Paylaşımlar" className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <StreamList entries={stream} />
      </section>
      {thought.quote && (
        <figure className="lg:col-start-2">
          <blockquote className="text-xl font-medium leading-snug text-balance">{thought.quote}</blockquote>
          {thought.context && <figcaption className="mt-2 text-muted-foreground">{thought.context}</figcaption>}
        </figure>
      )}
    </Container>
  );
}
