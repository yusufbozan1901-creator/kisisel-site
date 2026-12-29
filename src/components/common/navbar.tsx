'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ThemeToggle } from '@/components/common/theme-toggle';
import { Container } from '@/components/ui/container';
import { useVisitor } from '@/components/visitor/visitor';
import { NAV_ITEMS, SITE_CONFIG } from '@/config/site';
import { cn } from '@/lib/utils';

const LINK = 'flex min-h-11 items-center';

/** Where a page of its own leads back to: the tab it was opened from, or the main page. */
function backFrom(pathname: string): { readonly title: string; readonly href: string } {
  const section = pathname.replace(/^\/arkadas\/raf\//, '/rafim/');
  const tab = NAV_ITEMS.find(({ href }) => href !== '/' && section.startsWith(`${href}/`));
  return tab ? { title: `← ${tab.title}`, href: tab.href } : { title: SITE_CONFIG.name, href: '/' };
}

/** A thin bar. The main page says whose it is right below, so there it only has the friends' entrance. */
export function Navbar({ hasMembers }: { readonly hasMembers: boolean }) {
  const pathname = usePathname();
  const { kind } = useVisitor();
  const isMainPage = NAV_ITEMS.some(({ href }) => href === pathname);
  const back = backFrom(pathname);

  return (
    <header className="bg-band text-band-foreground">
      <Container className="flex items-center justify-end gap-x-5 pt-1">
        {!isMainPage && (
          <Link href={back.href} className={cn(LINK, 'mr-auto font-semibold')}>
            {back.title}
          </Link>
        )}
        {kind === 'owner' ? (
          <a href="/panel" className={cn(LINK, 'text-band-muted hover:text-band-foreground')}>
            Panel
          </a>
        ) : (
          hasMembers && (
            <Link href="/arkadas" className={cn(LINK, 'text-band-muted hover:text-band-foreground', kind === 'loading' && 'invisible')}>
              {kind === 'friend' ? 'Hesabın' : 'Arkadaş girişi'}
            </Link>
          )
        )}
        <ThemeToggle />
      </Container>
    </header>
  );
}
