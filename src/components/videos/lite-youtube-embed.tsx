'use client';

import * as React from 'react';
import Image from 'next/image';
import { Play } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LiteYouTubeEmbedProps {
  readonly youtubeId: string;
  readonly title: string;
  /** Uses the sharpest picture there is */
  readonly isLarge?: boolean;
  readonly className?: string;
}

export function LiteYouTubeEmbed({
  youtubeId,
  title,
  isLarge,
  className,
}: LiteYouTubeEmbedProps) {
  const [isLoaded, setIsLoaded] = React.useState(false);
  const [isSharp, setSharp] = React.useState(isLarge);

  // Fallback if no youtubeId is provided
  if (!youtubeId) {
    return (
      <div
        className={cn(
          'relative w-full aspect-video rounded-xl bg-card border border-border flex items-center justify-center text-xs text-muted-foreground font-mono',
          className
        )}
      >
        <span>Video bağlantısı henüz girilmedi.</span>
      </div>
    );
  }

  const thumbnailUrl = `https://i.ytimg.com/vi/${youtubeId}/${isSharp ? 'maxresdefault' : 'hqdefault'}.jpg`;

  if (isLoaded) {
    return (
      <div
        className={cn(
          'relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-border',
          className
        )}
      >
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0&modestbranding=1`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="w-full h-full border-0"
        />
      </div>
    );
  }

  return (
    <div
      onClick={() => setIsLoaded(true)}
      role="button"
      tabIndex={0}
      aria-label={`${title} videosunu oynat`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setIsLoaded(true);
        }
      }}
      className={cn(
        'group relative w-full aspect-video rounded-xl overflow-hidden bg-card border border-border hover:border-foreground/30 transition-colors cursor-pointer select-none',
        className
      )}
    >
      {/* Poster Image */}
      <Image
        src={thumbnailUrl}
        alt={title}
        fill
        sizes={isLarge ? '(max-width: 820px) 100vw, 820px' : '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw'}
        // Not every video has the sharp one
        onError={() => setSharp(false)}
        className="object-cover group-hover:scale-105 transition-all duration-300"
      />

      {/* Ambient Gradient */}
      <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors" />

      {/* Center Play Button Overlay */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-background/90 border border-border flex items-center justify-center text-foreground group-hover:scale-110 group-hover:bg-foreground group-hover:text-background transition-all shadow-xl">
          <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current ml-0.5" />
        </div>
      </div>
    </div>
  );
}
