import type { Metadata } from 'next';
import { Comments } from '@/components/comments/comments';
import { PageBand } from '@/components/common/page-band';
import { Container } from '@/components/ui/container';
import { getAllVideos } from '@/lib/videos';
import { LiteYouTubeEmbed } from '@/components/videos/lite-youtube-embed';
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
    <>
      <PageBand title="Videolar" />
      <Container className="py-9 sm:py-12">
        {videos.length === 0 ? (
          <p className="text-muted-foreground">Henüz bir video yok.</p>
        ) : (
          <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-2">
            {videos.map((video) => (
              <article key={video.slug} className="min-w-0">
                <LiteYouTubeEmbed youtubeId={video.youtubeId} title={video.title} />
                <h2 className="mt-3 text-xl font-bold leading-tight tracking-tight [overflow-wrap:anywhere]">{video.title}</h2>
                {video.description && <p className="mt-1.5 whitespace-pre-line">{video.description}</p>}
                {video.formattedDate && <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">{video.formattedDate}</p>}
                <Comments target={`videolar/${video.slug}`} title={video.title} />
              </article>
            ))}
          </div>
        )}
      </Container>
    </>
  );
}
