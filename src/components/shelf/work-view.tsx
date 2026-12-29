import Image from 'next/image';
import { Comments } from '@/components/comments/comments';
import { Poster } from '@/components/common/poster';
import { ShareButton } from '@/components/common/share-button';
import { ReadBar } from '@/components/shelf/read-bar';
import { ImageLightbox } from '@/components/mdx/image-lightbox';
import { Container } from '@/components/ui/container';
import type { Episode, ShelfItem } from '@/lib/schemas';
import { describeItem, toShelfCard } from '@/lib/shelf';
import { formatDate, isUnoptimized } from '@/lib/utils';

function EpisodeRow({ episode, workRef }: { readonly episode: Episode; readonly workRef: string }) {
  return (
    <li
      id={`${episode.season}x${episode.episode}`}
      className="grid scroll-mt-4 grid-cols-[5.25rem_minmax(0,1fr)_2.5rem] items-center gap-x-3.5 gap-y-1 border-b border-border py-4 target:bg-muted"
    >
      <span>{episode.episode}. bölüm</span>
      {episode.rating ? (
        <>
          <span aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-foreground/75" style={{ width: `${Number(episode.rating) * 10}%` }} />
          </span>
          <strong className="text-right">
            <span className="sr-only">Puan: </span>
            {episode.rating}
          </strong>
        </>
      ) : (
        <span className="col-span-2" />
      )}
      {episode.noteHtml && (
        <div
          className="prose prose-zinc dark:prose-invert col-span-2 col-start-2 max-w-none leading-normal text-foreground prose-p:my-1 [overflow-wrap:anywhere]"
          dangerouslySetInnerHTML={{ __html: episode.noteHtml }}
        />
      )}
      <Comments
        target={`${workRef}#${episode.season}x${episode.episode}`}
        title={`${episode.season}. sezon ${episode.episode}. bölüm`}
        className="col-span-3"
      />
    </li>
  );
}

function Seasons({ episodes, workRef }: { readonly episodes: readonly Episode[]; readonly workRef: string }) {
  // Newest first, both seasons and episodes
  const seasons = [...new Set(episodes.map(({ season }) => season))].sort((a, b) => b - a);
  return (
    <section aria-label="Bölümler" className="space-y-8">
      {seasons.map((season) => (
        <div key={season}>
          <h2 className="text-xl font-semibold tracking-tight">{season}. sezon</h2>
          <ul>
            {episodes
              .filter((episode) => episode.season === season)
              .reverse()
              .map((episode, index) => (
                <EpisodeRow key={`${episode.episode}-${index}`} episode={episode} workRef={workRef} />
              ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

interface WorkViewProps {
  readonly item: ShelfItem;
  /** Shown to friends only, so it is not offered for sharing */
  readonly isPrivate?: boolean;
}

/** The page of one film, series or book. */
export function WorkView({ item, isPrivate }: WorkViewProps) {
  const workRef = `${isPrivate ? 'ozel/' : ''}raf/${item.slug}`;
  const date = item.finishedAt || item.date;
  const facts = [item.category, item.year].filter(Boolean).join(', ');

  return (
    <>
      <ImageLightbox />
      <div className="relative overflow-hidden border-b border-border bg-band text-band-foreground">
        {/* The poster itself, blurred and darkened, lights the page */}
        {item.poster && (
          <Image
            src={item.poster}
            alt=""
            fill
            sizes="640px"
            unoptimized={isUnoptimized(item.poster)}
            className="scale-125 object-cover opacity-50 blur-3xl brightness-[0.35] [mask-image:linear-gradient(transparent_10%,black_70%)]"
          />
        )}
        <Container className="relative grid grid-cols-[clamp(110px,24vw,260px)_minmax(0,1fr)] items-end gap-[clamp(1.125rem,4vw,3rem)] pt-5">
          <div className="max-h-[350px] self-end overflow-hidden rounded-t-lg">
            <Poster
              src={item.poster}
              title={item.title}
              sizes="(max-width: 460px) 110px, 260px"
              priority
              className="rounded-none ring-0"
            />
          </div>
          <div className="pb-6 sm:pb-8">
            <p>{describeItem(item)}</p>
            <h1 className="mb-3 mt-1 text-[clamp(1.75rem,5vw,3.5rem)] font-semibold leading-[1.05] tracking-[-0.03em] [overflow-wrap:anywhere]">
              {item.title}
            </h1>
            {item.rating && (
              <p className="text-[clamp(2rem,4.5vw,3rem)] font-semibold leading-none tracking-[-0.03em]">
                <span className="sr-only">Puan: </span>
                {item.rating}
              </p>
            )}
            {item.progress && <p>{item.progress}</p>}
            <ReadBar item={toShelfCard(item)} className="mt-2 max-w-xs" />
            {facts && <p className="mt-2 text-[0.9375rem]">{facts}</p>}
          </div>
        </Container>
      </div>

      <Container className="py-9 sm:py-12">
        <article className="max-w-[660px] space-y-10">
          {item.htmlContent || item.description ? (
            <div
              className="prose prose-lg prose-zinc dark:prose-invert max-w-none leading-relaxed text-foreground prose-strong:text-foreground [overflow-wrap:anywhere]"
              {...(item.htmlContent
                ? { dangerouslySetInnerHTML: { __html: item.htmlContent } }
                : { children: <p>{item.description}</p> })}
            />
          ) : (
            item.episodes.length === 0 && <p className="text-muted-foreground">Henüz bir yorum yazmadım.</p>
          )}
          {item.episodes.length > 0 && <Seasons episodes={item.episodes} workRef={workRef} />}
          <div className="flex items-center justify-between gap-4 text-[0.9375rem] text-muted-foreground">
            {date ? <time dateTime={date}>{formatDate(date)}</time> : <span />}
            {!isPrivate && <ShareButton title={item.title} url={`/rafim/${item.slug}`} />}
          </div>
          <Comments target={workRef} title={item.title} />
        </article>
      </Container>
    </>
  );
}
