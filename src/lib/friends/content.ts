import path from 'path';
import { requireFriend } from '../members/session';
import { parsePost, renderPost, type Post } from '../posts';
import type { ShelfItem } from '../schemas';
import { parseShelfItem } from '../shelf';
import { getPublicSources, toShares, toStream, type StreamEntry } from '../stream';
import { parseThought } from '../thoughts';
import { parseVideo } from '../videos';
import { listPrivateEntries, readPrivateEntry } from './store';

const pathOf = (folder: string, slug: string) => `ozel/${folder}/${slug}.md`;

/** Everything shared with friends only, newest first. */
export async function getFriendStream(): Promise<StreamEntry[]> {
  await requireFriend();
  const [entries, publicSources] = await Promise.all([listPrivateEntries(), getPublicSources()]);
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
  const own = shares.map(({ entry, hidden }) => ({ hidden, entry: { ...entry, href: friendHref(entry) } }));
  return toStream(own, thoughts, toShares(publicSources));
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
