'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ThemeToggle } from '@/components/common/theme-toggle';
import { Container } from '@/components/ui/container';
import { SITE_CONFIG } from '@/config/site';
import type { NavItem } from '@/types';
import { cn } from '@/lib/utils';

export function Navbar({ items }: { readonly items: readonly NavItem[] }) {
  const pathname = usePathname();

  return (
    <header className="bg-band text-band-foreground">
      <Container className="flex flex-wrap items-center gap-x-6 pt-2 sm:py-2">
        <Link href="/" className="mr-auto flex min-h-11 items-center font-semibold">
          {SITE_CONFIG.name}
        </Link>
        <nav aria-label="Ana Menü" className="order-last flex w-full flex-wrap gap-x-5 sm:order-none sm:w-auto sm:gap-x-6">
          {items.map((item) => {
            const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center transition-colors hover:text-band-foreground',
                  isActive ? 'text-band-foreground' : 'text-band-muted'
                )}
              >
                {item.title}
              </Link>
            );
          })}
        </nav>
        <ThemeToggle />
      </Container>
    </header>
  );
}
