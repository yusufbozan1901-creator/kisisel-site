import { marked } from 'marked';
import { getAllPosts, turkishSlugify } from './posts';
import { getAllShelfItems } from './shelf';
import { formatThoughtDate, getAllThoughts } from './thoughts';
import { getAllVideos } from './videos';
import type { Episode, ShelfItem } from './schemas';

export type StreamKind = 'note' | 'movie' | 'series' | 'book' | 'video' | 'post';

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
  /** Anchor on the /akis page */
  readonly id: string;
  /** Name used when quoting it, e.g. "raf/the-mentalist#2x8" */
  readonly ref: string;
  readonly kind: StreamKind;
  readonly date: string;
  readonly formattedDate: string;
  /** e.g. "Dizi • 2. sezon 8. bölüm"; empty for plain notes */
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

const EMPTY = {
  label: '', title: '', href: '', poster: '', rating: '', text: '', html: '', image: '', audio: '', youtubeId: '', tags: [],
} as const;

const TYPE_LABELS = { movie: 'Film', series: 'Dizi', book: 'Kitap' } as const;

function workAction(item: ShelfItem): string {
  if (item.status === 'masterpiece') return 'Başyapıt';
  if (item.status === 'completed') return 'Bitirdi';
  return item.status === 'reading' ? 'Şu an okuyor' : 'Şu an izliyor';
}

function workEntry(item: ShelfItem): StreamEntry {
  const isActive = item.status === 'watching' || item.status === 'reading';
  const date = (!isActive && item.finishedAt) || item.date || '';
  const summary = excerpt(item.content || item.description);
  return {
    ...EMPTY,
    id: `raf-${item.slug}`,
    ref: `raf/${item.slug}`,
    kind: item.type,
    date,
    formattedDate: date ? formatThoughtDate(date) : '',
    label: `${TYPE_LABELS[item.type]} • ${workAction(item)}`,
    title: item.title,
    href: `/rafim#${item.slug}`,
    poster: item.poster,
    rating: item.rating,
    text: summary,
  };
}

function episodeEntry(item: ShelfItem, episode: Episode): StreamEntry {
  const key = `${episode.season}x${episode.episode}`;
  return {
    ...EMPTY,
    id: `raf-${item.slug}-${key}`,
    ref: `raf/${item.slug}#${key}`,
    kind: 'series',
    date: episode.date,
    formattedDate: episode.date ? formatThoughtDate(episode.date) : '',
    label: `Dizi • ${episode.season}. sezon ${episode.episode}. bölüm`,
    title: item.title,
    href: `/rafim#${item.slug}`,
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
    href: isInStream ? `/akis#${entry.id}` : entry.href,
  };
}

/** Everything shared on the site, newest first. */
export async function getStream(): Promise<StreamEntry[]> {
  const [thoughts, shelf, videos] = await Promise.all([getAllThoughts(), getAllShelfItems(), getAllVideos()]);

  // `hidden` entries stay off the stream but can still be quoted
  const all: { entry: StreamEntry; hidden: boolean }[] = [];
  const add = (entry: StreamEntry, hidden = false) => all.push({ entry, hidden: hidden || !entry.date });

  for (const item of shelf) {
    add(workEntry(item), !item.feed);
    for (const episode of item.episodes) add(episodeEntry(item, episode), !episode.feed);
  }
  for (const video of videos) {
    const date = video.date ? String(video.date) : '';
    add({
      ...EMPTY,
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
  for (const post of getAllPosts()) {
    add({
      ...EMPTY,
      id: `yazi-${post.slug}`,
      ref: `yazilar/${post.slug}`,
      kind: 'post',
      date: post.publishedAt,
      formattedDate: formatThoughtDate(post.publishedAt),
      label: `Yazı • ${post.readingTime}`,
      title: post.title,
      href: `/blog/${post.slug}`,
      text: excerpt(post.description || post.content),
      image: post.image ?? '',
      tags: post.tags,
    });
  }
  for (const thought of thoughts) {
    add({
      ...EMPTY,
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

  const byRef = new Map(all.map((share) => [share.entry.ref, share]));
  const quotes = new Map<string, QuoteView>();
  for (const { slug, quote } of thoughts) {
    if (!quote) continue;
    if (quote.ref) {
      const [folder, name = ''] = quote.ref.split('/');
      const target = byRef.get(quote.ref) ?? byRef.get(`${folder}/${turkishSlugify(name)}`);
      quotes.set(`akis/${slug}`, target ? toQuoteView(target.entry, !target.hidden) : { kind: 'missing' });
    } else if (quote.text) {
      quotes.set(`akis/${slug}`, {
        kind: 'external',
        html: await marked.parse(quote.text),
        source: quote.source,
        link: /^https?:\/\//i.test(quote.link) ? quote.link : '',
      });
    }
  }

  return all
    .filter(({ hidden }) => !hidden)
    .map(({ entry }) => ({ ...entry, quote: quotes.get(entry.ref) }))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
