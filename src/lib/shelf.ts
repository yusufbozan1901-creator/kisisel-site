import fs from 'fs';
import path from 'path';
import { parseFrontmatter } from './frontmatter';
import { marked } from 'marked';
import { resolveTurkeyTimestamp } from './date-resolver';
import { formatDate } from './utils';
import { ShelfItemSchema, type Episode, type ShelfItem } from './schemas';

const SHELF_DIRECTORY = path.join(process.cwd(), 'raf');

/** Where the reader or viewer is, in words: "s. 387" becomes "387. sayfadayım". */
export function progressText(type: ShelfItem['type'], progress: string, lastEpisode?: Episode): string {
  if (!progress) return lastEpisode ? `${lastEpisode.season}. sezon ${lastEpisode.episode}. bölümdeyim` : '';
  if (type === 'book') {
    const page = progress.match(/^(?:s|sf|sayfa)?\.?\s*(\d+)$/i);
    return page ? `${Number(page[1])}. sayfadayım` : progress;
  }
  const place = type === 'series' ? progress.match(/^S\s*(\d+)(?:\D+(\d+))?$/i) : null;
  if (!place) return progress;
  return place[2] ? `${Number(place[1])}. sezon ${Number(place[2])}. bölümdeyim` : `${Number(place[1])}. sezondayım`;
}

/** How much of a book is read, from "s. 387" and its number of pages; null when that is not known. */
export function readShare(progress: string, pages: string): number | null {
  const page = Number(progress.match(/(\d+)/)?.[1]);
  const total = Number(pages);
  return page > 0 && total >= page ? page / total : null;
}

/** Reads one work from its markdown text; null when something required is missing. */
export async function parseShelfItem(slug: string, fileContents: string, fullPath: string): Promise<ShelfItem | null> {
  marked.use({ gfm: true, breaks: true });
  const { data, content } = parseFrontmatter(fileContents);
  const htmlContent = content ? await marked.parse(content) : '';
  const date = data.date ? resolveTurkeyTimestamp(data.date, fullPath) : '';

  const parsed = ShelfItemSchema.safeParse({
    ...data,
    date,
    formattedDate: date ? formatDate(date) : '',
    slug,
    content,
    htmlContent,
  });

  if (!parsed.success) {
    console.error(
      `[Shelf Validation Error] '${slug}' dosyası doğrulanamadı ve listeden çıkarıldı:`,
      parsed.error.format()
    );
    return null;
  }

  const item = parsed.data;
  const episodes = await Promise.all(
    item.episodes.map(async (episode) => ({
      ...episode,
      noteHtml: episode.note ? await marked.parse(episode.note) : '',
      date: episode.date ? resolveTurkeyTimestamp(episode.date, fullPath) : '',
    }))
  );

  // While watching, the latest noted episode is the progress unless one is written
  const lastEpisode = item.status === 'watching' ? episodes.at(-1) : undefined;
  const place = progressText(item.type, item.progress, lastEpisode);
  // "2. sezondayım" becomes "2. sezonda kaldım"
  const progress = item.status === 'paused' ? place.replace(/(d[ae])y[ıi]m$/, '$1 kaldım') : place;

  const finishedAt = item.finishedAt ? resolveTurkeyTimestamp(item.finishedAt, fullPath) : '';

  return { ...item, episodes, progress, finishedAt };
}

/**
 * Retrieves all items from the raf directory.
 * If empty or directory does not exist, safely returns empty array [].
 */
export async function getAllShelfItems(): Promise<ShelfItem[]> {
  try {
    // Pages rendered on the live server run without the content folders
    if (!fs.existsSync(SHELF_DIRECTORY)) return [];

    const fileNames = fs.readdirSync(SHELF_DIRECTORY);
    const markdownFiles = fileNames.filter((fileName) => fileName.endsWith('.md'));

    if (markdownFiles.length === 0) {
      return [];
    }

    const items: ShelfItem[] = (
      await Promise.all(
        markdownFiles.map((fileName) => {
          const fullPath = path.join(SHELF_DIRECTORY, fileName);
          return parseShelfItem(fileName.replace(/\.md$/, ''), fs.readFileSync(fullPath, 'utf8'), fullPath);
        })
      )
    ).filter((item): item is ShelfItem => item !== null);

    // Newest first; items without a date go last
    const timeOf = (item: ShelfItem) => (item.date ? new Date(item.date).getTime() || 0 : 0);
    return items.sort((a, b) => timeOf(b) - timeOf(a));
  } catch (error) {
    console.error('Failed to read shelf items:', error);
    return [];
  }
}

export async function getShelfItemBySlug(slug: string): Promise<ShelfItem | null> {
  const items = await getAllShelfItems();
  return items.find((item) => item.slug === slug) || null;
}

export function isInProgress(item: ShelfItem): boolean {
  return item.status === 'watching' || item.status === 'reading';
}

const STATUS_TEXT: Record<ShelfItem['status'], string> = {
  watching: 'izliyorum',
  reading: 'okuyorum',
  completed: 'bitirdim',
  masterpiece: 'başyapıt',
  paused: 'yarım kaldı',
};

const TYPE_TEXT: Record<ShelfItem['type'], string> = { movie: 'Film', series: 'Dizi', book: 'Kitap' };

/** e.g. "Dizi, izliyorum" */
export function describeItem(item: ShelfItem): string {
  return `${TYPE_TEXT[item.type]}, ${STATUS_TEXT[item.status]}`;
}

/** What a list of works shows of each one */
export interface ShelfCard extends Pick<ShelfItem, 'slug' | 'title' | 'type' | 'poster' | 'rating' | 'year' | 'progress'> {
  readonly href: string;
  readonly isPrivate: boolean;
  readonly isInProgress: boolean;
  /** Started and left */
  readonly isPaused: boolean;
  readonly detail: string;
  readonly pages: string;
  /** 0 to 1, for books whose number of pages is known */
  readonly readShare: number | null;
}

export function toShelfCard(item: ShelfItem, isPrivate = false): ShelfCard {
  const { slug, title, type, poster, rating, year, progress, pages } = item;
  return {
    slug, title, type, poster, rating, year, progress, pages, isPrivate,
    href: `${isPrivate ? '/arkadas/raf' : '/rafim'}/${slug}`,
    isInProgress: isInProgress(item),
    isPaused: item.status === 'paused',
    detail: describeItem(item),
    readShare: type === 'book' && isInProgress(item) ? readShare(progress, pages) : null,
  };
}

/** What the home page opens with: things in progress, most recently touched first, else the last finished. */
export function getFeaturedItems(items: readonly ShelfItem[], limit = 2): ShelfItem[] {
  const lastTouched = (item: ShelfItem) =>
    Math.max(0, ...[item.date, ...item.episodes.map(({ date }) => date)].map((date) => Date.parse(date ?? '') || 0));
  const active = items.filter(isInProgress).sort((a, b) => lastTouched(b) - lastTouched(a));
  return (active.length > 0 ? active : items.filter(({ status }) => status !== 'paused')).slice(0, limit);
}
