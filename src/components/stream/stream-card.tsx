import Image from 'next/image';
import { Comments } from '@/components/comments/comments';
import { Poster } from '@/components/common/poster';
import { SmartLink } from '@/components/common/smart-link';
import { ShareButton } from '@/components/common/share-button';
import { AudioPlayer } from '@/components/mdx/audio-player';
import { PhotoStrip } from '@/components/photos/photo-strip';
import { LiteYouTubeEmbed } from '@/components/videos/lite-youtube-embed';
import type { QuoteView, StreamEntry } from '@/lib/stream';
import { cn, isUnoptimized } from '@/lib/utils';

const PROSE =
  'prose prose-zinc dark:prose-invert max-w-none text-foreground leading-normal prose-p:my-2 first:prose-p:mt-0 last:prose-p:mb-0 prose-img:my-0 prose-img:rounded-lg prose-img:max-h-96 prose-img:w-auto [overflow-wrap:anywhere]';

function Rating({ value, small }: { readonly value: string; readonly small?: boolean }) {
  return (
    <span className={cn('shrink-0 font-semibold leading-none tracking-tight', small ? 'text-xl' : 'text-2xl sm:text-[1.75rem]')}>
      <span className="sr-only">Puan: </span>
      {value}
    </span>
  );
}

function Quoted({ quote }: { readonly quote: QuoteView }) {
  const box = 'mt-3.5 rounded-xl bg-muted px-4 py-3.5';

  if (quote.kind === 'missing') {
    return <p className={cn(box, 'text-muted-foreground')}>Alıntılanan paylaşım artık yok.</p>;
  }

  if (quote.kind === 'external') {
    return (
      <figure className={box}>
        <blockquote className={PROSE} dangerouslySetInnerHTML={{ __html: quote.html }} />
        {(quote.source || quote.link) && (
          <figcaption className="mt-1.5 text-[0.9375rem] text-muted-foreground [overflow-wrap:anywhere]">
            {quote.link ? (
              <a
                href={quote.link}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 hover:text-foreground"
              >
                {quote.source || 'Kaynağa git'}
              </a>
            ) : (
              quote.source
            )}
          </figcaption>
        )}
      </figure>
    );
  }

  return (
    // A plain link: the stream listens for the address change and scrolls to the share
    <a href={quote.href} className={cn(box, 'group flex gap-3.5')}>
      {quote.image && <Poster src={quote.image} title={quote.title} sizes="48px" decorative className="w-12 shrink-0 self-start" />}
      <span className="min-w-0 flex-1">
        <span className="block text-[0.9375rem] text-muted-foreground">{quote.label}</span>
        {quote.title && (
          <span className="block font-semibold leading-tight underline-offset-4 group-hover:underline">{quote.title}</span>
        )}
        {quote.text && (
          <span className="line-clamp-4 whitespace-pre-line [overflow-wrap:anywhere]">{quote.text}</span>
        )}
      </span>
      {quote.rating && <Rating value={quote.rating} small />}
    </a>
  );
}

interface StreamCardProps {
  readonly entry: StreamEntry;
  /** Reached through a link to this share */
  readonly isHighlighted: boolean;
}

export function StreamCard({ entry, isHighlighted }: StreamCardProps) {
  const isNote = entry.kind === 'note';
  // Not offered for sharing
  const isPrivate = entry.ref.startsWith('ozel/');
  const isPhoto = entry.kind === 'photo';
  const isWork = entry.kind === 'movie' || entry.kind === 'series' || entry.kind === 'book';

  return (
    <article
      id={entry.id}
      className={cn(
        'scroll-mt-16 border-b border-border py-6',
        isHighlighted && '-mx-4 rounded-lg px-4 ring-1 ring-foreground/50'
      )}
    >
      {isPhoto && (
        <>
          <PhotoStrip photos={entry.photos} alt={entry.text.slice(0, 120) || 'Fotoğraf'} />
          {entry.text && <p className="mt-3 whitespace-pre-line [overflow-wrap:anywhere]">{entry.text}</p>}
        </>
      )}
      {!isNote && !isPhoto && (
        <div className="flex gap-3.5 sm:gap-[1.125rem]">
          {isWork && (
            <SmartLink href={entry.href} tabIndex={-1} aria-hidden="true" className="w-[72px] shrink-0 self-start sm:w-[84px]">
              <Poster src={entry.poster} title={entry.title} sizes="84px" decorative />
            </SmartLink>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[0.9375rem] text-muted-foreground">{entry.label}</p>
            <h2 className="mb-1 text-[1.3125rem] font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]">
              {entry.href ? (
                <SmartLink href={entry.href} className="underline-offset-4 hover:underline">
                  {entry.title}
                </SmartLink>
              ) : (
                entry.title
              )}
            </h2>
            {entry.html ? (
              <div className={PROSE} dangerouslySetInnerHTML={{ __html: entry.html }} />
            ) : (
              entry.text && <p className="whitespace-pre-line [overflow-wrap:anywhere]">{entry.text}</p>
            )}
          </div>
          {entry.rating && <Rating value={entry.rating} />}
        </div>
      )}

      {isNote && entry.title && <h2 className="mb-1 text-[1.3125rem] font-semibold leading-tight">{entry.title}</h2>}
      {isNote && entry.html && (
        <div className={cn(PROSE, 'text-xl leading-snug')} dangerouslySetInnerHTML={{ __html: entry.html }} />
      )}

      {entry.audio && (
        <div className="mt-3.5">
          <AudioPlayer src={entry.audio} />
        </div>
      )}
      {entry.youtubeId && <LiteYouTubeEmbed youtubeId={entry.youtubeId} title={entry.title} className="mt-3.5" />}
      {entry.image && (
        <Image
          src={entry.image}
          alt={entry.title || 'Paylaşılan görsel'}
          width={1280}
          height={960}
          sizes="(max-width: 700px) 100vw, 640px"
          unoptimized={isUnoptimized(entry.image)}
          className="mt-3.5 max-h-[32rem] w-full cursor-zoom-in rounded-lg object-cover"
        />
      )}
      {entry.quote && <Quoted quote={entry.quote} />}

      <div className="mt-1.5 flex items-center justify-between gap-4 text-[0.9375rem] text-muted-foreground">
        <span>
          <time dateTime={entry.date}>{entry.formattedDate}</time>
          {isPrivate && ' · Arkadaşlara özel'}
        </span>
        {!isPrivate && (
          <ShareButton title={entry.title || entry.text.slice(0, 100) || 'Yusuf Bozan'} url={`/#${entry.id}`} />
        )}
      </div>
      <Comments target={entry.ref} title={entry.title || entry.formattedDate} />
    </article>
  );
}
