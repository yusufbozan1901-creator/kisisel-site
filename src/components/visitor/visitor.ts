'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import type { LikeCount } from '@/lib/friends/likes';
import type { FriendView, OwnerView, PrivateContent } from '@/lib/friends/view';

// Public pages are the same for everyone. That this visitor is a friend or the owner is only a hint in
// their browser, to ask the server for more or not; the server checks the sign-in every time.
const OWNER_KEY = 'sahip';
const FRIEND_KEY = 'arkadas';
export const COMMENTS_URL = '/arkadas/yorumlar';
export const LIKE_URL = '/arkadas/begeni';

export interface Visitor extends PrivateContent {
  readonly kind: 'loading' | 'failed' | 'nobody' | 'friend' | 'owner';
  readonly name: string;
  /** People waiting for the owner's answer */
  readonly requests: number;
  /** How many comments and likes each share has, for friends */
  readonly comments: Readonly<Record<string, number>>;
  readonly likes: Readonly<Record<string, LikeCount>>;
}

const LOADING: Visitor = {
  kind: 'loading', name: '', requests: 0, comments: {}, likes: {}, stream: [], stories: [], works: [], videos: [],
};
let state = LOADING;
let hasAsked = false;
const listeners = new Set<() => void>();

function update(next: Visitor): void {
  state = next;
  listeners.forEach((notify) => notify());
}

// Storage can be switched off in the browser
function setHint(key: string, isSet: boolean): void {
  try {
    if (isSet) window.localStorage.setItem(key, '1');
    else window.localStorage.removeItem(key);
  } catch {}
}

function hasHint(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

/** Null when the visitor turns out not to be signed in. */
async function ask<T>(url: string): Promise<T | null> {
  const response = await fetch(url);
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(url);
  return (await response.json()) as T;
}

async function load(): Promise<void> {
  hasAsked = true;
  try {
    if (hasHint(OWNER_KEY)) {
      const view = await ask<OwnerView>('/panel/ben');
      if (view) return update({ ...LOADING, kind: 'owner', ...view });
      setHint(OWNER_KEY, false);
    }
    if (hasHint(FRIEND_KEY)) {
      const view = await ask<FriendView>('/arkadas/ben');
      if (view) return update({ ...LOADING, kind: 'friend', ...view });
      setHint(FRIEND_KEY, false);
    }
    update({ ...LOADING, kind: 'nobody' });
  } catch {
    // Asked again when another part of the site needs it
    hasAsked = false;
    update({ ...LOADING, kind: 'failed' });
  }
}

/** Who is visiting has changed, or what they may see: it is asked again when needed. */
function forget(): void {
  hasAsked = false;
  update(LOADING);
  if (listeners.size > 0) void load();
}

export function setFriend(isFriend: boolean): void {
  if (hasHint(FRIEND_KEY) === isFriend) return;
  setHint(FRIEND_KEY, isFriend);
  forget();
}

/** Called by the panel, which knows whether the owner is signed in. */
export function setOwner(isOwner: boolean): void {
  setHint(OWNER_KEY, isOwner);
  forget();
}

export function setCount(target: string, count: number): void {
  update({ ...state, comments: { ...state.comments, [target]: count } });
}

export function setLikeCount(target: string, count: LikeCount): void {
  update({ ...state, likes: { ...state.likes, [target]: count } });
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  if (!hasAsked) void load();
  return () => listeners.delete(notify);
}

export function useVisitor(): Visitor {
  return React.useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING
  );
}

/** Addresses of friends' pictures; the owner's session is only sent to addresses under /panel. */
export function usePhotoUrls(): { readonly full: (id: string) => string; readonly medium: (id: string) => string } {
  const base = useVisitor().kind === 'owner' ? '/panel/foto/' : '/arkadas/foto/';
  return { full: (id) => base + id, medium: (id) => `${base}${id}?boy=orta` };
}

/** Placed on the friends' page, which knows who is visiting. */
export function RememberFriend({ isFriend, goHome }: { readonly isFriend: boolean; readonly goHome?: boolean }) {
  const router = useRouter();
  React.useEffect(() => {
    setFriend(isFriend);
    if (goHome) router.replace('/');
  }, [isFriend, goHome, router]);
  return null;
}
