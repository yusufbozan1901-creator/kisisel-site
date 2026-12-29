'use client';

import { Comments } from '@/components/comments/comments';
import { useVisitor } from '@/components/visitor/visitor';
import { cn } from '@/lib/utils';
import type { VideoCard } from '@/lib/videos';
import { LiteYouTubeEmbed } from './lite-youtube-embed';

/** The newest video large, the others below it. Each one plays where it is. */
export function VideoList({ videos }: { readonly videos: readonly VideoCard[] }) {
  const own = useVisitor().videos;
  const all = [...videos, ...own].sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
  if (all.length === 0) return <p className="py-8 text-muted-foreground">Henüz bir video yok.</p>;

  return (
    <ul className="grid gap-x-7 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
      {all.map((video, index) => (
        <li key={video.ref} className={cn('min-w-0', index === 0 && 'sm:col-span-full lg:max-w-[820px]')}>
          <LiteYouTubeEmbed youtubeId={video.youtubeId} title={video.title} isLarge={index === 0} />
          <h2
            className={cn(
              'mt-3 font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]',
              index === 0 ? 'text-[1.375rem] sm:text-2xl' : 'text-lg'
            )}
          >
            {video.title}
          </h2>
          <p className="mt-1 text-[0.9375rem] text-muted-foreground">
            {[video.formattedDate, video.ref.startsWith('ozel/') && 'Arkadaşlara özel'].filter(Boolean).join(' · ')}
          </p>
          {video.description && (
            <p className={cn('mt-1.5 whitespace-pre-line [overflow-wrap:anywhere]', index > 0 && 'line-clamp-3')}>{video.description}</p>
          )}
          <Comments target={video.ref} title={video.title} />
        </li>
      ))}
    </ul>
  );
}
