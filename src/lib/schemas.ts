import { z } from 'zod';
import { normalizeForMatch } from './utils';

/**
 * Zod schema for Blog Post frontmatter and metadata.
 * Uses safe defaults to prevent SSG build crashes on missing optional fields.
 */
export const PostFrontmatterSchema = z.object({
  title: z.string().trim().min(1).default('İsimsiz Yazı'),
  date: z.union([z.string(), z.date()]).optional(),
  summary: z.string().trim().optional().default(''),
  description: z.string().trim().optional(),
  tags: z
    .union([
      z.array(z.string()),
      z.string().transform((str) => str.split(',').map((s) => s.trim()).filter(Boolean)),
    ])
    .optional()
    .default([]),
  image: z.string().trim().optional(),
  audio: z.string().trim().optional(),
  readingTime: z.string().trim().optional(),
});

export type PostFrontmatter = z.infer<typeof PostFrontmatterSchema>;

/**
 * Zod schema for Akış (Timeline / Micro-notes) frontmatter.
 */
export const ThoughtFrontmatterSchema = z.object({
  title: z.string().trim().optional(),
  date: z.union([z.string(), z.date()]).optional(),
  image: z.string().trim().optional(),
  audio: z.string().trim().optional(),
  season: z.union([z.string(), z.number()]).transform(String).optional(),
  episode: z.union([z.string(), z.number()]).transform(String).optional(),
  rating: z.union([z.string(), z.number()]).transform(String).optional(),
  mediaDetails: z
    .object({
      season: z.union([z.string(), z.number()]).transform(String).optional(),
      episode: z.union([z.string(), z.number()]).transform(String).optional(),
      rating: z.union([z.string(), z.number()]).transform(String).optional(),
    })
    .optional(),
  tags: z
    .union([
      z.array(z.string()),
      z.string().transform((str) => str.split(',').map((s) => s.trim()).filter(Boolean)),
    ])
    .optional()
    .default([]),
  type: z.enum(['all', 'audio', 'code', 'quote', 'note']).optional().default('note'),
  /** Either another share on this site (ref) or something from outside (text) */
  quote: z
    .object({
      ref: z.string().trim().default(''),
      text: z.string().trim().default(''),
      source: z.string().trim().default(''),
      link: z.string().trim().default(''),
    })
    .optional()
    .catch(undefined),
});

export type ThoughtFrontmatter = z.infer<typeof ThoughtFrontmatterSchema>;

/**
 * Zod schema for "Şu Sıralar" (Now) Bento Card state.
 */
export const NowStateSchema = z.object({
  focus: z
    .object({
      title: z.string().trim().default(''),
      description: z.string().trim().default(''),
      status: z.string().trim().default(''),
    })
    .default({ title: '', description: '', status: '' }),
  thought: z
    .object({
      quote: z.string().trim().default(''),
      context: z.string().trim().default(''),
    })
    .default({ quote: '', context: '' }),
});

export type NowState = z.infer<typeof NowStateSchema>;

/**
 * Rating out of 10, from a number (8.5) or text ("8,5", "★ 9.4"). Empty when missing.
 */
const RatingSchema = z
  .union([z.string(), z.number()])
  .optional()
  .transform((val) => {
    const match = String(val ?? '').replace(',', '.').match(/\d+(\.\d+)?/);
    if (!match) return '';
    const rating = Math.min(10, Number(match[0]));
    return rating === 10 ? '10' : rating.toFixed(1);
  });

const DateTextSchema = z
  .union([z.string(), z.date()])
  .optional()
  .transform((val) => (val instanceof Date ? val.toISOString() : (val ?? '').trim()));

/**
 * A note about a single episode, stored inside its series.
 */
export const EpisodeSchema = z.object({
  season: z.coerce.number().int().min(0),
  episode: z.coerce.number().int().min(0),
  rating: RatingSchema,
  note: z.string().trim().default(''),
  noteHtml: z.string().default(''),
  /** When the note was shared */
  date: DateTextSchema,
  /** false keeps it off the Akış */
  feed: z.boolean().catch(true).default(true),
});

export type Episode = z.infer<typeof EpisodeSchema>;

/**
 * Zod schema for Rafım (Culture Shelf: Movies, Series, Books)
 */
