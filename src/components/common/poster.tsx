import Image from 'next/image';
import { cn, isUnoptimized } from '@/lib/utils';

interface PosterProps {
  readonly src: string;
  readonly title: string;
  readonly sizes: string;
  /** Set when the title is written right next to it */
  readonly decorative?: boolean;
  readonly priority?: boolean;
  readonly className?: string;
}

/** A film poster or book cover; without an image the title takes its place. */
export function Poster({ src, title, sizes, decorative, priority, className }: PosterProps) {
  return (
    <span
      className={cn(
        'relative block aspect-[2/3] overflow-hidden rounded-lg bg-muted ring-1 ring-border',
        className
      )}
    >
      {src ? (
        <Image
          src={src}
          alt={decorative ? '' : title}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized={isUnoptimized(src)}
          className="object-cover object-top"
        />
      ) : (
        <span
          aria-hidden={decorative}
          className="absolute inset-0 flex items-end p-2.5 text-[clamp(0.75rem,18cqw,1.5rem)] font-semibold leading-none tracking-tight text-foreground [container-type:inline-size]"
        >
          <span className="text-[clamp(0.7rem,16cqw,1.75rem)] [overflow-wrap:anywhere]">{title}</span>
        </span>
      )}
    </span>
  );
}
