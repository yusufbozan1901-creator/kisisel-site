import Link from 'next/link';
import { Rss } from 'lucide-react';
import { Container } from '@/components/ui/container';
import { SITE_CONFIG } from '@/config/site';
import type { NavItem } from '@/types';
import { getProfileData, getActiveSocialLinks } from '@/lib/profile';
import { SocialLinks } from '@/components/common/social-links';

export async function Footer({ items }: { readonly items: readonly NavItem[] }) {
  const currentYear = new Date().getFullYear();
  const profile = await getProfileData();
  const activeSocialLinks = getActiveSocialLinks(profile);

  return (
    <footer className="mt-auto border-t border-border py-6">
      <Container>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 text-sm text-muted-foreground">
          {/* Copyright & Social */}
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <p>© {currentYear} {SITE_CONFIG.name}.</p>
            {activeSocialLinks.length > 0 && (
              <SocialLinks links={activeSocialLinks} iconSize="sm" />
            )}
          </div>

          {/* Quick minimal nav & RSS */}
          <div className="flex items-center gap-4 sm:gap-5 flex-wrap justify-center sm:justify-end">
            {[...items, { title: 'İletişim', href: '/contact' }].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="py-2 hover:text-foreground transition-colors"
              >
                {item.title}
              </Link>
            ))}
            <Link
              href="/feed.xml"
              className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
              title="RSS Akışı"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Rss className="h-3 w-3" />
              <span>RSS</span>
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
