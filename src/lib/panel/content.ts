import { randomUUID } from 'crypto';
import matter from 'gray-matter';
import { deleteReactionsTo, listAllComments } from '../friends/comments';
import { listAllLikes } from '../friends/likes';
import { isPhotosEnabled, listPhotoPosts } from '../friends/photos';
import {
  deletePrivateEntry,
  listPrivateEntries,
  listPrivateImages,
  privateImageUrl,
  readPrivateEntry,
  versionOf,
  writePrivateEntry,
  type PrivateImage,
} from '../friends/store';
import { parseFrontmatter } from '../frontmatter';
import { isMembersEnabled } from '../members/db';
import { turkishSlugify } from '../posts';
import { normalizeForMatch } from '../utils';
import { PanelError, commitChanges, getSnapshot, readBlob, type FileChange, type Snapshot } from './github';
import {
  EpisodeInputSchema,
  PENDING_PREFIX,
  PRIVATE_PREFIX,
  SHELF_STATUSES,
  SHELF_TYPES,
  SOCIAL_PLATFORMS,
  isPrivatePath,
  type EntryInput,
  type ImageUpload,
  type NoteInput,
  type OwnerComment,
  type OwnerLike,
  type OwnerPhotos,
  type PanelData,
  type PostInput,
  type Saved,
  type ResumeEntryInput,
  type SettingsInput,
  type ShelfInput,
  type VideoInput,
} from './types';

const NOW_PATH = 'src/content/now.json';
const PROFILE_PATH = 'src/content/profil.json';
const IMAGE_FOLDER = 'public/gorseller';
const CHANGED_ELSEWHERE =
  'Bu kayıt başka bir yerden değiştirilmiş. Yazdığını kopyala, sayfayı yenile ve tekrar dene.';

type Data = Record<string, unknown>;

const str = (value: unknown): string => (value === undefined || value === null ? '' : String(value).trim());

const isObject = (value: unknown): value is Data =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function toRating(value: unknown): number | null {
  const match = str(value).replace(',', '.').match(/\d+(\.\d+)?/);
  return match ? Math.min(10, Number(match[0])) : null;
}

function pick<T extends string>(options: readonly T[], value: unknown, fallback: T): T {
  const wanted = normalizeForMatch(str(value));
  return options.find((option) => normalizeForMatch(option) === wanted) ?? fallback;
}

/** A date as it should be written back to the file */
const dateText = (value: unknown): string => (value instanceof Date ? value.toISOString() : str(value));

/** ISO date for sorting and display; dates saved without an offset are Turkey time. */
function toIsoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const text = str(value);
  const date = new Date(/T\d{2}:\d{2}(:\d{2})?$/.test(text) ? `${text}+03:00` : text);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

/** Current Turkey time as saved in new entries, e.g. "2026-12-28T20:15+03:00" */
export function turkeyNow(now = new Date()): string {
  return `${new Date(now.getTime() + 3 * 60 * 60 * 1000).toISOString().slice(0, 16)}+03:00`;
}

// ---------------------------------------------------------------- reading

interface RawFile {
  readonly file: { path: string; sha: string };
  readonly data: Data;
  readonly body: string;
}

async function readFolder(snapshot: Snapshot, folder: string): Promise<RawFile[]> {
  const paths = [...snapshot.files.keys()].filter(
    (path) => path.startsWith(`${folder}/`) && path.endsWith('.md') && !path.slice(folder.length + 1).includes('/')
  );
  return Promise.all(
    paths.map(async (path) => {
      const sha = snapshot.files.get(path)!;
      const { data, content } = parseFrontmatter(await readBlob(sha));
      return { file: { path, sha }, data, body: content.trim() };
    })
  );
}

const audienceOf = ({ path }: RawFile['file']) => (isPrivatePath(path) ? 'friends' : 'everyone');

function newestFirst<T extends { date: string; file: { path: string } }>(entries: T[]): T[] {
  return entries.sort((a, b) => b.date.localeCompare(a.date) || b.file.path.localeCompare(a.file.path));
}

