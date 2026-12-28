import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Comments } from '@/components/comments/comments';
import { PageBand } from '@/components/common/page-band';
import { ImageLightbox } from '@/components/mdx/image-lightbox';
import { PostContentRenderer } from '@/components/mdx/post-content-renderer';
import { Container } from '@/components/ui/container';
import { getFriendPost } from '@/lib/friends/content';
import { formatDate } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Arkadaşlara özel',
  robots: { index: false, follow: false },
};

export default async function FriendPostPage({ params }: { readonly params: Promise<{ slug: string }> }) {
  const post = await getFriendPost((await params).slug);
  if (!post) notFound();
  return (
    <>
      <ImageLightbox />
      <article>
        <PageBand title={post.title}>
          <p className="mt-4">{[formatDate(post.publishedAt), post.readingTime].join(', ')}</p>
        </PageBand>
        <Container className="py-9 sm:py-12">
          <div className="max-w-[720px]">
            {post.image && (
              // eslint-disable-next-line @next/next/no-img-element -- friends' pictures cannot go through the optimizer
              <img src={post.image} alt="" className="mb-8 max-h-[500px] w-full cursor-zoom-in rounded-lg object-cover" />
            )}
            <PostContentRenderer htmlContent={post.htmlContent || ''} />
            <Comments target={`ozel/yazilar/${post.slug}`} title={post.title} className="mt-8" />
          </div>
        </Container>
      </article>
    </>
  );
}
