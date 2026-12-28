import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { PageBand } from '@/components/common/page-band';
import { Container } from '@/components/ui/container';
import { SITE_CONFIG } from '@/config/site';
import { getProfileData, getActiveSocialLinks } from '@/lib/profile';
import { SocialLinks } from '@/components/common/social-links';

export const metadata: Metadata = {
  title: 'Hakkımda',
  description: 'Yusuf Bozan hakkında — Kişisel notlar, ilgi alanları ve bu köşenin ortaya çıkış hikayesi.',
  openGraph: {
    title: `Hakkımda | ${SITE_CONFIG.name}`,
    description: 'Yusuf Bozan hakkında — Kişisel notlar, ilgi alanları ve bu köşenin ortaya çıkış hikayesi.',
    url: `${SITE_CONFIG.url}/about`,
    type: 'profile',
  },
};

export default async function AboutPage() {
  const profile = await getProfileData();
  const activeSocialLinks = getActiveSocialLinks(profile);

  return (
    <>
      <PageBand title={profile.title || 'Hakkımda'} text={profile.location || undefined} />
      <Container className="flex flex-col gap-10 py-9 sm:py-12 md:flex-row md:gap-16">
        <div className="max-w-[640px] flex-1 space-y-8">
          {profile.bioHtml && (
            <div
              className="prose prose-zinc dark:prose-invert prose-editorial max-w-none text-foreground"
              dangerouslySetInnerHTML={{ __html: profile.bioHtml }}
            />
          )}
          <Link
            href="/contact"
            className="inline-flex min-h-12 items-center rounded-lg bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Bana yaz
          </Link>
        </div>
        {(profile.avatar || activeSocialLinks.length > 0) && (
          <aside className="order-first space-y-5 md:order-none md:w-64">
            {profile.avatar && (
              <Image
                src={profile.avatar}
                alt={SITE_CONFIG.name}
                width={512}
                height={512}
                unoptimized={profile.avatar.startsWith('http')}
                className="aspect-square w-40 rounded-lg object-cover md:w-full"
                priority
              />
            )}
            <SocialLinks links={activeSocialLinks} />
          </aside>
        )}
      </Container>
    </>
  );
}