export function toShelfEntry({ file, data, body }: RawFile): Saved<ShelfInput> {
  const categories = Array.isArray(data.category) ? data.category.map(str) : str(data.category).split(',');
  const episodes = Array.isArray(data.episodes) ? data.episodes : [];
  return {
    kind: 'shelf',
    file,
    audience: audienceOf(file),
    date: toIsoDate(data.date),
    title: str(data.title),
    type: pick(SHELF_TYPES, data.type, 'Film'),
    status: pick(SHELF_STATUSES, data.status, 'Tamamlandı'),
    rating: toRating(data.rating),
    poster: str(data.poster),
    progress: str(data.progress),
    pages: str(data.pages),
    categories: categories.map((category) => category.trim()).filter(Boolean),
    year: str(data.year),
    finishedAt: dateText(data.finishedAt),
    feed: data.feed !== false,
    episodes: episodes.filter(isObject).flatMap((episode) => {
      const parsed = EpisodeInputSchema.safeParse({
        season: Number(episode.season ?? NaN),
        episode: Number(episode.episode ?? NaN),
        rating: toRating(episode.rating),
        note: str(episode.note),
        date: dateText(episode.date),
        feed: episode.feed !== false,
      });
      return parsed.success ? [parsed.data] : [];
    }),
    body,
  };
}

function toNoteEntry({ file, data, body }: RawFile): Saved<NoteInput> {
  const quote = isObject(data.quote) ? data.quote : {};
  return {
    kind: 'note',
    file,
    audience: audienceOf(file),
    date: toIsoDate(data.date),
    body,
    image: str(data.image),
    quote: { ref: str(quote.ref), text: str(quote.text), source: str(quote.source), link: str(quote.link) },
  };
}

function toVideoEntry({ file, data, body }: RawFile): Saved<VideoInput> {
  return { kind: 'video', file, audience: audienceOf(file), date: toIsoDate(data.date), title: str(data.title), link: str(data.youtubeId), body };
}

function toPostEntry({ file, data, body }: RawFile): Saved<PostInput> {
  return {
    kind: 'post',
    file,
    audience: audienceOf(file),
    date: toIsoDate(data.date),
    title: str(data.title),
    summary: str(data.summary),
    image: str(data.image),
    body,
  };
}

async function readJson(snapshot: Snapshot, path: string): Promise<{ sha: string; data: Data }> {
  const sha = snapshot.files.get(path);
  if (!sha) throw new PanelError(`${path} dosyası bulunamadı.`);
  const data: unknown = JSON.parse(await readBlob(sha));
  return { sha, data: isObject(data) ? data : {} };
}

function socialUrl(value: unknown): string {
  // Older entries were saved as { active, url }
  if (isObject(value)) return value.active === true ? str(value.url) : '';
  return str(value);
}

function toResumeList(value: unknown): ResumeEntryInput[] {
  return (Array.isArray(value) ? value : [])
    .filter(isObject)
    .map((entry) => ({ title: str(entry.title), place: str(entry.place), period: str(entry.period), text: str(entry.text) }));
}

const joinWords = (value: unknown) => (Array.isArray(value) ? value.map(str).filter(Boolean).join(', ') : '');
const splitWords = (value: string) => [...new Set(value.split(/[,\n]/).map((word) => word.trim()).filter(Boolean))];
const withTitle = (entries: readonly ResumeEntryInput[]) => entries.filter(({ title }) => title);

