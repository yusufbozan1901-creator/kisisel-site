import fs from 'fs';
import path from 'path';
import { parseFrontmatter } from './frontmatter';
import { marked } from 'marked';
import { VideoItemSchema, type VideoItem } from './schemas';
import { formatThoughtDate } from './utils';
import { resolveTurkishDate } from './date-resolver';

const VIDEOS_DIRECTORY = path.join(process.cwd(), 'videolar');

/**
 * Extracts a 11-character YouTube video ID from any standard URL or raw string.
 * Supports youtu.be, youtube.com/watch?v=, youtube.com/embed/, youtube.com/shorts/, youtube.com/live/, YouTube Studio links, or raw ID.
 */
export function extractYouTubeId(urlOrId: string): string {
  if (!urlOrId) return '';
  const trimmed = urlOrId.trim();

  // If already clean 11-char ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  // Regex extraction
  const match = trimmed.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/|live\/)|studio\.youtube\.com\/video\/)([\w-]{11})/
  );

  return match ? match[1]! : trimmed;
}

/** What a list of videos shows of each one */
export interface VideoCard extends Pick<VideoItem, 'title' | 'youtubeId' | 'description' | 'formattedDate'> {
  /** e.g. "videolar/ilk-video" */
  readonly ref: string;
  /** ISO date, or empty */
  readonly date: string;
}

export function toVideoCard({ slug, title, youtubeId, description, date, formattedDate }: VideoItem, isPrivate = false): VideoCard {
  return { ref: `${isPrivate ? 'ozel/' : ''}videolar/${slug}`, title, youtubeId, description, date: String(date ?? ''), formattedDate };
}

/** Reads one video from its markdown text. */
export async function parseVideo(slug: string, fileContents: string, fullPath: string): Promise<VideoItem> {
  marked.use({ gfm: true, breaks: true });
  const { data, content } = parseFrontmatter(fileContents);
  const htmlContent = content ? await marked.parse(content) : '';
  const youtubeId = extractYouTubeId(String(data.youtubeId || ''));
  const date = resolveTurkishDate(data.date, fullPath);
  const formattedDate = formatThoughtDate(date);
  const description = String(data.description || data.body || content || '').trim();

  const parsed = VideoItemSchema.safeParse({
    ...data,
    slug,
    youtubeId,
    date,
    formattedDate,
    description,
    content,
    htmlContent,
  });

  if (parsed.success) {
    return {
      ...parsed.data,
      description: parsed.data.description || description,
    };
  }

  console.warn(`Video item ${slug} validation warning:`, parsed.error);
  return {
    slug,
    title: String(data.title || slug),
    youtubeId,
    duration: String(data.duration || ''),
    category: String(data.category || ''),
    date,
    formattedDate,
    description,
    isUnlisted: Boolean(data.isUnlisted),
    quality: String(data.quality || ''),
    content,
    htmlContent,
  };
}

/**
 * Retrieves all videos from the videolar directory.
 * If empty or directory does not exist, safely returns empty array [].
 */
export async function getAllVideos(): Promise<VideoItem[]> {
  try {
    // Pages rendered on the live server run without the content folders
    if (!fs.existsSync(VIDEOS_DIRECTORY)) return [];

    const fileNames = fs.readdirSync(VIDEOS_DIRECTORY);
    const markdownFiles = fileNames.filter((fileName) => fileName.endsWith('.md'));

    if (markdownFiles.length === 0) {
      return [];
    }

    const items: VideoItem[] = await Promise.all(
      markdownFiles.map((fileName) => {
        const fullPath = path.join(VIDEOS_DIRECTORY, fileName);
        return parseVideo(fileName.replace(/\.md$/, ''), fs.readFileSync(fullPath, 'utf8'), fullPath);
      })
    );

    return items.sort(
      (a, b) => new Date(String(b.date)).getTime() - new Date(String(a.date)).getTime()
    );
  } catch (error) {
    console.error('Failed to read videos:', error);
    return [];
  }
}

export async function getVideoBySlug(slug: string): Promise<VideoItem | null> {
  const items = await getAllVideos();
  return items.find((item) => item.slug === slug) || null;
}
