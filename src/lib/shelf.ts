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

function ensureDirectoryExists() {
  if (!fs.existsSync(SHELF_DIRECTORY)) {
    fs.mkdirSync(SHELF_DIRECTORY, { recursive: true });
  }
}

/**
 * Retrieves all items from the raf directory.
 * If empty or directory does not exist, safely returns empty array [].
 */
export async function getAllShelfItems(): Promise<ShelfItem[]> {
  try {
    ensureDirectoryExists();

    const fileNames = fs.readdirSync(SHELF_DIRECTORY);
    const markdownFiles = fileNames.filter((fileName) => fileName.endsWith('.md'));

    if (markdownFiles.length === 0) {
      return [];
    }

    marked.use({ gfm: true, breaks: true });

    const items: ShelfItem[] = (
      await Promise.all(
        markdownFiles.map(async (fileName) => {
          const slug = fileName.replace(/\.md$/, '');
          const fullPath = path.join(SHELF_DIRECTORY, fileName);
          const fileContents = fs.readFileSync(fullPath, 'utf8');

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
              `[Shelf Validation Error] '${fileName}' dosyası doğrulanamadı ve listeden çıkarıldı:`,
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
          const progress = progressText(item.type, item.progress, lastEpisode);

          const finishedAt = item.finishedAt ? resolveTurkeyTimestamp(item.finishedAt, fullPath) : '';

          return { ...item, episodes, progress, finishedAt };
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
};

const TYPE_TEXT: Record<ShelfItem['type'], string> = { movie: 'Film', series: 'Dizi', book: 'Kitap' };

/** e.g. "Dizi, izliyorum" */
export function describeItem(item: ShelfItem): string {
  return `${TYPE_TEXT[item.type]}, ${STATUS_TEXT[item.status]}`;
}

/** What the home page opens with: things in progress, most recently touched first, else the last finished. */
export function getFeaturedItems(items: readonly ShelfItem[], limit = 2): ShelfItem[] {
  const lastTouched = (item: ShelfItem) =>
    Math.max(0, ...[item.date, ...item.episodes.map(({ date }) => date)].map((date) => Date.parse(date ?? '') || 0));
  const active = items.filter(isInProgress).sort((a, b) => lastTouched(b) - lastTouched(a));
  return (active.length > 0 ? active : items).slice(0, limit);
}