async function readSettings(snapshot: Snapshot): Promise<SettingsInput> {
  const [now, profile] = await Promise.all([readJson(snapshot, NOW_PATH), readJson(snapshot, PROFILE_PATH)]);
  const focus = isObject(now.data.focus) ? now.data.focus : {};
  const thought = isObject(now.data.thought) ? now.data.thought : {};
  const social = isObject(profile.data.social) ? profile.data.social : {};
  return {
    kind: 'settings',
    nowSha: now.sha,
    profileSha: profile.sha,
    heroTitle: str(profile.data.heroTitle),
    heroDescription: str(profile.data.heroDescription),
    focusTitle: str(focus.title),
    focusDescription: str(focus.description),
    focusStatus: str(focus.status),
    quote: str(thought.quote),
    quoteBy: str(thought.context),
    bio: str(profile.data.bio),
    headline: str(profile.data.headline),
    education: toResumeList(profile.data.education),
    experience: toResumeList(profile.data.experience),
    achievements: toResumeList(profile.data.achievements),
    skills: joinWords(profile.data.skills),
    languages: joinWords(profile.data.languages),
    interests: joinWords(profile.data.interests),
    avatar: str(profile.data.avatar),
    location: str(profile.data.location),
    social: Object.fromEntries(SOCIAL_PLATFORMS.map((name) => [name, socialUrl(social[name])])),
  };
}

/** Entries for friends. The panel must open without the database too. */
async function readPrivate(): Promise<RawFile[]> {
  if (!isMembersEnabled()) return [];
  try {
    return (await listPrivateEntries()).map(({ path, content: text }) => {
      const { data, content } = parseFrontmatter(text);
      return { file: { path, sha: versionOf(text) }, data, body: content.trim() };
    });
  } catch (error) {
    console.error('Panel private entries:', error);
    return [];
  }
}

async function readLikes(): Promise<OwnerLike[]> {
  if (!isMembersEnabled()) return [];
  return listAllLikes().catch((error) => {
    console.error('Panel likes:', error);
    return [];
  });
}

async function readComments(): Promise<OwnerComment[]> {
  if (!isMembersEnabled()) return [];
  return listAllComments().catch((error) => {
    console.error('Panel comments:', error);
    return [];
  });
}

export async function readPhotos(): Promise<OwnerPhotos> {
  if (!isPhotosEnabled()) return { isEnabled: false, posts: [], stories: [] };
  try {
    const [posts, stories] = await Promise.all([listPhotoPosts('photo'), listPhotoPosts('story')]);
    return { isEnabled: true, posts, stories };
  } catch (error) {
    console.error('Panel photos:', error);
    return { isEnabled: true, posts: [], stories: [] };
  }
}

async function toPanelData(snapshot: Snapshot): Promise<PanelData> {
  const [ownRaf, ownAkis, ownVideolar, ownYazilar, settings, secret, comments, likes, photos] = await Promise.all([
    readFolder(snapshot, 'raf'),
    readFolder(snapshot, 'akis'),
    readFolder(snapshot, 'videolar'),
    readFolder(snapshot, 'yazilar'),
    readSettings(snapshot),
    readPrivate(),
    readComments(),
    readLikes(),
    readPhotos(),
  ]);
  const secretIn = (folder: string) => secret.filter(({ file }) => file.path.startsWith(`${PRIVATE_PREFIX}${folder}/`));
  return {
    comments,
    likes,
    photos,
    shelf: newestFirst([...ownRaf, ...secretIn('raf')].map(toShelfEntry)),
    notes: newestFirst([...ownAkis, ...secretIn('akis')].map(toNoteEntry)),
    videos: newestFirst([...ownVideolar, ...secretIn('videolar')].map(toVideoEntry)),
    posts: newestFirst([...ownYazilar, ...secretIn('yazilar')].map(toPostEntry)),
    settings,
  };
}

export async function loadPanelData(): Promise<PanelData> {
  return toPanelData(await getSnapshot());
}

// ---------------------------------------------------------------- writing

/** Updates the given keys, removes the empty ones and leaves every other key alone. */
function mergeData(current: Data, changes: Data): Data {
  const next: Data = { ...current };
  for (const [key, value] of Object.entries(changes)) {
    const isEmpty = value === null || value === '' || (Array.isArray(value) && value.length === 0);
    if (isEmpty) delete next[key];
    else next[key] = value;
  }
  return next;
}

