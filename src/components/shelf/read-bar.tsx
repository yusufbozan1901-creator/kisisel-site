import type { ShelfCard } from '@/lib/shelf';
import { cn } from '@/lib/utils';

/** How much of a book is read; nothing when its number of pages is not known. */
export function ReadBar({ item, className }: { readonly item: Pick<ShelfCard, 'readShare' | 'pages'>; readonly className?: string }) {
  if (item.readShare === null) return null;
  const percent = Math.round(item.readShare * 100);
  return (
    <span className={cn('block', className)}>
      <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-foreground/15">
        <span className="block h-full rounded-full bg-foreground/80" style={{ width: `${percent}%` }} />
      </span>
      <span className="mt-1 block text-[0.875rem] text-muted-foreground">
        %{percent} · {item.pages} sayfa
      </span>
    </span>
  );
}
