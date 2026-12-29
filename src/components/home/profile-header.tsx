import Image from 'next/image';
import Link from 'next/link';
import { SocialLinks } from '@/components/common/social-links';
import { Container } from '@/components/ui/container';
import { SITE_CONFIG } from '@/config/site';
import { getNowData } from '@/lib/now';
import { getActiveSocialLinks, getProfileData } from '@/lib/profile';
import { OwnerActions, ProfileName, ProfilePicture } from './header-parts';

const initialsOf = (name: string) =>
  name.split(/\s+/).map((word) => word.charAt(0)).slice(0, 2).join('').toLocaleUpperCase('tr-TR');

export async function ProfileHeader() {
  const [profile, { focus }] = await Promise.all([getProfileData(), getNowData()]);
  const name = profile.heroTitle || SITE_CONFIG.name;
  const summary = profile.headline || profile.heroDescription;
  const focusText = focus.description || focus.title;

  return (
    <div className="bg-band text-band-foreground">
      <Container className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 pb-2.5 sm:gap-x-9 sm:pb-7 sm:pt-3">
        <div className="sm:row-span-2 sm:self-start">
          <ProfilePicture>
            {profile.avatar ? (
              <Image
                src={profile.avatar}
                alt={`${SITE_CONFIG.name}, profil fotoğrafı`}
                width={320}
                height={320}
                unoptimized={profile.avatar.startsWith('http')}
                priority
                className="size-full rounded-full object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="grid size-full place-items-center rounded-full bg-white/10 text-[1.75rem] font-semibold tracking-tight sm:text-[2.75rem]"
              >
                {initialsOf(SITE_CONFIG.name)}
              </span>
            )}
          </ProfilePicture>
        </div>
        <div className="min-w-0 sm:self-end">
          <ProfileName name={name} />
          {summary && <p className="mt-1.5 max-w-[56ch] leading-snug [overflow-wrap:anywhere] sm:mt-2 sm:text-lg">{summary}</p>}
        </div>
        <div className="col-span-2 mt-2.5 min-w-0 sm:col-span-1 sm:mt-0">
          {(focusText || profile.location) && (
            <p className="max-w-[62ch] sm:mt-1 text-[0.9375rem] leading-snug text-band-muted [overflow-wrap:anywhere]">
              {[profile.location, focusText].filter(Boolean).join(' · ')}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-4">
            <OwnerActions>
              <Link href="/contact" className="inline-flex min-h-11 items-center rounded-lg bg-white/10 px-4 font-medium hover:bg-white/15">
                Bana yaz
              </Link>
            </OwnerActions>
            <SocialLinks links={getActiveSocialLinks(profile)} />
          </div>
        </div>
      </Container>
    </div>
  );
}
