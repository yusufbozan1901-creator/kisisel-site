import Link from 'next/link';
import { Poster } from '@/components/common/poster';
import { ImageLightbox } from '@/components/mdx/image-lightbox';
import { StreamList } from '@/components/stream/stream-list';
import { Container } from '@/components/ui/container';
import { SITE_CONFIG } from '@/config/site';
import { getNowData } from '@/lib/now';
import { getProfileData } from '@/lib/profile';
import { describeItem, getAllShelfItems, getFeaturedItems } from '@/lib/shelf';
import { getStream } from '@/lib/stream';
import type { NowState } from '@/lib/schemas';
import { cn } from '@/lib/utils';

function Aside({ now }: { readonly now: NowState }) {
  const { focus, thought } = now;
  if (!focus.title && !thought.quote) return null;
  return (
    <aside className="space-y-9 lg:pt-3">
      {focus.title && (
        <section>
          <h2 className="font-semibold">Bu sıralar: {focus.title}</h2>
          {focus.description && <p className="mt-1 text-muted-foreground">{focus.description}</p>}
          {focus.status && focus.status !== 'Çalışıyorum' && (
            <p className="mt-1 text-muted-foreground">{focus.status}</p>
          )}
        </section>
      )}
      {thought.quote && (
        <figure>
          <blockquote className="text-xl font-medium leading-snug text-balance">{thought.quote}</blockquote>
          {thought.context && <figcaption className="mt-2 text-muted-foreground">{thought.context}</figcaption>}
        </figure>
      )}
    </aside>
  );
}

export default async function HomePage() {
  const [stream, shelf, profile, now] = await Promise.all([
    getStream(),
    getAllShelfItems(),
    getProfileData(),
    getNowData(),
  ]);
  const featured = getFeaturedItems(shelf);
  const title = profile.heroTitle || SITE_CONFIG.name;

  return (
    <>
      <ImageLightbox />
      <div className="overflow-hidden border-b border-border bg-band text-band-foreground">
        <Container className="grid grid-cols-[minmax(0,1fr)] items-end gap-x-12 gap-y-7 pt-5 md:grid-cols-[minmax(0,1fr)_auto] md:pt-12">
          <div className={cn('md:self-center', featured.length > 0 ? 'md:pb-9' : 'pb-9')}>
            <h1
              className={cn(
                'font-semibold tracking-[-0.03em] text-balance',
                title.length <= 16
                  ? 'text-[clamp(2.5rem,5.5vw,4rem)] leading-none'
                  : 'text-[clamp(2rem,4vw,3rem)] leading-[1.05]'
              )}
            >
              {title}
            </h1>
            {profile.heroDescription && (
              <p className="mt-4 max-w-[44ch] text-[1.1875rem] leading-snug text-band-muted text-balance">{profile.heroDescription}</p>
            )}
          </div>
          {featured.length > 0 && (
            <div className="flex items-end gap-4 sm:gap-[1.125rem]">
              {featured.map((item) => (
                <Link key={item.slug} href={`/rafim/${item.slug}`} className="group w-[210px] min-w-0 max-w-[50%] flex-1 md:w-[clamp(150px,19vw,210px)] md:max-w-none md:flex-none">
                  <span className="mb-3 block leading-snug [overflow-wrap:anywhere]">
                    <span className="block text-[0.9375rem] text-band-muted">{describeItem(item)}</span>
                    <span className="block font-semibold underline-offset-4 group-hover:underline">{item.title}</span>
                    {item.progress && <span className="block text-[0.9375rem] text-band-muted">{item.progress}</span>}
                  </span>
                  <span className="block h-[46vw] max-h-[270px] overflow-hidden rounded-t-lg motion-safe:transition-transform motion-safe:group-hover:-translate-y-1.5 md:h-[24vw]">
                    <Poster
                      src={item.poster}
                      title={item.title}
                      sizes="(max-width: 768px) 50vw, 210px"
                      decorative
                      priority
                      className="rounded-none ring-0"
                    />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Container>
      </div>

      <Container className="grid grid-cols-[minmax(0,1fr)] gap-10 pb-16 pt-5 lg:grid-cols-[minmax(0,640px)_minmax(0,1fr)] lg:gap-[72px]">
        <StreamList entries={stream} />
        <Aside now={now} />
      </Container>
    </>
  );
}
