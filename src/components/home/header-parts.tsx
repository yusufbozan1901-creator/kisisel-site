'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Stories } from '@/components/photos/stories';
import { useVisitor } from '@/components/visitor/visitor';

/** The heading of the first tab; the other tabs have a heading of their own. */
export function ProfileName({ name }: { readonly name: string }) {
  const Tag = usePathname() === '/' ? 'h1' : 'p';
  return (
    <Tag className="text-[clamp(1.75rem,4.5vw,2.75rem)] font-semibold leading-[1.05] tracking-[-0.03em] [overflow-wrap:anywhere]">
      {name}
    </Tag>
  );
}

/** The round picture; for friends it opens the stories, when there are any. */
export function ProfilePicture({ children }: { readonly children: ReactNode }) {
  const { stories } = useVisitor();
  return <Stories stories={stories}>{children}</Stories>;
}

const BUTTON = 'inline-flex min-h-11 items-center rounded-lg px-4 font-medium';
const QUIET = `${BUTTON} bg-white/10 hover:bg-white/15`;

/** Buttons to manage the site, for the owner; everyone else gets the children. */
export function OwnerActions({ children }: { readonly children: ReactNode }) {
  const { kind, requests } = useVisitor();
  if (kind !== 'owner') return children;
  return (
    <>
      <a href="/panel" className={`${BUTTON} bg-band-foreground text-band hover:opacity-90`}>
        Ekle
      </a>
      <a href="/panel#/profil" className={QUIET}>
        Düzenle
      </a>
      <a href={requests > 0 ? '/panel' : '/panel#/arkadaslar'} className={QUIET}>
        Arkadaşlar
        {requests > 0 && (
          <span className="ml-2 rounded-full bg-band-foreground px-2 text-sm font-semibold text-band">
            {requests}
            <span className="sr-only"> yeni istek</span>
          </span>
        )}
      </a>
    </>
  );
}
