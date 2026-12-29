import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { SocialLinks } from '@/components/common/social-links';
import { LongText } from '@/components/home/long-text';
import { Container } from '@/components/ui/container';
import { SITE_CONFIG } from '@/config/site';
import { getNowData } from '@/lib/now';
import { getActiveSocialLinks, getProfileData } from '@/lib/profile';
import type { ResumeEntry } from '@/lib/schemas';

const DESCRIPTION = `${SITE_CONFIG.name} kimdir: eğitimi, deneyimi, ilgi alanları ve hedefleri.`;

export const metadata: Metadata = {
  title: 'Hakkımda',
  description: DESCRIPTION,
  openGraph: {
    title: `Hakkımda | ${SITE_CONFIG.name}`,
    description: DESCRIPTION,
    url: `${SITE_CONFIG.url}/profil`,
    type: 'profile',
    images: [SITE_CONFIG.ogImage],
  },
};

function Section({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-3 border-b border-border py-8 last:border-0 md:grid-cols-[200px_minmax(0,1fr)]">
      <h2 className="text-xl font-semibold leading-tight tracking-tight">{title}</h2>
      <div className="min-w-0 max-w-[660px] [overflow-wrap:anywhere]">{children}</div>
    </section>
  );
}

function Resume({ title, entries = [] }: { readonly title: string; readonly entries?: readonly ResumeEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <Section title={title}>
      <ul className="space-y-6">
        {entries.map((entry, index) => (
          <li key={index}>
            <h3 className="font-semibold leading-snug">{entry.title}</h3>
            {entry.place && <p>{entry.place}</p>}
            {entry.period && <p className="text-[0.9375rem] text-muted-foreground">{entry.period}</p>}
            {entry.text && <p className="mt-1.5 whitespace-pre-line">{entry.text}</p>}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Words({ title, words = [] }: { readonly title: string; readonly words?: readonly string[] }) {
  if (words.length === 0) return null;
  return (
    <Section title={title}>
      <ul className="flex flex-wrap gap-2">
        {words.map((word) => (
          <li key={word} className="rounded-lg bg-muted px-3 py-1.5">
            {word}
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Longer texts about oneself open on request */
const LONG_BIO = 700;

export default async function ProfilePage() {
  const [profile, { focus }] = await Promise.all([getProfileData(), getNowData()]);
  const links = getActiveSocialLinks(profile);
  const bio = profile.bioHtml && (
    <div
      className="prose prose-zinc max-w-none text-foreground dark:prose-invert prose-headings:text-lg prose-headings:font-semibold prose-p:first:mt-0"
      dangerouslySetInnerHTML={{ __html: profile.bioHtml }}
    />
  );

  return (
    <Container className="pb-10">
      <h1 className="sr-only">Hakkımda</h1>
      {bio && <Section title="Kısaca">{profile.bio.length > LONG_BIO ? <LongText>{bio}</LongText> : bio}</Section>}
      {(focus.title || focus.description) && (
        <Section title="Hedefim">
          {focus.title && <h3 className="font-semibold leading-snug">{focus.title}</h3>}
          {focus.description && <p>{focus.description}</p>}
        </Section>
      )}
      <Resume title="Eğitim" entries={profile.education} />
      <Resume title="Deneyim" entries={profile.experience} />
      <Resume title="Başarılar ve sertifikalar" entries={profile.achievements} />
      <Words title="Beceriler" words={profile.skills} />
      <Words title="Diller" words={profile.languages} />
      <Words title="İlgi alanları" words={profile.interests} />
      <Section title="Bana ulaş">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/contact"
            className="inline-flex min-h-11 items-center rounded-lg bg-foreground px-5 font-semibold text-background hover:opacity-90"
          >
            Bana yaz
          </Link>
          <SocialLinks links={links} />
        </div>
      </Section>
    </Container>
  );
}