export function toFileParts(input: Exclude<EntryInput, SettingsInput>): { data: Data; body: string } {
  const body = input.body.replace(/\r\n/g, '\n').trim();
  switch (input.kind) {
    case 'shelf':
      return {
        body,
        data: {
          title: input.title,
          type: input.type,
          status: input.status,
          rating: input.rating,
          poster: input.poster,
          progress: input.progress,
          pages: input.pages,
          category: input.categories,
          year: input.year,
          finishedAt: input.finishedAt,
          // Only the exception is written
          feed: input.feed ? null : false,
          episodes: [...input.episodes]
            .sort((a, b) => a.season - b.season || a.episode - b.episode)
            .map((episode) => mergeData({}, {
                ...episode,
                note: episode.note.replace(/\r\n/g, '\n').trim(),
                feed: episode.feed ? null : false,
              })),
        },
      };
    case 'note':
      return {
        body,
        data: {
          image: input.image,
          quote: input.quote.ref ? { ref: input.quote.ref } : input.quote.text ? mergeData({}, { ...input.quote, ref: '' }) : null,
        },
      };
    case 'video':
      return { body, data: { title: input.title, youtubeId: input.link } };
    case 'post':
      return { body, data: { title: input.title, summary: input.summary, image: input.image } };
  }
}

/** Dates new episode notes, and the moment something being watched or read is finished. */
export function stampDates(input: ShelfInput, previous: Data | null, now: string): ShelfInput {
  const isActive = (status: unknown) => /izle|oku/.test(normalizeForMatch(str(status)));
  let finishedAt = input.finishedAt;
  if (isActive(input.status)) finishedAt = '';
  else if (input.status === 'Yarım kaldı') finishedAt = '';
  else if (!finishedAt && previous && isActive(previous.status)) finishedAt = now;
  return {
    ...input,
    finishedAt,
    episodes: input.episodes.map((episode) => ({ ...episode, date: episode.date || now })),
  };
}

export function serializeEntry(current: Data, input: Exclude<EntryInput, SettingsInput>): string {
  const { data, body } = toFileParts(input);
  return matter.stringify(body ? `${body}\n` : '', mergeData(current, data));
}

function freePath(snapshot: Snapshot, folder: string, name: string, extension: string): string {
  for (let index = 1; ; index += 1) {
    const path = `${folder}/${name}${index === 1 ? '' : `-${index}`}.${extension}`;
    if (!snapshot.files.has(path)) return path;
  }
}

function assertUnchanged(snapshot: Snapshot, path: string, sha: string): void {
  if (snapshot.files.get(path) !== sha) {
    throw new PanelError(CHANGED_ELSEWHERE);
  }
}

function decodeJpeg(data: string): Buffer {
  const content = Buffer.from(data, 'base64');
  if (content[0] !== 0xff || content[1] !== 0xd8 || content[2] !== 0xff) {
    throw new PanelError('Görsel okunamadı. Başka bir görsel dene.');
  }
  return content;
}

/** Turns pending image references into real image paths and returns the files to add. */
function placeImages(
  snapshot: Snapshot,
  input: EntryInput,
  images: readonly ImageUpload[]
): { input: EntryInput; changes: FileChange[] } {
  const name = 'title' in input ? turkishSlugify(input.title).slice(0, 60) : input.kind === 'note' ? 'not' : 'profil';
  let json = JSON.stringify(input);
  const changes: FileChange[] = [];

  for (const { key, data } of images) {
    if (!json.includes(`${PENDING_PREFIX}${key}`)) continue;
    const content = decodeJpeg(data);
    const path = freePath(snapshot, IMAGE_FOLDER, `${name}-${key}`, 'jpg');
    changes.push({ path, content });
    json = json.replaceAll(`${PENDING_PREFIX}${key}`, path.replace(/^public/, ''));
  }
  if (json.includes(PENDING_PREFIX)) throw new PanelError('Görsel yüklenemedi. Görseli yeniden seç.');
  return { input: JSON.parse(json) as EntryInput, changes };
}

