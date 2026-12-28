import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { WorkView } from '@/components/shelf/work-view';
import { getFriendWork } from '@/lib/friends/content';

export const metadata: Metadata = {
  title: 'Arkadaşlara özel',
  robots: { index: false, follow: false },
};

export default async function FriendWorkPage({ params }: { readonly params: Promise<{ slug: string }> }) {
  const item = await getFriendWork((await params).slug);
  if (!item) notFound();
  return <WorkView item={item} isPrivate />;
}
