'use client';

import * as React from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { formatDate, normalizeForMatch } from '@/lib/utils';

interface PostItem {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly publishedAt: string;
  readonly readingTime: string;
  readonly tags: readonly string[];
}

interface BlogListClientProps {
  readonly posts: readonly PostItem[];
}

export function BlogListClient({ posts }: BlogListClientProps) {
  const [query, setQuery] = React.useState('');
  const [activeTag, setActiveTag] = React.useState<string | null>(null);

  // Collect all unique tags
  const allTags = React.useMemo(() => {
    const tagSet = new Set<string>();
    posts.forEach((post) => post.tags.forEach((tag) => tagSet.add(tag)));
    return Array.from(tagSet).sort();
  }, [posts]);

  // Filter posts
  const filteredPosts = React.useMemo(() => {
    return posts.filter((post) => {
      const matchesQuery =
        query.trim() === '' ||
        normalizeForMatch(post.title).includes(normalizeForMatch(query)) ||
        normalizeForMatch(post.description).includes(normalizeForMatch(query));

      const matchesTag = !activeTag || post.tags.includes(activeTag);

      return matchesQuery && matchesTag;
    });
  }, [posts, query, activeTag]);

  if (posts.length === 0) {
    return (
      <p className="text-muted-foreground">Henüz bir yazı yok.</p>
    );
  }

  return (
    <>
      {/* Search Bar */}
      {posts.length > 5 && (
      <div className="relative mb-6 max-w-[720px]">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Yazılarda ara..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-lg border border-input bg-background pl-10 pr-4 py-2.5 text-base text-foreground placeholder:text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Yazılarda ara"
        />
      </div>
      )}

      {/* Tag Filter */}
      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-8">
          <button
            type="button"
            onClick={() => setActiveTag(null)}
            className={`text-sm font-medium px-3 min-h-10 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              activeTag === null
                ? 'bg-foreground text-background border-foreground'
                : 'bg-transparent text-muted-foreground border-border hover:text-foreground hover:border-foreground/40'
            }`}
          >
            Tümü
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setActiveTag(activeTag === tag ? null : tag)}
              className={`text-sm font-medium px-3 min-h-10 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                activeTag === tag
                  ? 'bg-foreground text-background border-foreground'
                  : 'bg-transparent text-muted-foreground border-border hover:text-foreground hover:border-foreground/40'
              }`}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {/* Posts List */}
      <div className="max-w-[720px]">
        {filteredPosts.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground text-sm">
            Aramanızla eşleşen yazı bulunamadı.
          </div>
        ) : (
          filteredPosts.map((post) => (
            <article key={post.slug} className="border-b border-border py-6 first:pt-0">
              <h2 className="text-2xl font-bold leading-tight tracking-tight [overflow-wrap:anywhere]">
                <Link href={`/blog/${post.slug}`} className="underline-offset-4 hover:underline">
                  {post.title}
                </Link>
              </h2>
              {post.description && <p className="mt-2">{post.description}</p>}
              <p className="mt-2 text-[0.9375rem] text-muted-foreground">
                {[formatDate(post.publishedAt), post.readingTime, ...post.tags.map((tag) => `#${tag}`)].join(', ')}
              </p>
            </article>
          ))
        )}
      </div>
    </>
  );
}

