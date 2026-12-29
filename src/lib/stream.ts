import { marked } from 'marked';
import { getAllPosts, turkishSlugify, type Post } from './posts';
import { describeItem, getAllShelfItems, isInProgress } from './shelf';
import type { PhotoView } from './friends/photo-types';
import { getAllThoughts, type Thought } from './thoughts';
import { formatThoughtDate } from './utils';
import { getAllVideos } from './videos';
import type { Episode, ShelfItem, VideoItem } from './schemas';

export type StreamKind = 'note' | 'movie' | 'series' | 'book' | 'video' | 'post' | 'photo';

/** What a quoting note shows about the thing it quotes */
export type QuoteView =
  | {
      readonly kind: 'own';
      readonly label: string;
      readonly title: string;
      readonly text: string;
      readonly image: string;
      readonly rating: string;
      readonly href: string;
    }
  | { readonly kind: 'external'; readonly html: string; readonly source: string; readonly link: string }
  | { readonly kind: 'missing' };

/** One share in the Akış: a note, an episode, a film/series/book, a video or a post */
export interface StreamEntry {
  /** Anchor on the home page */
  readonly id: string;
  /** Name used when quoting it, e.g. "raf/the-mentalist#2x8" */
  readonly ref: string;
  readonly kind: StreamKind;
  readonly date: string;
  readonly formattedDate: string;
  /** e.g. "2. sezon 8. bölüm"; empty for plain notes */
  readonly label: string;
  readonly title: string;
  /** Page with the full content; empty when the card shows everything */
  readonly href: string;
  readonly poster: string;
  readonly rating: string;
  readonly text: string;
  readonly html: string;
  readonly image: string;
  readonly audio: string;
  readonly youtubeId: string;
  readonly tags: readonly string[];
  /** Only friends' shares have these */
  readonly photos: readonly PhotoView[];
  readonly quote?: QuoteView;
}

const EXCERPT_LENGTH = 280;

export function toPlainText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/^\s*(#{1,6}|>)\s?/gm, '')
    .replace(/\*+|`+/g, '')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

export function excerpt(markdown: string): string {
  const text = toPlainText(markdown);
  if (text.length <= EXCERPT_LENGTH) return text;
  return `${text.slice(0, EXCERPT_LENGTH).replace(/\s+\S*$/, '')}…`;
}

/** What to call a share in one line. */
export const nameOfEntry = ({ title, text }: Pick<StreamEntry, 'title' | 'text'>): string => title || excerpt(text) || 'Fotoğraf';

export const EMPTY_ENTRY = {
  label: '', title: '', href: '', poster: '', rating: '', text: '', html: '', image: '', audio: '', youtubeId: '', tags: [], photos: [],
} as const;

function workEntry(item: ShelfItem): StreamEntry {
  const date = (!isInProgress(item) && item.finishedAt) || item.date || '';
  const summary = excerpt(item.content || item.description);
  return {
    ...EMPTY_ENTRY,
    id: `raf-${item.slug}`,
    ref: `raf/${item.slug}`,
    kind: item.type,
    date,
    formattedDate: date ? formatThoughtDate(date) : '',
    label: describeItem(item),
    title: item.title,
    href: `/rafim/${item.slug}`,
    poster: item.poster,
    rating: item.rating,
    text: summary || item.progress,
  };
}

function episodeEntry(item: ShelfItem, episode: Episode): StreamEntry {
  const key = `${episode.season}x${episode.episode}`;
  return {
    ...EMPTY_ENTRY,
    id: `raf-${item.slug}-${key}`,
    ref: `raf/${item.slug}#${key}`,
    kind: 'series',
    date: episode.date,
    formattedDate: episode.date ? formatThoughtDate(episode.date) : '',
    label: `${episode.season}. sezon ${episode.episode}. bölüm`,
    title: item.title,
    href: `/rafim/${item.slug}`,
    poster: item.poster,
    rating: episode.rating,
    text: toPlainText(episode.note),
    html: episode.noteHtml,
  };
}

