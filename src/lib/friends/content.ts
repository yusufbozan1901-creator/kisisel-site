import path from 'path';
import { requireFriend } from '../members/session';
import { parsePost, renderPost, type Post } from '../posts';
import type { ShelfItem, VideoItem } from '../schemas';
import { parseShelfItem, toShelfCard } from '../shelf';
import { EMPTY_ENTRY, getPublicSources, toShares, toStream, type Share, type StreamEntry } from '../stream';
import { parseThought, type Thought } from '../thoughts';
import { formatAge, formatThoughtDate } from '../utils';
import { parseVideo, toVideoCard } from '../videos';
import type { PhotoPost } from './photo-types';
import { listPhotoPosts } from './photos';
import { listPrivateEntries, readPrivateEntry } from './store';
import type { PrivateContent } from './view';

const pathOf = (folder: string, slug: string) => `ozel/${folder}/${slug}.md`;

interface FriendShares {
  /** Shared with friends only */
  readonly own: readonly Share[];
  readonly everyone: readonly Share[];
  readonly thoughts: readonly Thought[];
  readonly works: readonly ShelfItem[];
  readonly videos: readonly VideoItem[];
}

const toPhotoShare = ({ id, caption, date, photos }: PhotoPost): Share => ({
  hidden: false,
  entry: {
    ...EMPTY_ENTRY,
    id: `foto-${id}`,
    ref: `ozel/foto/${id}`,
    kind: 'photo',
    date,
    formattedDate: formatThoughtDate(date),
    label: 'Fotoğraf',
    text: caption,
    photos,
  },
});

async function loadShares(): Promise<FriendShares> {
  const [entries, publicSources, photoPosts] = await Promise.all([
    listPrivateEntries(),
    getPublicSources(),
    listPhotoPosts('photo'),
  ]);
  const read = <T>(folder: string, parse: (slug: string, text: string, fullPath: string) => T): T[] =>
    entries
      .filter((entry) => entry.path.startsWith(`ozel/${folder}/`))
      .map((entry) => parse(path.basename(entry.path, '.md'), entry.content, entry.path));

  const [thoughts, shelf, videos] = await Promise.all([
    Promise.all(read('akis', parseThought)),
    Promise.all(read('raf', parseShelfItem)),
    Promise.all(read('videolar', parseVideo)),
  ]);
  const works = shelf.filter((item): item is ShelfItem => item !== null);

  // There is no other list of these works, so each one is always shown
  const shares = toShares({ thoughts, shelf: works.map((item) => ({ ...item, feed: true })), videos, posts: read('yazilar', parsePost) });
  const own = shares.map(({ entry, hidden }) => ({ hidden, entry: { ...entry, ref: `ozel/${entry.ref}`, href: friendHref(entry) } }));
  return { own: [...own, ...photoPosts.map(toPhotoShare)], thoughts, works, videos, everyone: toShares(publicSources) };
}

/** Everything shared with friends only. The caller must have checked the visitor. */
export async function getPrivateContent(): Promise<PrivateContent> {
  const [{ own, everyone, thoughts, works, videos }, stories] = await Promise.all([loadShares(), listPhotoPosts('story')]);
  return {
    stream: await toStream(own, thoughts, everyone),
    stories: stories.reverse().map(({ id, caption, date, photos }) => ({
      id,
      caption,
      date,
      age: formatAge(date),
      photoId: photos[0]!.id,
    })),
    works: works.map((item) => toShelfCard(item, true)),
    videos: videos.map((video) => toVideoCard(video, true)),
  };
}

/** Everything a friend can see, public shares included. The caller must have checked the visitor. */
export async function getFriendShares(): Promise<Share[]> {
  const { own, everyone } = await loadShares();
  return [...own, ...everyone];
}

function friendHref({ kind, href }: StreamEntry): string {
  if (kind === 'note' || kind === 'video') return '';
  return kind === 'post' ? href.replace(/^\/blog\//, '/arkadas/yazi/') : href.replace(/^\/rafim\//, '/arkadas/raf/');
}

export async function getFriendWork(slug: string): Promise<ShelfItem | null> {
  await requireFriend();
  const text = await readPrivateEntry(pathOf('raf', slug));
  return text === null ? null : parseShelfItem(slug, text, pathOf('raf', slug));
}

export async function getFriendPost(slug: string): Promise<Post | null> {
  await requireFriend();
  const text = await readPrivateEntry(pathOf('yazilar', slug));
  return text === null ? null : renderPost(slug, text, pathOf('yazilar', slug));
}
