'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Container } from '@/components/ui/container';
import { useVisitor } from '@/components/visitor/visitor';
import type { Tab } from '@/lib/navigation';
import { cn } from '@/lib/utils';

export function Tabs({ tabs }: { readonly tabs: readonly Tab[] }) {
  const pathname = usePathname();
  const { videos } = useVisitor();
  const start = React.useRef<HTMLSpanElement>(null);
  const current = React.useRef<HTMLAnchorElement>(null);
  const isTapped = React.useRef(false);

  // On a narrow screen the open tab may be out of sight
  React.useEffect(() => {
    const link = current.current;
    const row = link?.parentElement;
    if (link && row) row.scrollLeft = link.offsetLeft - (row.clientWidth - link.clientWidth) / 2;
    // Someone reading further down goes on right below the tabs; the back button keeps its own place
    const top = start.current?.offsetTop ?? 0;
    if (isTapped.current && window.scrollY > top) window.scrollTo({ top, behavior: 'instant' });
    isTapped.current = false;
  }, [pathname]);

  const shown = tabs.filter(
    ({ href, isEmpty }) => !isEmpty || href === pathname || (href === '/videolar' && videos.length > 0)
  );
  return (
    <>
      <span ref={start} aria-hidden="true" />
      <div className="sticky top-0 z-20 border-b border-border bg-band text-band-foreground">
        <Container>
          <nav aria-label="Ana Menü" className="relative -mx-5 flex gap-x-4 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:gap-x-8 sm:px-0">
            {shown.map(({ title, href }) => {
              const isActive = href === pathname;
              return (
                <Link
                  key={href}
                  ref={isActive ? current : undefined}
                  href={href}
                  scroll={false}
                  onClick={() => (isTapped.current = true)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex min-h-12 shrink-0 items-center border-b-2 text-[0.96875rem] transition-colors sm:text-[1.0625rem]',
                    isActive ? 'border-band-foreground font-medium' : 'border-transparent text-band-muted hover:text-band-foreground'
                  )}
                >
                  {title}
                </Link>
              );
            })}
          </nav>
        </Container>
      </div>
    </>
  );
}