async function settingsChanges(snapshot: Snapshot, input: SettingsInput): Promise<FileChange[]> {
  assertUnchanged(snapshot, NOW_PATH, input.nowSha);
  assertUnchanged(snapshot, PROFILE_PATH, input.profileSha);
  const [now, profile] = await Promise.all([readJson(snapshot, NOW_PATH), readJson(snapshot, PROFILE_PATH)]);
  const social = isObject(profile.data.social) ? profile.data.social : {};

  const nextNow = {
    ...now.data,
    focus: { title: input.focusTitle, description: input.focusDescription, status: input.focusStatus },
    thought: { quote: input.quote, context: input.quoteBy },
  };
  const nextProfile = {
    ...profile.data,
    heroTitle: input.heroTitle,
    heroDescription: input.heroDescription,
    location: input.location,
    avatar: input.avatar,
    bio: input.bio.replace(/\r\n/g, '\n').trim(),
    headline: input.headline,
    education: withTitle(input.education),
    experience: withTitle(input.experience),
    achievements: withTitle(input.achievements),
    skills: splitWords(input.skills),
    languages: splitWords(input.languages),
    interests: splitWords(input.interests),
    social: { ...social, ...input.social },
  };
  return [
    { path: NOW_PATH, content: `${JSON.stringify(nextNow, null, 2)}\n` },
    { path: PROFILE_PATH, content: `${JSON.stringify(nextProfile, null, 2)}\n` },
  ];
}

function assertNotEmpty({ body, image, quote }: NoteInput): void {
  if (!body.trim() && !image && !quote.ref && !quote.text) throw new PanelError('Önce notunu yaz.');
}

type ContentInput = Exclude<EntryInput, SettingsInput>;

const FOLDERS = { shelf: 'raf', note: 'akis', video: 'videolar', post: 'yazilar' } as const;

const withDates = (input: ContentInput, previous: Data | null, now: string) =>
  input.kind === 'shelf' ? stampDates(input, previous, now) : input;

/** Saves for friends: only to the database, nothing goes to GitHub. */
async function savePrivate(rawInput: ContentInput, uploads: readonly ImageUpload[], now: string): Promise<void> {
  let json = JSON.stringify(rawInput);
  const images: PrivateImage[] = [];
  for (const { key, data } of uploads) {
    if (!json.includes(`${PENDING_PREFIX}${key}`)) continue;
    const image = { id: randomUUID(), data: decodeJpeg(data) };
    images.push(image);
    json = json.replaceAll(`${PENDING_PREFIX}${key}`, privateImageUrl(image.id));
  }
  if (json.includes(PENDING_PREFIX)) throw new PanelError('Görsel yüklenemedi. Görseli yeniden seç.');
  const input = JSON.parse(json) as ContentInput;

  const isSaved = await writePrivateEntry(
    input.file ?? { path: `${PRIVATE_PREFIX}${FOLDERS[input.kind]}/${randomUUID()}.md`, sha: null },
    (current) => {
      const previous = current === null ? null : parseFrontmatter(current).data;
      return serializeEntry(previous ?? { date: now }, withDates(input, previous, now));
    },
    images
  );
  if (!isSaved) throw new PanelError(CHANGED_ELSEWHERE);
}