function toQuoteView(entry: StreamEntry, isInStream: boolean): QuoteView {
  return {
    kind: 'own',
    label: entry.label || entry.formattedDate,
    title: entry.title,
    text: excerpt(entry.text),
    image: entry.poster || entry.image,
    rating: entry.rating,
    href: isInStream ? `/#${entry.id}` : entry.href,
  };
}

export interface Sources {
  readonly thoughts: readonly Thought[];
  readonly shelf: readonly ShelfItem[];
  readonly videos: readonly VideoItem[];
  readonly posts: readonly Post[];
}

/** `hidden` entries stay off the stream but can still be quoted */
export interface Share {
  readonly entry: StreamEntry;
  readonly hidden: boolean;
}

export function toShares({ thoughts, shelf, videos, posts }: Sources): Share[] {
  const shares: Share[] = [];
  const add = (entry: StreamEntry, hidden = false) => shares.push({ entry, hidden: hidden || !entry.date });

  for (const item of shelf) {
    add(workEntry(item), !item.feed);
    for (const episode of item.episodes) add(episodeEntry(item, episode), !episode.feed);
  }
  for (const video of videos) {
    const date = video.date ? String(video.date) : '';
    add({
      ...EMPTY_ENTRY,
      id: `video-${video.slug}`,
      ref: `videolar/${video.slug}`,
      kind: 'video',
      date,
      formattedDate: date ? formatThoughtDate(date) : '',
      label: 'Video',
      title: video.title,
      href: '/videolar',
      text: video.description,
      youtubeId: video.youtubeId,
    });
  }
  for (const post of posts) {
    add({
      ...EMPTY_ENTRY,
      id: `yazi-${post.slug}`,
      ref: `yazilar/${post.slug}`,
      kind: 'post',
      date: post.publishedAt,
      formattedDate: formatThoughtDate(post.publishedAt),
      label: `Yazı, ${post.readingTime}`,
      title: post.title,
      href: `/blog/${post.slug}`,
      text: excerpt(post.description || post.content),
      image: post.image ?? '',
      tags: post.tags,
    });
  }
  for (const thought of thoughts) {
    add({
      ...EMPTY_ENTRY,
      id: thought.slug,
      ref: `akis/${thought.slug}`,
      kind: 'note',
      date: thought.date,
      formattedDate: thought.formattedDate,
      title: thought.title ?? '',
      text: toPlainText(thought.content),
      html: thought.htmlContent,
      image: thought.image ?? '',
      audio: thought.audio ?? '',
      tags: thought.tags ?? [],
    });
  }

  return shares;
}

/** The visible shares, newest first, each note with what it quotes from `quotable`. */
export async function toStream(
  shares: readonly Share[],
  thoughts: readonly Thought[],
  quotable: readonly Share[]
): Promise<StreamEntry[]> {
  const byRef = new Map(quotable.map((share) => [share.entry.ref, share]));
  const quotes = new Map<string, QuoteView>();
  for (const { slug, quote } of thoughts) {
    if (!quote) continue;
    if (quote.ref) {
      const [folder, name = ''] = quote.ref.split('/');
      const target = byRef.get(quote.ref) ?? byRef.get(`${folder}/${turkishSlugify(name)}`);
      quotes.set(slug, target ? toQuoteView(target.entry, !target.hidden) : { kind: 'missing' });
    } else if (quote.text) {
      quotes.set(slug, {
        kind: 'external',
        html: await marked.parse(quote.text),
        source: quote.source,
        link: /^https?:\/\//i.test(quote.link) ? quote.link : '',
      });
    }
  }

  return shares
    .filter(({ hidden }) => !hidden)
    .map(({ entry }) => ({ ...entry, quote: entry.kind === 'note' ? quotes.get(entry.id) : undefined }))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

/** Everything shared with everyone. */
export async function getPublicSources(): Promise<Sources> {
  const [thoughts, shelf, videos] = await Promise.all([getAllThoughts(), getAllShelfItems(), getAllVideos()]);
  return { thoughts, shelf, videos, posts: getAllPosts() };
}

export async function getStream(): Promise<StreamEntry[]> {
  const sources = await getPublicSources();
  const shares = toShares(sources);
  return toStream(shares, sources.thoughts, shares);
}
