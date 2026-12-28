import Image from 'next/image';
import Link from 'next/link';
import { ExternalLink, Star } from 'lucide-react';
import { AudioPlayer } from '@/components/mdx/audio-player';
import { LiteYouTubeEmbed } from '@/components/videos/lite-youtube-embed';
import type { QuoteView, StreamEntry } from '@/lib/stream';

const PROSE =
  'prose prose-zinc dark:prose-invert max-w-none text-foreground text-sm leading-relaxed prose-p:my-1.5 prose-a:underline prose-a:underline-offset-4 break-words';

function Rating({ value }: { readonly value: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm font-mono font-medium text-foreground shrink-0">
      <Star aria-hidden="true" className="w-3.5 h-3.5 fill-current text-amber-400" />
      <span>{value}</span>
      <span className="sr-only">puan, 10 üzerinden</span>
    </span>
  );
}

function Quoted({ quote }: { readonly quote: QuoteView }) {
  const box = 'block rounded-xl border border-border bg-muted/50 p-4';

  if (quote.kind === 'missing') {
    return <p className={`${box} text-sm text-muted-foreground`}>Alıntılanan paylaşım artık yok.</p>;
  }

  if (quote.kind === 'external') {
    return (
      <figure className={box}>
        <blockquote className={PROSE} dangerouslySetInnerHTML={{ __html: quote.html }} />
        {(quote.source || quote.link) && (
          <figcaption className="mt-2 text-xs text-muted-foreground break-words">
            {quote.link ? (
              <a
                href={quote.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-foreground"
              >
                {quote.source || 'Kaynak'}
                <ExternalLink aria-hidden="true" className="w-3 h-3" />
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
    // A plain link, so the browser also moves to and highlights shares on the same page
    <a href={quote.href} className={`${box} flex gap-3 hover:border-foreground/30 transition-colors`}>
      {quote.image && (
        <span className="relative w-10 h-[60px] shrink-0 overflow-hidden rounded bg-muted">
          <Image src={quote.image} alt="" fill sizes="40px" unoptimized={quote.image.startsWith('http')} className="object-cover" />
        </span>
      )}
      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{quote.label}</span>
          {quote.rating && <Rating value={quote.rating} />}
        </span>
        {quote.title && <span className="block text-sm font-semibold text-foreground">{quote.title}</span>}
        {quote.text && (
          <span className="block text-sm text-muted-foreground whitespace-pre-line line-clamp-4 break-words">{quote.text}</span>
        )}
      </span>
    </a>
  );
}

/** The inside of a share, used on both the home page and the Akış page. */
export function StreamContent({ entry }: { readonly entry: StreamEntry }) {
  return (
    <div className="space-y-3">
      {(entry.title || entry.poster) && (
        <div className="flex gap-4">
          {entry.poster && (
            <Link href={entry.href} tabIndex={-1} aria-hidden="true" className="relative w-16 h-24 shrink-0 overflow-hidden rounded-lg bg-muted">
              <Image src={entry.poster} alt="" fill sizes="64px" unoptimized={entry.poster.startsWith('http')} className="object-cover" />
            </Link>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            {entry.label && <p className="text-xs text-muted-foreground">{entry.label}</p>}
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-semibold text-foreground tracking-tight break-words">
                {entry.href ? (
                  <Link href={entry.href} className="hover:underline underline-offset-4">
                    {entry.title}
                  </Link>
                ) : (
                  entry.title
                )}
              </h3>
              {entry.rating && <Rating value={entry.rating} />}
            </div>
            {!entry.html && entry.text && (
              <p className="text-sm text-foreground leading-relaxed whitespace-pre-line break-words">{entry.text}</p>
            )}
            {entry.title && entry.html && <div className={PROSE} dangerouslySetInnerHTML={{ __html: entry.html }} />}
          </div>
        </div>
      )}

      {!entry.title && entry.html && <div className={PROSE} dangerouslySetInnerHTML={{ __html: entry.html }} />}

      {entry.audio && <AudioPlayer src={entry.audio} />}

      {entry.youtubeId && (
        <div className="overflow-hidden rounded-xl border border-border">
          <LiteYouTubeEmbed youtubeId={entry.youtubeId} title={entry.title} />
        </div>
      )}

      {entry.image && (
        <div className="relative overflow-hidden rounded-xl border border-border bg-muted">
          <Image
            src={entry.image}
            alt={entry.title || 'Akış görseli'}
            width={720}
            height={480}
            unoptimized={entry.image.startsWith('http')}
            className="w-full max-h-96 object-cover cursor-zoom-in"
          />
        </div>
      )}

      {entry.quote && <Quoted quote={entry.quote} />}
    </div>
  );
}
