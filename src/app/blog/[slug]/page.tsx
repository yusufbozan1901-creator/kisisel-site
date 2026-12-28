import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Comments } from '@/components/comments/comments';
import { PageBand } from '@/components/common/page-band';
import { Container } from '@/components/ui/container';
import { getPostBySlug, getAllPostSlugs, getAdjacentPosts } from '@/lib/posts';
import { formatDate } from '@/lib/utils';
import { SITE_CONFIG } from '@/config/site';
import { ReadingProgressBar } from '@/components/mdx/reading-progress-bar';
import { ImageLightbox } from '@/components/mdx/image-lightbox';
import { PostContentRenderer } from '@/components/mdx/post-content-renderer';
import { AudioPlayer } from '@/components/mdx/audio-player';
import { ShareButton } from '@/components/common/share-button';
import { SocialLinks } from '@/components/common/social-links';
import { PostNavigation } from '@/components/mdx/post-navigation';
import { TableOfContents } from '@/components/mdx/table-of-contents';
import { getProfileData, getActiveSocialLinks } from '@/lib/profile';

// Every page is built ahead; other addresses are a 404
export const dynamicParams = false;

export function generateStaticParams() {
  const slugs = getAllPostSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) {
    return {
      title: 'Yazı Bulunamadı',
    };
  }

  const postUrl = `${SITE_CONFIG.url}/blog/${post.slug}`;
  const ogImageUrl = post.image
    ? post.image.startsWith('http')
      ? post.image
      : `${SITE_CONFIG.url}${post.image.startsWith('/') ? '' : '/'}${post.image}`
    : `${SITE_CONFIG.url}/blog/${post.slug}/opengraph-image`;

  return {
    title: post.title,
    description: post.description,
    metadataBase: new URL(SITE_CONFIG.url),
    alternates: {
      canonical: postUrl,
    },
    openGraph: {
      title: post.title,
      description: post.description,
      url: postUrl,
      type: 'article',
      publishedTime: post.publishedAt,
      authors: [SITE_CONFIG.author],
      tags: [...post.tags],
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: post.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: post.description,
      images: [ogImageUrl],
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const adjacent = getAdjacentPosts(slug);
  const profile = await getProfileData();
  const activeSocialLinks = getActiveSocialLinks(profile);
  const hasToc = Boolean(post.toc && post.toc.length >= 2);

  return (
    <>
      <ReadingProgressBar />
      <ImageLightbox />

      <article>
        <PageBand title={post.title}>
          <p className="mt-4">
            {[formatDate(post.publishedAt), post.readingTime, ...post.tags.map((tag) => `#${tag}`)].join(', ')}
          </p>
        </PageBand>
        <Container className="py-9 sm:py-12">
          <div className={hasToc ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-12 relative items-start' : ''}>
            <div className="min-w-0 max-w-[720px]">
              {/* Mobile Accordion TOC (Guard clause: >= 2 headings, closed by default) */}
              {hasToc && (
                <div className="lg:hidden mt-6 mb-2">
                  <TableOfContents items={post.toc!} variant="mobile" />
                </div>
              )}

              {/* Auto Top Audio Player if audio field is selected in Pages CMS */}
              {post.audio && (
                <div className="mt-8 mb-2">
                  <div className="text-sm text-muted-foreground mb-1.5">
                    Yazı Ses Kaydı
                  </div>
                  <AudioPlayer src={post.audio} />
                </div>
              )}

              {/* Optional Top Cover Image if image field is selected in Pages CMS */}
              {post.image && (
                <div className="relative my-8 overflow-hidden rounded-lg border border-border">
                  <Image
                    src={post.image}
                    alt={post.title}
                    width={1200}
                    height={630}
                    priority
                    unoptimized={post.image.startsWith('http')}
                    className="w-full max-h-[500px] object-cover cursor-zoom-in"
                  />
                </div>
              )}

              {/* Rendered HTML Content with custom AudioPlayer & Lightbox integration */}
              <PostContentRenderer htmlContent={post.htmlContent || ''} />

              {/* Quiet Sign-off & Interaction */}
              <div className="mt-16 pt-8 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[0.9375rem] text-muted-foreground">
                <div className="flex items-center gap-4">
                  <span className="font-medium text-foreground">{SITE_CONFIG.author}</span>
                  <SocialLinks links={activeSocialLinks} iconSize="sm" />
                </div>

                <div className="flex items-center gap-3">
                  <ShareButton
                    title={post.title}
                    text={post.description}
                    url={`/blog/${post.slug}`}
                  />
                  <Link href="/contact" className="hover:text-foreground transition-colors underline underline-offset-4">
                    Bana yaz
                  </Link>
                </div>
              </div>

              <Comments target={`yazilar/${post.slug}`} title={post.title} className="mt-6" />

              {/* Adjacent Posts Navigation */}
              <PostNavigation previousPost={adjacent.previous} nextPost={adjacent.next} />
            </div>

            {/* Desktop Sticky Sidebar TOC (Guard clause: >= 2 headings) */}
            {hasToc && (
              <aside className="hidden lg:block">
                <div className="sticky top-28">
                  <TableOfContents items={post.toc!} variant="desktop" />
                </div>
              </aside>
            )}
          </div>
        </Container>
      </article>
    </>
  );
}
