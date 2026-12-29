import type { Metadata } from 'next';
import { Container } from '@/components/ui/container';
import { getAllVideos, toVideoCard } from '@/lib/videos';
import { VideoList } from '@/components/videos/video-list';
import { SITE_CONFIG } from '@/config/site';

export const metadata: Metadata = {
  title: 'Videolar',
  description: "Yusuf Bozan'ın videoları.",
  openGraph: {
    title: `Videolar | ${SITE_CONFIG.name}`,
    description: "Yusuf Bozan'ın videoları.",
    url: `${SITE_CONFIG.url}/videolar`,
    type: 'website',
  },
};

export default async function VideolarPage() {
  const videos = await getAllVideos();

  return (
    <Container className="pb-16 pt-6 sm:pt-8">
      <h1 className="sr-only">Videolar</h1>
      <VideoList videos={videos.map((video) => toVideoCard(video))} />
    </Container>
  );
}