/** Opens an entry that was for friends to everyone: it moves to GitHub with its pictures and keeps its date. */
async function publishPrivate(snapshot: Snapshot, rawInput: ContentInput, uploads: readonly ImageUpload[], now: string): Promise<PanelData> {
  const file = rawInput.file!;
  const current = await readPrivateEntry(file.path);
  if (current === null || versionOf(current) !== file.sha) throw new PanelError(CHANGED_ELSEWHERE);

  const placed = placeImages(snapshot, rawInput, uploads);
  const changes = [...placed.changes];
  let json = JSON.stringify(placed.input);
  for (const { id, data } of await listPrivateImages(file.path)) {
    if (!json.includes(privateImageUrl(id))) continue;
    // A new name, so the private address tells nothing about the public one
    const path = freePath(snapshot, IMAGE_FOLDER, `gorsel-${randomUUID().slice(0, 8)}`, 'jpg');
    changes.push({ path, content: data });
    json = json.replaceAll(privateImageUrl(id), path.replace(/^public/, ''));
  }
  const input = JSON.parse(json) as ContentInput;
  const { data } = parseFrontmatter(current);

  const name = input.kind === 'note' ? now.slice(0, 16).replace(/[T:]/g, '-') : turkishSlugify(input.title);
  const publicPath = freePath(snapshot, FOLDERS[input.kind], name, 'md');
  changes.push({
    path: publicPath,
    content: serializeEntry(data, withDates(input, data, now)),
  });
  const next = await commitChanges(snapshot, changes, `Panel: ${input.kind === 'note' ? 'not' : input.title} eklendi`);
  await deletePrivateEntry(file.path, publicPath).catch((error) => {
    console.error('Panel private entries:', error);
    throw new PanelError('Herkese açıldı, ama arkadaşlarına özel kopyası silinemedi. Sayfayı yenileyip o kopyayı sil.');
  });
  return toPanelData(next);
}

export async function saveEntry(rawInput: EntryInput, images: readonly ImageUpload[]): Promise<PanelData> {
  const snapshot = await getSnapshot();
  if (rawInput.kind !== 'settings') {
    const now = turkeyNow();
    const isPrivate = rawInput.file !== null && isPrivatePath(rawInput.file.path);
    if (rawInput.kind === 'note') assertNotEmpty(rawInput);
    if (rawInput.audience === 'friends') {
      if (!isMembersEnabled()) throw new PanelError('Arkadaş alanı bağlı değil.');
      if (rawInput.file && !isPrivate) throw new PanelError('Herkese açık bir paylaşım sonradan gizlenemez. Silip yeniden paylaş.');
      await savePrivate(rawInput, images, now);
      return toPanelData(snapshot);
    }
    if (isPrivate) return publishPrivate(snapshot, rawInput, images, now);
  }
  const { input, changes } = placeImages(snapshot, rawInput, images);

  if (input.kind === 'settings') {
    changes.push(...(await settingsChanges(snapshot, input)));
    return toPanelData(await commitChanges(snapshot, changes, 'Panel: site ayarları güncellendi'));
  }

  const now = turkeyNow();
  const label = input.kind === 'note' ? 'not' : input.title;
  if (input.file) {
    assertUnchanged(snapshot, input.file.path, input.file.sha);
    const { data } = parseFrontmatter(await readBlob(input.file.sha));
    changes.push({ path: input.file.path, content: serializeEntry(data, withDates(input, data, now)) });
    return toPanelData(await commitChanges(snapshot, changes, `Panel: ${label} güncellendi`));
  }

  const name = input.kind === 'note' ? now.slice(0, 16).replace(/[T:]/g, '-') : turkishSlugify(input.title);
  const path = freePath(snapshot, FOLDERS[input.kind], name, 'md');
  changes.push({ path, content: serializeEntry({ date: now }, withDates(input, null, now)) });
  return toPanelData(await commitChanges(snapshot, changes, `Panel: ${label} eklendi`));
}

export async function deleteEntry(file: { path: string; sha: string }): Promise<PanelData> {
  const snapshot = await getSnapshot();
  if (isPrivatePath(file.path)) {
    await deletePrivateEntry(file.path);
    return toPanelData(snapshot);
  }
  assertUnchanged(snapshot, file.path, file.sha);
  const next = await commitChanges(snapshot, [{ path: file.path, content: null }], `Panel: ${file.path} silindi`);
  if (isMembersEnabled()) {
    // Left over comments and likes are only seen in the panel, so this must not stop the deletion
    await deleteReactionsTo(file.path.replace(/\.md$/, '')).catch((error) => console.error('Panel comments:', error));
  }
  return toPanelData(next);
}