export const ShelfItemSchema = z.object({
  slug: z.string().min(1, 'Slug zorunludur'),
  title: z.string().trim().min(1, 'Eser başlığı zorunludur'),
  type: z
    .string()
    .trim()
    .min(1, 'Eser türü zorunludur')
    .transform((val) => {
      const lower = normalizeForMatch(val);
      if (lower.includes('film') || lower === 'movie') return 'movie';
      if (lower.includes('kitap') || lower === 'book') return 'book';
      if (lower.includes('dizi') || lower === 'series') return 'series';
      return 'invalid_type';
    })
    .pipe(z.enum(['movie', 'series', 'book'])),
  category: z
    .union([z.array(z.string()), z.string()])
    .transform((val) => {
      if (Array.isArray(val)) return val.filter(Boolean).join(', ');
      return val.trim();
    })
    .optional()
    .default(''),
  rating: RatingSchema,
  status: z
    .string()
    .trim()
    .min(1, 'Eser durumu zorunludur')
    .transform((val) => {
      const lower = normalizeForMatch(val);
      if (lower.includes('yarim') || lower === 'paused') return 'paused';
      if (lower.includes('tamam') || lower === 'completed') return 'completed';
      if (lower.includes('okun') || lower === 'reading') return 'reading';
      if (lower.includes('bas') || lower.includes('başyapit') || lower === 'masterpiece') return 'masterpiece';
      if (lower.includes('izle') || lower === 'watching') return 'watching';
      return 'invalid_status';
    })
    .pipe(z.enum(['completed', 'reading', 'masterpiece', 'watching', 'paused'])),
  progress: z.union([z.string(), z.number()]).transform((val) => String(val).trim()).optional().default(''),
  /** How many pages the book has */
  pages: z.union([z.string(), z.number()]).transform(String).catch('').default(''),
  /** Set when something being watched or read is finished */
  finishedAt: DateTextSchema,
  /** false keeps it off the Akış */
  feed: z.boolean().catch(true).default(true),
  // An incomplete episode is skipped instead of hiding the whole series
  episodes: z
    .array(z.unknown())
    .optional()
    .default([])
    .transform((list) =>
      list
        .flatMap((entry) => {
          const parsed = EpisodeSchema.safeParse(entry);
          return parsed.success ? [parsed.data] : [];
        })
        .sort((a, b) => a.season - b.season || a.episode - b.episode)
    ),
  poster: z.string().trim().optional().default(''),
  description: z.string().trim().default(''),
  year: z.union([z.string(), z.number()]).transform(String).optional().default(''),
  date: z.string().optional().default(''),
  formattedDate: z.string().default(''),
  content: z.string().default(''),
  htmlContent: z.string().default(''),
});

export type ShelfItem = z.infer<typeof ShelfItemSchema>;

/**
 * Zod schema for Videolar (Unlisted / Personal Archive)
 */
export const VideoItemSchema = z.object({
  slug: z.string().default(''),
  title: z.string().trim().min(1).default('İsimsiz Kayıt'),
  youtubeId: z.string().trim().default(''),
  duration: z.string().trim().optional().default(''),
  category: z.string().trim().optional().default(''),
  date: z.union([z.string(), z.date()]).optional(),
  formattedDate: z.string().default('Bugün'),
  description: z.string().trim().default(''),
  isUnlisted: z.boolean().optional().default(false),
  quality: z.string().trim().optional().default(''),
  content: z.string().default(''),
  htmlContent: z.string().default(''),
});

export type VideoItem = z.infer<typeof VideoItemSchema>;

/** One line of the résumé: a school, a job, an achievement */
export const ResumeEntrySchema = z.object({
  title: z.string().trim().default(''),
  place: z.string().trim().default(''),
  period: z.string().trim().default(''),
  text: z.string().trim().default(''),
});

export type ResumeEntry = z.infer<typeof ResumeEntrySchema>;

const resumeList = z.array(ResumeEntrySchema).default([]).catch([]);
const wordList = z.array(z.string().trim()).default([]).catch([]);

/**
 * Zod schema for Profile & Social settings
 */
export const ProfileSchema = z.object({
  heroTitle: z.string().trim().optional(),
  heroDescription: z.string().trim().optional(),
  title: z.string().trim().default('Hakkımda'),
  location: z.string().trim().optional().default(''),
  avatar: z.string().trim().optional().default(''),
  bio: z.string().default(''),
  /** One sentence under the name */
  headline: z.string().trim().default('').catch(''),
  education: resumeList,
  experience: resumeList,
  achievements: resumeList,
  skills: wordList,
  languages: wordList,
  interests: wordList,
  social: z
    .object({
      twitter: z.union([z.object({ active: z.boolean().optional(), url: z.string().optional() }), z.string()]).optional(),
      instagram: z.union([z.object({ active: z.boolean().optional(), url: z.string().optional() }), z.string()]).optional(),
      youtube: z.union([z.object({ active: z.boolean().optional(), url: z.string().optional() }), z.string()]).optional(),
      facebook: z.union([z.object({ active: z.boolean().optional(), url: z.string().optional() }), z.string()]).optional(),
      github: z.union([z.object({ active: z.boolean().optional(), url: z.string().optional() }), z.string()]).optional(),
      linkedin: z.union([z.object({ active: z.boolean().optional(), url: z.string().optional() }), z.string()]).optional(),
    })
    .optional()
    .default({}),
  customLinks: z
    .array(
      z.object({
        title: z.string().optional(),
        url: z.string().optional(),
        active: z.boolean().optional(),
      })
    )
    .optional()
    .default([]),
});

export type ValidatedProfile = z.infer<typeof ProfileSchema>;
