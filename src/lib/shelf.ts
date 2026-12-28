import fs from 'fs';
import path from 'path';
import { parseFrontmatter } from './frontmatter';
import { marked } from 'marked';
import { resolveTurkeyTimestamp } from './date-resolver';
import { formatDate } from './utils';
import { ShelfItemSchema, type Episode, type ShelfItem } from './schemas';

const SHELF_DIRECTORY = path.join(process.cwd(), 'raf');

/** Short episode label, e.g. "S02 • B04" */
function episodeLabel({ season, episode }: Episode): string {
  return `S${String(season).padStart(2, '0')} • B${String(episode).padStart(2, '0')}`;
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
          const progress = item.progress || (lastEpisode ? episodeLabel(lastEpisode) : '');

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

/**
 * Items being watched or read right now, newest first. Feeds the home page card.
 */
export function getInProgressItems(items: readonly ShelfItem[]): ShelfItem[] {
  return items.filter((item) => item.status === 'watching' || item.status === 'reading');
}
