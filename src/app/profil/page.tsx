import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Poster } from '@/components/common/poster';
import { SocialLinks } from '@/components/common/social-links';
import { Container } from '@/components/ui/container';
import { SITE_CONFIG } from '@/config/site';
import { getNowData } from '@/lib/now';
import { getActiveSocialLinks, getProfileData } from '@/lib/profile';
import type { ResumeEntry } from '@/lib/schemas';
import { getAllShelfItems } from '@/lib/shelf';

const DESCRIPTION = `${SITE_CONFIG.name} kimdir: eğitimi, deneyimi, ilgi alanları ve hedefleri.`;

export const metadata: Metadata = {
  title: 'Profil',
  description: DESCRIPTION,
  openGraph: {
    title: `Profil | ${SITE_CONFIG.name}`,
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

export default async function ProfilePage() {
  const [profile, { focus }, shelf] = await Promise.all([getProfileData(), getNowData(), getAllShelfItems()]);
  const links = getActiveSocialLinks(profile);

  return (
    <>
      <div className="border-b border-border bg-band text-band-foreground">
        <Container className="flex flex-col gap-6 pb-8 pt-5 sm:flex-row sm:items-center sm:gap-9 sm:pb-10 sm:pt-9">
          {profile.avatar && (
            <Image
              src={profile.avatar}
              alt={`${SITE_CONFIG.name}, profil fotoğrafı`}
              width={320}
              height={320}
              unoptimized={profile.avatar.startsWith('http')}
              priority
              className="h-28 w-28 shrink-0 rounded-full object-cover sm:h-40 sm:w-40"
            />
          )}
          <div className="min-w-0">
            <h1 className="text-[clamp(2rem,4.5vw,3rem)] font-semibold leading-[1.05] tracking-[-0.025em]">
              {SITE_CONFIG.name}
            </h1>
            {profile.headline && (
              <p className="mt-3 max-w-[60ch] text-lg leading-snug [overflow-wrap:anywhere]">{profile.headline}</p>
            )}
            {profile.location && <p className="mt-1.5 text-band-muted">{profile.location}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                href="/contact"
                className="inline-flex min-h-11 items-center rounded-lg bg-band-foreground px-5 font-semibold text-band hover:opacity-90"
              >
                Bana yaz
              </Link>
              <SocialLinks links={links} />
            </div>
          </div>
        </Container>
      </div>

      <Container className="pb-10">
        {focus.title && (
          <Section title="Şu sıralar">
            <h3 className="font-semibold leading-snug">{focus.title}</h3>
            {focus.description && <p>{focus.description}</p>}
          </Section>
        )}
        <Resume title="Eğitim" entries={profile.education} />
        <Resume title="Deneyim" entries={profile.experience} />
        <Resume title="Başarılar ve sertifikalar" entries={profile.achievements} />
        <Words title="Beceriler" words={profile.skills} />
        <Words title="Diller" words={profile.languages} />
        <Words title="İlgi alanları" words={profile.interests} />
        {profile.bioHtml && (
          <Section title="Hakkımda">
            <div
              className="prose prose-zinc max-w-none text-foreground dark:prose-invert prose-headings:text-lg prose-headings:font-semibold first:prose-p:mt-0"
              dangerouslySetInnerHTML={{ __html: profile.bioHtml }}
            />
          </Section>
        )}
        {shelf.length > 0 && (
          <Section title="Rafımdan">
            <ul className="grid grid-cols-4 gap-3 sm:gap-4">
              {shelf.slice(0, 4).map((item) => (
                <li key={item.slug}>
                  <Link href={`/rafim/${item.slug}`}>
                    <Poster src={item.poster} title={item.title} sizes="(max-width: 640px) 25vw, 150px" />
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/rafim" className="mt-3 inline-flex min-h-11 items-center underline underline-offset-4">
              Rafın tamamı
            </Link>
          </Section>
        )}
      </Container>
    </>
  );
}
