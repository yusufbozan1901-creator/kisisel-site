import type { StoryView } from '@/components/photos/stories';
import type { ShelfCard } from '../shelf';
import type { StreamEntry } from '../stream';
import type { VideoCard } from '../videos';
import type { LikeCount } from './likes';

/** What only friends and the owner see, added to the public pages in their browser */
export interface PrivateContent {
  readonly stream: readonly StreamEntry[];
  /** Oldest first */
  readonly stories: readonly StoryView[];
  readonly works: readonly ShelfCard[];
  readonly videos: readonly VideoCard[];
}

export interface FriendView extends PrivateContent {
  readonly name: string;
  readonly comments: Record<string, number>;
  readonly likes: Record<string, LikeCount>;
}

export interface OwnerView extends PrivateContent {
  readonly requests: number;
}

/** The same at addresses the owner's session is sent to: pictures under /panel, works and posts in the panel itself. */
export function toOwnerAddresses(view: OwnerView): OwnerView {
  return JSON.parse(JSON.stringify(view), (key, value: unknown) => {
    if (typeof value !== 'string') return value;
    const page = key === 'href' ? value.match(/^\/arkadas\/(raf|yazi)\/(.+)$/) : null;
    if (page) return `/panel#/ac/${encodeURIComponent(`ozel/${page[1] === 'raf' ? 'raf' : 'yazilar'}/${page[2]}.md`)}`;
    return value.replaceAll('/arkadas/gorsel/', '/panel/gorsel/');
  }) as OwnerView;
}
