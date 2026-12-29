import type { ReactNode } from 'react';
import { ProfileHeader } from '@/components/home/profile-header';
import { Tabs } from '@/components/home/tabs';
import { ImageLightbox } from '@/components/mdx/image-lightbox';
import { getTabs } from '@/lib/navigation';

/** The site's main page: who this is, and a tab for each kind of thing shared. Every tab has its own address. */
export default async function MainLayout({ children }: { readonly children: ReactNode }) {
  return (
    <>
      <ImageLightbox />
      <ProfileHeader />
      <Tabs tabs={await getTabs()} />
      {children}
    </>
  );
}
