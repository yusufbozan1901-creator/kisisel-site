import { z } from 'zod';
import type { PhotoPost } from '../friends/photo-types';

export const SHELF_TYPES = ['Film', 'Dizi', 'Kitap'] as const;
export const SHELF_STATUSES = ['İzleniyor', 'Okunuyor', 'Tamamlandı', 'Başyapıt', 'Yarım kaldı'] as const;
export const FOCUS_STATUSES = ['Çalışıyorum', 'Ara verildi'] as const;
export const SOCIAL_PLATFORMS = ['instagram', 'twitter', 'youtube', 'facebook', 'github', 'linkedin'] as const;
export const SHELF_CATEGORIES = [
  'Aksiyon', 'Animasyon', 'Belgesel', 'Bilim Kurgu', 'Biyografi', 'Dram', 'Fantastik', 'Felsefe', 'Gerilim',
  'Klasik', 'Komedi', 'Korku', 'Macera', 'Psikoloji', 'Romantik', 'Suç', 'Tarih',
] as const;

/** Text that stands for an image which is uploaded together with the form, e.g. "panel-gorsel:a1". */
export const PENDING_PREFIX = 'panel-gorsel:';

/** Paths of entries kept in the database, for friends only. No such folder exists on GitHub. */
export const PRIVATE_PREFIX = 'ozel/';
export const isPrivatePath = (path: string) => path.startsWith(PRIVATE_PREFIX);

/** A comment as the owner sees it in the panel */
export interface OwnerComment {
  readonly id: string;
  /** The share it is about, e.g. "raf/the-mentalist#2x8" */
  readonly target: string;
  readonly author: string;
  readonly isOwner: boolean;
  readonly isNew: boolean;
  /** ISO date */
  readonly date: string;
  readonly text: string;
  /** The share it quotes, or empty */
  readonly quoteRef: string;
  /** The comment it quotes, or empty */
  readonly quotedComment: string;
}

/** A like as the owner sees it in the panel */
export interface OwnerLike {
  /** The share, e.g. "raf/the-mentalist#2x8" */
  readonly target: string;
  readonly name: string;
  readonly isNew: boolean;
  /** ISO date */
  readonly date: string;
}

export const AUDIENCES = ['everyone', 'friends'] as const;
const audience = z.enum(AUDIENCES);

const text = z.string().max(100_000);
const line = z.string().trim().max(500);
const rating = z.number().min(0).max(10).nullable();
const sha = z.string().regex(/^[0-9a-f]{40}$/);

/** Where an existing entry lives, and the version the form was opened with. */
const existingFile = (folder: string) =>
  z.object({ path: z.string().regex(new RegExp(`^(${PRIVATE_PREFIX})?${folder}/[^/\\\\]+\\.md$`)), sha }).nullable();

export const EpisodeInputSchema = z.object({
  season: z.number().int().min(0).max(999),
  episode: z.number().int().min(0).max(9999),
  rating,
  note: text,
  /** Empty until the server saves it for the first time */
  date: line,
  /** Whether it is shown in the Akış */
  feed: z.boolean(),
});

export const ShelfInputSchema = z.object({
  kind: z.literal('shelf'),
  file: existingFile('raf'),
  audience,
  title: line.min(1),
  type: z.enum(SHELF_TYPES),
  status: z.enum(SHELF_STATUSES),
  rating,
  poster: line,
  progress: line,
  pages: line,
  categories: z.array(line).max(30),
  year: line,
  finishedAt: line,
  feed: z.boolean(),
  episodes: z.array(EpisodeInputSchema).max(2000),
  body: text,
});

/** Another share on the site (ref) or something from outside (text); all empty means no quote */
export const QuoteInputSchema = z.object({
  ref: z.string().regex(/^((akis|raf|videolar|yazilar)\/[^/\\#]+(#\d+x\d+)?)?$/),
  text: z.string().trim().max(5000),
  source: line,
  link: z.string().trim().max(2000).regex(/^(https?:\/\/\S+)?$/i),
});

export const NoteInputSchema = z.object({
  kind: z.literal('note'),
  file: existingFile('akis'),
  audience,
  body: text,
  image: line,
  quote: QuoteInputSchema,
});

export const VideoInputSchema = z.object({
  kind: z.literal('video'),
  file: existingFile('videolar'),
  audience,
  title: line.min(1),
  link: line.min(1),
  body: text,
});

export const PostInputSchema = z.object({
  kind: z.literal('post'),
  file: existingFile('yazilar'),
  audience,
  title: line.min(1),
  summary: z.string().trim().max(2000),
  image: line,
  body: text,
});

const ResumeEntryInputSchema = z.object({
  title: line,
  place: line,
  period: line,
  text: z.string().trim().max(5000),
});
const resumeList = z.array(ResumeEntryInputSchema).max(100);
/** Separated by commas in the form, saved as a list */
const words = z.string().trim().max(2000);

export const SettingsInputSchema = z.object({
  kind: z.literal('settings'),
  nowSha: sha,
  profileSha: sha,
  heroTitle: line,
  heroDescription: z.string().trim().max(2000),
  focusTitle: line,
  focusDescription: z.string().trim().max(2000),
  focusStatus: line,
  quote: z.string().trim().max(2000),
  quoteBy: line,
  bio: text,
  headline: line,
  education: resumeList,
  experience: resumeList,
  achievements: resumeList,
  skills: words,
  languages: words,
  interests: words,
  avatar: line,
  location: line,
  social: z.record(z.enum(SOCIAL_PLATFORMS), line),
});

export const EntryInputSchema = z.discriminatedUnion('kind', [
  ShelfInputSchema,
  NoteInputSchema,
  VideoInputSchema,
  PostInputSchema,
  SettingsInputSchema,
]);

export const ImageUploadSchema = z.object({
  key: z.string().regex(/^[a-z0-9]{1,20}$/),
  /** Base64 JPEG, already resized in the browser */
  data: z.string().max(4_000_000),
});

export type EpisodeInput = z.infer<typeof EpisodeInputSchema>;
export type ShelfInput = z.infer<typeof ShelfInputSchema>;
export type QuoteInput = z.infer<typeof QuoteInputSchema>;
export type NoteInput = z.infer<typeof NoteInputSchema>;
export type VideoInput = z.infer<typeof VideoInputSchema>;
export type PostInput = z.infer<typeof PostInputSchema>;
export type SettingsInput = z.infer<typeof SettingsInputSchema>;
export type ResumeEntryInput = z.infer<typeof ResumeEntryInputSchema>;
export type EntryInput = z.infer<typeof EntryInputSchema>;
export type ImageUpload = z.infer<typeof ImageUploadSchema>;

/** An entry as listed in the panel: ready to be edited and sent back. */
export type Saved<T extends { file: unknown }> = Omit<T, 'file'> & {
  readonly file: NonNullable<T['file']>;
  readonly date: string;
};

export interface OwnerPhotos {
  /** Whether a file store is connected */
  readonly isEnabled: boolean;
  readonly posts: readonly PhotoPost[];
  readonly stories: readonly PhotoPost[];
}

export interface PanelData {
  readonly photos: OwnerPhotos;
  readonly comments: readonly OwnerComment[];
  readonly likes: readonly OwnerLike[];
  readonly shelf: readonly Saved<ShelfInput>[];
  readonly notes: readonly Saved<NoteInput>[];
  readonly videos: readonly Saved<VideoInput>[];
  readonly posts: readonly Saved<PostInput>[];
  readonly settings: SettingsInput;
}

export type PanelResult = { readonly ok: true; readonly data: PanelData } | { readonly ok: false; readonly error: string };
